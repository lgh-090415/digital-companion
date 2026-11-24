/**
 * ③ 매장별 가상 키오스크 연습
 * - 따라 하기: 누를 버튼이 반짝이고 소리로 안내
 * - 혼자 해 보기: 안내 없이, 막히면 '도와주세요' (두 번 틀리면 힌트 자동)
 * - 자유롭게: 정답 없이 눌러 보기 (기록 안 남김)
 * 끝나면 어려웠던 단계를 분석하고 다음 연습을 추천합니다.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getScreen, getStore, SKILL_LABEL, type KioskOption } from "../../shared/stores";
import KioskScreen, { type CartLine } from "../components/KioskScreen";
import { Notice, PageHeader, SpeakButton } from "../components/ui";
import { askAI } from "../lib/api";
import { useAuth } from "../lib/auth";
import { saveCloudRecord } from "../lib/cloud";
import {
  judgeDifficulty,
  listRecords,
  MODE_LABEL,
  recommendNext,
  saveRecord,
  type PracticeMode,
  type PracticeRecord,
  type Recommendation,
} from "../lib/records";
import { useSettings } from "../lib/settings";
import { stopSpeaking } from "../lib/speech";

type Choice = { screen: string; option: KioskOption };
type Feedback = { tone: "ok" | "wrong" | "hint" | "info"; text: string } | null;

const MODES: { mode: PracticeMode; icon: string; title: string; desc: string }[] = [
  { mode: "guided", icon: "👆", title: "따라 하기", desc: "누를 버튼이 반짝이고 소리로 알려 드려요. 처음이면 이걸로!" },
  { mode: "self", icon: "💪", title: "혼자 해 보기", desc: "안내 없이 해 봐요. 막히면 ‘도와주세요’를 누르세요." },
  { mode: "free", icon: "🔍", title: "자유롭게 눌러 보기", desc: "정답 없이 이것저것 눌러 봐요. 기록은 남지 않아요." },
];

export default function PracticePlay() {
  const { slug, missionId } = useParams();
  const navigate = useNavigate();
  const store = getStore(slug);
  const mission = store?.missions.find((m) => m.id === missionId) ?? store?.missions[0];
  const { settings, say } = useSettings();
  const { user, canSaveHistory } = useAuth();
  const [cloudMsg, setCloudMsg] = useState("");

  const [mode, setMode] = useState<PracticeMode | null>(null);
  const [path, setPath] = useState<Choice[]>([]);
  const [mistakes, setMistakes] = useState<number[]>([]);
  const [hints, setHints] = useState<number[]>([]);
  const [backs, setBacks] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [record, setRecord] = useState<PracticeRecord | null>(null);
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [coach, setCoach] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState("");
  const startedAt = useRef(0);
  const topRef = useRef<HTMLDivElement>(null);

  const steps = mission?.steps ?? [];
  const stepIndex = path.length;
  const currentScreenId = path.length ? path[path.length - 1].option.next : store?.start ?? "";
  const screen = store ? getScreen(store, currentScreenId) : undefined;
  const expected = mode && mode !== "free" ? steps[stepIndex] : undefined;
  const finished = screen?.kind === "done";

  const cart: CartLine[] = useMemo(
    () => path.filter((c) => typeof c.option.price === "number").map((c) => ({ label: c.option.label.replace(/\s*\(\+.*\)/, ""), price: c.option.price ?? 0 })),
    [path],
  );

  useEffect(() => () => stopSpeaking(), []);

  // 단계가 바뀔 때 안내 (따라 하기는 자동으로 소리, 혼자 해 보기는 화면 이름만)
  useEffect(() => {
    if (!mode || !screen || finished) return;
    if (mode === "guided" && expected) {
      setFeedback({ tone: "info", text: expected.say });
      say(expected.say);
    } else if (mode === "self") {
      setFeedback({ tone: "info", text: `${stepIndex + 1}단계: ‘${screen.title}’ 화면이에요. 맞는 버튼을 찾아 눌러 보세요.` });
    } else if (mode === "free") {
      setFeedback({ tone: "info", text: `‘${screen.title}’ 화면이에요. 아무 버튼이나 눌러 보세요.` });
    }
    setHintShown(false);
    setWrongId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currentScreenId, stepIndex]);

  // 끝났을 때: 분석·저장·추천
  useEffect(() => {
    if (!finished || !mode || !store || !mission || record) return;
    stopSpeaking();
    if (mode === "free") {
      setFeedback({ tone: "ok", text: "끝까지 눌러 보셨어요! 이제 ‘따라 하기’나 ‘혼자 해 보기’로 연습해 보세요." });
      return;
    }
    const stepResults = steps.map((s, i) => ({
      title: getScreen(store, s.screen)?.title ?? s.screen,
      skill: s.skill,
      mistakes: mistakes[i] ?? 0,
      hints: hints[i] ?? 0,
    }));
    const mTotal = stepResults.reduce((a, s) => a + s.mistakes, 0);
    const hTotal = stepResults.reduce((a, s) => a + s.hints, 0);
    const hardSkills = [...new Set(stepResults.filter((s) => s.mistakes > 0 || s.hints > 0).map((s) => s.skill))];
    const r: PracticeRecord = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
      storeSlug: store.slug,
      storeName: store.name,
      category: store.category,
      categoryLabel: store.categoryLabel,
      missionId: mission.id,
      missionTitle: mission.title,
      mode,
      completed: true,
      durationSec: Math.round((Date.now() - startedAt.current) / 1000),
      mistakes: mTotal,
      hints: hTotal,
      backs,
      steps: stepResults,
      hardSkills,
      difficulty: judgeDifficulty(mTotal, hTotal),
    };
    saveRecord(r);
    setRecord(r);
    if (canSaveHistory) {
      setCloudMsg("계정에 저장하는 중…");
      saveCloudRecord(r)
        .then(() => setCloudMsg("계정에도 저장했어요. 다른 기기에서도 볼 수 있어요."))
        .catch((e) => setCloudMsg(`계정 저장은 못 했어요: ${(e as Error).message} (이 기기에는 저장됐어요)`));
    } else setCloudMsg(user ? "기록 저장을 꺼 두셔서 이 기기에만 저장했어요." : "이 기기에 저장했어요. 로그인하면 계정에도 저장돼요.");
    const next = recommendNext(listRecords(), r);
    setRec(next);
    const praise = mTotal + hTotal === 0 ? "한 번도 안 틀리고 끝까지 하셨어요! 정말 잘하셨어요." : "끝까지 해내셨어요! 잘하셨어요.";
    say(`${praise} ${next ? `다음 추천 연습은 ${next.title} 이에요.` : ""}`);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (!store || !mission) {
    return (
      <div>
        <PageHeader title="연습을 찾지 못했어요" icon="🧾" />
        <Link to="/practice" className="btn-primary">
          연습 목록으로
        </Link>
      </div>
    );
  }

  function begin(m: PracticeMode) {
    setMode(m);
    reset();
    startedAt.current = Date.now();
  }

  function reset() {
    setPath([]);
    setMistakes([]);
    setHints([]);
    setBacks(0);
    setRecord(null);
    setRec(null);
    setCoach("");
    setCoachError("");
    setCloudMsg("");
    setWrongId(null);
    startedAt.current = Date.now();
  }

  function bump(arr: number[], i: number) {
    const next = [...arr];
    next[i] = (next[i] ?? 0) + 1;
    return next;
  }

  function onPick(opt: KioskOption) {
    if (!mode || !screen) return;
    if (mode === "free") {
      setPath((p) => [...p, { screen: screen.id, option: opt }]);
      return;
    }
    if (!expected) return;
    if (opt.id === expected.option && screen.id === expected.screen) {
      setPath((p) => [...p, { screen: screen.id, option: opt }]);
      if (mode === "self") say("잘하셨어요.");
      return;
    }
    // 잘못 누름 → 화면은 그대로, 왜 아닌지 설명
    const nextMistakes = bump(mistakes, stepIndex);
    setMistakes(nextMistakes);
    setWrongId(opt.id);
    window.setTimeout(() => setWrongId(null), 800);
    const correct = screen.options.find((o) => o.id === expected.option);
    const why = opt.explain ? `‘${opt.label}’: ${opt.explain}` : `‘${opt.label}’ 버튼은 지금 필요한 버튼이 아니에요.`;
    let text: string;
    if (mode === "guided") {
      text = `${why} 지금은 ‘${correct?.label ?? ""}’ 버튼을 눌러 주세요.`;
    } else if ((nextMistakes[stepIndex] ?? 0) >= 2) {
      setHintShown(true);
      setHints((h) => bump(h, stepIndex));
      text = `${why} 힌트: ${expected.hint}`;
    } else {
      text = `${why} 다시 한번 찾아보세요.`;
    }
    setFeedback({ tone: "wrong", text });
    say(text);
  }

  function onHelp() {
    if (!expected) return;
    setHints((h) => bump(h, stepIndex));
    setHintShown(true);
    const text = `${expected.say} ${expected.hint}`;
    setFeedback({ tone: "hint", text });
    say(text, true);
  }

  function onBack() {
    if (!path.length) return;
    setPath((p) => p.slice(0, -1));
    setBacks((b) => b + 1);
  }

  function onHome() {
    setPath([]);
    setBacks((b) => b + 1);
  }

  async function askCoach() {
    if (!record) return;
    setCoachLoading(true);
    setCoachError("");
    const summary = [
      `연습: ${store!.categoryLabel} 키오스크 - ${record.missionTitle} (${MODE_LABEL[record.mode]})`,
      `걸린 시간 ${record.durationSec}초, 틀린 횟수 ${record.mistakes}번, 도움 요청 ${record.hints}번, 이전으로 ${record.backs}번`,
      `단계별: ${record.steps.map((s) => `${s.title}(${SKILL_LABEL[s.skill]}) 틀림${s.mistakes} 도움${s.hints}`).join(" / ")}`,
      rec ? `앱이 추천한 다음 연습: ${rec.title}` : "",
    ].join("\n");
    try {
      const a = await askAI("coach", [{ role: "user", content: summary }], settings.easyKorean);
      setCoach(a);
      say(a);
    } catch (e) {
      setCoachError((e as Error).message);
    } finally {
      setCoachLoading(false);
    }
  }

  // ───────────────────────── 화면 ─────────────────────────
  if (!mode) {
    return (
      <div>
        <PageHeader title={mission.title} icon={store.icon} desc={`${store.name} · ${mission.description}`} />
        {store.isSample && (
          <div className="mb-4">
            <Notice>예시로 만든 가상 키오스크예요. 실제 매장과 화면이 조금 다를 수 있어요. 결제는 진짜로 되지 않아요.</Notice>
          </div>
        )}
        <h2 className="font-bold text-[1.2rem] mb-3">어떻게 연습할까요?</h2>
        <div className="space-y-3">
          {MODES.map((m) => (
            <button key={m.mode} type="button" onClick={() => begin(m.mode)} className="card tile w-full text-left p-5 flex items-center gap-4 hover:border-primary">
              <span aria-hidden className="text-[2.4rem]">
                {m.icon}
              </span>
              <span>
                <span className="block font-extrabold text-[1.25rem]">{m.title}</span>
                <span className="block text-muted">{m.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const fbStyle =
    feedback?.tone === "wrong"
      ? "bg-warn-bg border-danger text-ink"
      : feedback?.tone === "hint"
        ? "bg-sun tile border-warn text-ink"
        : feedback?.tone === "ok"
          ? "bg-mint tile border-accent text-ink"
          : "bg-sky tile border-line text-ink";

  return (
    <div ref={topRef} className="scroll-mt-24">
      <div className="flex items-center gap-2 mb-3 flex-wrap" data-noread>
        <button type="button" className="btn-line !min-h-0 py-2 !px-4" onClick={() => (stopSpeaking(), setMode(null), reset())}>
          ← 방식 다시 고르기
        </button>
        <span className="rounded-full bg-sky px-3 py-1 font-bold text-primary text-[0.9rem]">{MODE_LABEL[mode]}</span>
        {mode !== "free" && !finished && (
          <span className="font-bold text-muted text-[0.9rem]">
            {Math.min(stepIndex + 1, steps.length)} / {steps.length}단계
          </span>
        )}
      </div>

      {mode !== "free" && !finished && (
        <div className="h-3 rounded-full bg-line overflow-hidden mb-3" aria-hidden>
          <div className="h-full bg-accent transition-all" style={{ width: `${(stepIndex / steps.length) * 100}%` }} />
        </div>
      )}

      {/* 결과 */}
      {finished && record && (
        <section className="card p-5 mb-4" aria-labelledby="result-title">
          <h2 id="result-title" className="font-extrabold text-[1.4rem]">
            <span aria-hidden>🎉</span> {record.mistakes + record.hints === 0 ? "완벽해요!" : "끝까지 해내셨어요!"}
          </h2>
          <div className="grid grid-cols-3 gap-2 mt-4 text-center">
            <div className="rounded-2xl bg-sky tile p-3">
              <p className="text-muted text-[0.8rem] font-bold">걸린 시간</p>
              <p className="font-extrabold text-[1.2rem]">{record.durationSec < 60 ? `${record.durationSec}초` : `${Math.floor(record.durationSec / 60)}분 ${record.durationSec % 60}초`}</p>
            </div>
            <div className="rounded-2xl bg-peach tile p-3">
              <p className="text-muted text-[0.8rem] font-bold">틀린 횟수</p>
              <p className="font-extrabold text-[1.2rem]">{record.mistakes}번</p>
            </div>
            <div className="rounded-2xl bg-sun tile p-3">
              <p className="text-muted text-[0.8rem] font-bold">도움 받음</p>
              <p className="font-extrabold text-[1.2rem]">{record.hints}번</p>
            </div>
          </div>

          <h3 className="font-bold mt-5 mb-2">단계별로 보면</h3>
          <ol className="space-y-1.5">
            {record.steps.map((s, i) => {
              const hard = s.mistakes > 0 || s.hints > 0;
              return (
                <li key={i} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${hard ? "bg-warn-bg" : "bg-mint tile"}`}>
                  <span aria-hidden>{hard ? "⚠️" : "✅"}</span>
                  <span className="flex-1">
                    <b>{i + 1}.</b> {s.title} <span className="text-muted text-[0.85rem]">· {SKILL_LABEL[s.skill]}</span>
                  </span>
                  {hard && (
                    <span className="text-[0.85rem] font-bold text-warn whitespace-nowrap">
                      {s.mistakes ? `틀림 ${s.mistakes}` : ""}
                      {s.mistakes && s.hints ? " · " : ""}
                      {s.hints ? `도움 ${s.hints}` : ""}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {record.hardSkills.length > 0 ? (
            <p className="mt-4">
              <b>어려웠던 부분:</b> {record.hardSkills.map((s) => SKILL_LABEL[s]).join(", ")}
            </p>
          ) : (
            <p className="mt-4">
              <b>어려웠던 부분이 없어요.</b> 다음 단계로 넘어가도 좋아요!
            </p>
          )}

          {rec && (
            <div className="mt-4 rounded-2xl border-2 border-primary bg-sky tile p-4">
              <p className="text-[0.85rem] font-bold text-muted">다음 추천 연습</p>
              <p className="font-extrabold text-[1.15rem] text-primary">{rec.title}</p>
              <p className="mt-1">{rec.reason}</p>
              <button
                type="button"
                className="btn-primary w-full mt-3"
                onClick={() => {
                  if (rec.storeSlug === store.slug && rec.missionId === mission.id) begin(rec.mode);
                  else {
                    reset();
                    setMode(null);
                    navigate(`/practice/${rec.storeSlug}/${rec.missionId}`);
                  }
                }}
              >
                추천 연습 시작
              </button>
            </div>
          )}

          <div className="mt-4">
            {!coach && (
              <button type="button" className="btn-soft w-full" onClick={askCoach} disabled={coachLoading}>
                <span aria-hidden>🧑‍🏫</span> {coachLoading ? "AI 선생님이 생각하고 있어요…" : "AI 선생님 조언 듣기"}
              </button>
            )}
            {coachError && <Notice tone="error">{coachError}</Notice>}
            {coach && (
              <div className="rounded-2xl bg-mint tile p-4">
                <p className="text-[0.85rem] font-bold text-muted">AI 선생님</p>
                <p className="whitespace-pre-line mt-1">{coach}</p>
                <div className="mt-2" data-noread>
                  <SpeakButton text={coach} label="다시 듣기" />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <button type="button" className="btn-line" onClick={() => begin(mode)}>
              다시 하기
            </button>
            {mode === "guided" ? (
              <button type="button" className="btn-line" onClick={() => begin("self")}>
                혼자 해 보기
              </button>
            ) : (
              <Link to="/records" className="btn-line">
                내 기록 보기
              </Link>
            )}
          </div>
          <p className="text-muted text-[0.85rem] mt-3" role="status">{cloudMsg}</p>
        </section>
      )}

      {/* 안내 말풍선 */}
      {feedback && !(finished && record) && (
        <div className={`rounded-2xl border-2 p-4 mb-3 ${fbStyle}`} role={feedback.tone === "wrong" ? "alert" : "status"}>
          <p className="text-[1.1rem] font-bold leading-snug">
            <span aria-hidden>{feedback.tone === "wrong" ? "🙅 " : feedback.tone === "hint" ? "💡 " : feedback.tone === "ok" ? "👏 " : "🗣️ "}</span>
            {feedback.text}
          </p>
        </div>
      )}

      {screen && (
        <KioskScreen
          store={store}
          screen={screen}
          cart={cart}
          canGoBack={path.length > 0}
          highlightId={expected && (mode === "guided" || hintShown) ? expected.option : null}
          wrongId={wrongId}
          onPick={onPick}
          onBack={onBack}
          onHome={onHome}
        />
      )}

      {!finished && (
        <div className="grid grid-cols-2 gap-3 mt-4" data-noread>
          {mode !== "free" ? (
            <button type="button" className="btn bg-sun tile text-ink border-2 border-warn/40" onClick={onHelp}>
              <span aria-hidden>🙋</span> 도와주세요
            </button>
          ) : (
            <span />
          )}
          {feedback && <SpeakButton text={feedback.text} label="다시 듣기" />}
        </div>
      )}

      {finished && !record && mode === "free" && (
        <div className="grid grid-cols-2 gap-3 mt-4">
          <button type="button" className="btn-primary" onClick={() => begin("guided")}>
            따라 하기
          </button>
          <button type="button" className="btn-line" onClick={() => begin("free")}>
            다시 눌러 보기
          </button>
        </div>
      )}
    </div>
  );
}
