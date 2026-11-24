/**
 * 연습 기록 — 지금은 이 기기(localStorage)에 저장합니다. 6부에서 로그인하면 Supabase learning_records 에도 저장합니다.
 * 저장하는 것: 어떤 연습을, 언제, 어떤 방식으로, 몇 번 틀리고, 어디가 어려웠는지 (개인정보·사진 없음)
 */
import { SKILL_LABEL, STORES, type Mission, type Skill, type StoreTemplate } from "../../shared/stores";

export type PracticeMode = "guided" | "self" | "free";
export const MODE_LABEL: Record<PracticeMode, string> = { guided: "따라 하기", self: "혼자 해 보기", free: "자유롭게" };

export interface StepResult {
  title: string;
  skill: Skill;
  mistakes: number;
  hints: number;
}

export interface PracticeRecord {
  id: string;
  date: string; // ISO
  storeSlug: string;
  storeName: string;
  category: StoreTemplate["category"];
  categoryLabel: string;
  missionId: string;
  missionTitle: string;
  mode: Exclude<PracticeMode, "free">;
  completed: boolean;
  durationSec: number;
  mistakes: number;
  hints: number;
  backs: number;
  steps: StepResult[];
  hardSkills: Skill[];
  difficulty: "쉬움" | "보통" | "어려움";
}

const KEY = "dc-records-v1";
const MAX = 200;

export function listRecords(): PracticeRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as PracticeRecord[]) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveRecord(r: PracticeRecord) {
  const all = [r, ...listRecords()].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function clearRecords() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 무시 */
  }
}

export function judgeDifficulty(mistakes: number, hints: number): PracticeRecord["difficulty"] {
  const score = mistakes + hints;
  if (score === 0) return "쉬움";
  if (score <= 2) return "보통";
  return "어려움";
}

/** 전체 연습 과제 목록 (매장·과제 짝) */
export function allMissions() {
  return STORES.flatMap((s) => s.missions.map((m) => ({ store: s, mission: m })));
}

export function missionDone(records: PracticeRecord[], storeSlug: string, missionId: string) {
  const mine = records.filter((r) => r.storeSlug === storeSlug && r.missionId === missionId && r.completed);
  return { any: mine.length > 0, self: mine.some((r) => r.mode === "self"), count: mine.length };
}

export function summarize(records: PracticeRecord[]) {
  const missions = allMissions();
  const doneKeys = new Set(records.filter((r) => r.completed).map((r) => `${r.storeSlug}/${r.missionId}`));
  const selfKeys = new Set(records.filter((r) => r.completed && r.mode === "self").map((r) => `${r.storeSlug}/${r.missionId}`));
  const skillCount = new Map<Skill, number>();
  for (const r of records.slice(0, 30)) for (const s of r.hardSkills) skillCount.set(s, (skillCount.get(s) ?? 0) + 1);
  const hardSkills = [...skillCount.entries()].sort((a, b) => b[1] - a[1]).map(([skill, count]) => ({ skill, label: SKILL_LABEL[skill], count }));
  return {
    total: records.length,
    missionsTotal: missions.length,
    missionsDone: doneKeys.size,
    missionsSelfDone: selfKeys.size,
    rate: missions.length ? Math.round((doneKeys.size / missions.length) * 100) : 0,
    hardSkills,
  };
}

export interface Recommendation {
  storeSlug: string;
  missionId: string;
  mode: Exclude<PracticeMode, "free">;
  title: string;
  reason: string;
}

/** 다음에 할 연습 추천 (규칙 기반 — 왜 추천하는지 이유를 함께) */
export function recommendNext(records: PracticeRecord[], last?: PracticeRecord): Recommendation | null {
  const missions = allMissions();
  const has = (m: { store: StoreTemplate; mission: Mission }, mode?: "self") =>
    records.some((r) => r.completed && r.storeSlug === m.store.slug && r.missionId === m.mission.id && (!mode || r.mode === mode));
  const usesSkill = (m: Mission, skill: Skill) => m.steps.some((s) => s.skill === skill);

  if (last) {
    const same = missions.find((m) => m.store.slug === last.storeSlug && m.mission.id === last.missionId);
    // 1) 따라 하기를 잘했으면 → 같은 연습을 혼자
    if (same && last.mode === "guided" && last.difficulty !== "어려움")
      return { storeSlug: last.storeSlug, missionId: last.missionId, mode: "self", title: `${same.mission.title} (혼자 해 보기)`, reason: "따라 하기를 잘하셨어요. 이번엔 안내 없이 혼자 해 볼까요?" };
    // 2) 많이 어려웠으면 → 같은 연습을 따라 하기로 한 번 더
    if (same && last.difficulty === "어려움")
      return { storeSlug: last.storeSlug, missionId: last.missionId, mode: "guided", title: `${same.mission.title} (따라 하기)`, reason: `${last.hardSkills.map((s) => SKILL_LABEL[s]).join(", ")} 부분이 어려우셨어요. 한 번 더 천천히 따라 해 봐요.` };
    // 3) 어려운 기술이 있으면 → 그 기술이 들어 있는 다른 매장 연습
    const weak = last.hardSkills[0];
    if (weak) {
      const other = missions.find((m) => m.store.slug !== last.storeSlug && usesSkill(m.mission, weak) && !has(m, "self"));
      if (other)
        return { storeSlug: other.store.slug, missionId: other.mission.id, mode: "guided", title: `${other.store.categoryLabel} · ${other.mission.title}`, reason: `‘${SKILL_LABEL[weak]}’ 부분을 다른 기계에서도 연습하면 더 익숙해져요.` };
    }
  }
  // 4) 아직 안 해 본 매장 → 따라 하기
  const fresh = missions.find((m) => !has(m));
  if (fresh) return { storeSlug: fresh.store.slug, missionId: fresh.mission.id, mode: "guided", title: `${fresh.store.categoryLabel} · ${fresh.mission.title}`, reason: "아직 해 보지 않은 키오스크예요." };
  // 5) 혼자 해 보기를 안 한 연습
  const notSelf = missions.find((m) => !has(m, "self"));
  if (notSelf) return { storeSlug: notSelf.store.slug, missionId: notSelf.mission.id, mode: "self", title: `${notSelf.store.categoryLabel} · ${notSelf.mission.title} (혼자)`, reason: "따라 하기는 해 보셨어요. 이제 혼자 도전해 봐요." };
  return null;
}
