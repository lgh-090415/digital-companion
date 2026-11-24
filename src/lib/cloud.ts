/** 로그인한 사용자의 기록을 Supabase에 저장·불러오기 (RLS로 본인 것만) */
import { getStore } from "../../shared/stores";
import { useCallback, useEffect, useState } from "react";
import { judgeDifficulty, listRecords, type PracticeRecord } from "./records";
import { friendlyAuthError, supabase } from "./supabase";

export async function saveCloudRecord(r: PracticeRecord) {
  if (!supabase) return;
  const row = {
    category: r.category,
    completed: r.completed,
    difficulty: r.difficulty,
    store_slug: r.storeSlug,
    mission_id: r.missionId,
    mode: r.mode,
    mistakes: r.steps, // 단계별 자세한 기록
    mistake_count: r.mistakes,
    hard_skills: r.hardSkills,
    hints: r.hints,
    duration_sec: r.durationSec,
    created_at: r.date,
  };
  let { error } = await supabase.from("learning_records").insert(row);
  // 6부 추가 SQL(mistake_count 칸)을 아직 실행하지 않았으면 그 칸만 빼고 저장
  if (error && /mistake_count/.test(error.message)) {
    const { mistake_count: _omit, ...rest } = row;
    ({ error } = await supabase.from("learning_records").insert(rest));
  }
  if (error) throw new Error(friendlyAuthError(error));
}

type Row = {
  id: string;
  created_at: string;
  category: string;
  completed: boolean;
  difficulty: string | null;
  store_slug: string | null;
  mission_id: string | null;
  mode: string | null;
  mistakes: unknown;
  mistake_count?: number | null;
  hard_skills: string[] | null;
  hints: number | null;
  duration_sec: number | null;
};

export async function listCloudRecords(): Promise<PracticeRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("learning_records").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(friendlyAuthError(error));
  return (data as Row[]).map((row) => {
    const store = getStore(row.store_slug ?? undefined);
    const mission = store?.missions.find((m) => m.id === row.mission_id);
    const steps = Array.isArray(row.mistakes) ? (row.mistakes as PracticeRecord["steps"]) : [];
    const mistakes = row.mistake_count ?? steps.reduce((a, s) => a + (s.mistakes ?? 0), 0);
    const hints = row.hints ?? 0;
    return {
      id: row.id,
      date: row.created_at,
      storeSlug: row.store_slug ?? "",
      storeName: store?.name ?? row.store_slug ?? "",
      category: (store?.category ?? row.category) as PracticeRecord["category"],
      categoryLabel: store?.categoryLabel ?? row.category,
      missionId: row.mission_id ?? "",
      missionTitle: mission?.title ?? row.mission_id ?? "",
      mode: row.mode === "self" ? "self" : "guided",
      completed: row.completed,
      durationSec: row.duration_sec ?? 0,
      mistakes,
      hints,
      backs: 0,
      steps,
      hardSkills: (row.hard_skills ?? []) as PracticeRecord["hardSkills"],
      difficulty: (row.difficulty as PracticeRecord["difficulty"]) ?? judgeDifficulty(mistakes, hints),
    };
  });
}

export async function deleteAllCloud() {
  if (!supabase) return;
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) return;
  const a = await supabase.from("learning_records").delete().eq("user_id", uid);
  const b = await supabase.from("chat_history").delete().eq("user_id", uid);
  if (a.error || b.error) throw new Error(friendlyAuthError(a.error ?? b.error));
}

/** 질문과 답 '글자'만 저장 (사진 없음) */
export async function saveChat(question: string, answer: string, source: "ask" | "helper" | "translate") {
  if (!supabase) return;
  await supabase.from("chat_history").insert({ question: question.slice(0, 500), answer: answer.slice(0, 2000), source });
}

export async function listRecentQuestions(limit = 5): Promise<string[]> {
  if (!supabase) return [];
  const { data } = await supabase.from("chat_history").select("question").eq("source", "ask").order("created_at", { ascending: false }).limit(limit);
  return (data ?? []).map((d: { question: string }) => d.question);
}

// ─────────── 가족 공유 ───────────
export async function getActiveShareToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from("family_shares").select("token").eq("revoked", false).order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error(/family_shares/.test(error.message) ? "가족 공유 설정(6부 추가 SQL)이 아직 준비되지 않았어요. 관리자에게 알려 주세요." : friendlyAuthError(error));
  return data?.[0]?.token ?? null;
}

export async function createShareToken(): Promise<string> {
  if (!supabase) throw new Error("로그인 기능이 설정되지 않았어요.");
  const { data, error } = await supabase.from("family_shares").insert({}).select("token").single();
  if (error) throw new Error(friendlyAuthError(error));
  return data.token as string;
}

export async function revokeShareTokens() {
  if (!supabase) return;
  const { error } = await supabase.from("family_shares").update({ revoked: true }).eq("revoked", false);
  if (error) throw new Error(friendlyAuthError(error));
}

export interface SharedProgress {
  nickname: string;
  total: number;
  missions_done: number;
  self_done: number;
  last_at: string | null;
  hard_skills: { skill: string; count: number }[];
  recent: { created_at: string; category: string; store_slug: string; mission_id: string; mode: string; difficulty: string; hints: number; mistake_count: number }[];
}

export async function getSharedProgress(token: string): Promise<SharedProgress | null> {
  if (!supabase) throw new Error("서비스 설정이 아직 안 됐어요.");
  const { data, error } = await supabase.rpc("get_shared_progress", { share_token: token });
  if (error) throw new Error(/invalid input syntax/i.test(error.message) ? "공유 주소가 올바르지 않아요." : friendlyAuthError(error));
  return (data as SharedProgress) ?? null;
}

// ─────────── 화면에서 쓰는 기록 묶음 (로그인하면 계정, 아니면 이 기기) ───────────

export function useAllRecords(loggedIn: boolean) {
  const [records, setRecords] = useState<PracticeRecord[]>(() => listRecords());
  const [localOnly, setLocalOnly] = useState<PracticeRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const local = listRecords();
    if (!loggedIn) {
      setRecords(local);
      setLocalOnly([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const cloud = await listCloudRecords();
      const cloudTimes = new Set(cloud.map((r) => new Date(r.date).getTime()));
      setRecords(cloud);
      setLocalOnly(local.filter((r) => !cloudTimes.has(new Date(r.date).getTime())));
    } catch (e) {
      setError((e as Error).message);
      setRecords(local);
    } finally {
      setLoading(false);
    }
  }, [loggedIn]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { records, localOnly, loading, error, reload, setRecords };
}

export async function uploadLocal(records: PracticeRecord[]) {
  for (const r of records) await saveCloudRecord(r);
}
