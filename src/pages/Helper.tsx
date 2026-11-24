/**
 * ① AI 화면 도우미 — 카메라로 키오스크를 비추거나(휴대폰·태블릿), 화면을 공유하면(컴퓨터)
 *    '보고 알려주세요'를 누를 때마다 사진 한 장을 AI에게 보내 다음에 누를 버튼을 안내합니다.
 * 지키는 약속: 사용자가 직접 시작·언제든 끄기 / 켜져 있는 동안 항상 표시 / 사진 저장 안 함 / 5분 안 쓰면 자동으로 끄기
 */
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getStore } from "../../shared/stores";
import { Notice, PageHeader, SpeakButton } from "../components/ui";
import { askGuide, useHealth, type Guide, type GuideMode } from "../lib/api";
import { useAuth } from "../lib/auth";
import { saveChat } from "../lib/cloud";
import { cameraSupported, captureFrame, openStream, screenShareSupported, stopStream, tapToVideoPoint, type Source } from "../lib/camera";
import { useSettings } from "../lib/settings";
import { stopSpeaking, useSpeechRecognition } from "../lib/speech";

type Phase = "choose" | "consent" | "live";
const IDLE_LIMIT_MS = 5 * 60 * 1000;
const DEFAULT_GOALS = ["포장 주문하기", "카드로 결제하기", "주문 취소하기", "영수증 받기"];

const USER_TEXT: Record<GuideMode, string> = {
  start: "이 화면에서 뭘 눌러야 해요?",
  next: "했어요. 다음은요?",
  rephrase: "잘 모르겠어요. 다른 말로 설명해 주세요.",
  back: "잘못 누른 것 같아요.",
  zoom: "이 부분이 뭐예요?",
  translate: "화면의 영어 뜻을 알려 주세요.",
};

function speechFor(g: Guide) {
  if (g.sensitive_screen) return "이 화면은 비밀번호나 카드 정보를 넣는 화면이에요. 숫자는 직접 확인하고 입력해 주세요. " + g.instruction;
  let t = g.instruction;
  if (g.button_label && !t.includes(g.button_label)) t += ` 누를 버튼은 ${g.button_label} 이에요.`;
  if (g.location_hint && !t.includes(g.location_hint)) t += ` 위치는 ${g.location_hint}.`;
  return t;
}

export default function Helper() {
  const [params] = useSearchParams();
  const store = getStore(params.get("store") ?? undefined);
  const wantTranslate = params.get("intent") === "translate";
  const { settings, say } = useSettings();
  const { canSaveHistory } = useAuth();
  const { health } = useHealth();
  const stt = useSpeechRecognition();

  const [phase, setPhase] = useState<Phase>("choose");
  const [source, setSource] = useState<Source>("camera");
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [notice, setNotice] = useState("");

  const [goal, setGoal] = useState(wantTranslate ? "화면의 영어 뜻 알기" : "");
  const [guide, setGuide] = useState<Guide | null>(null);
  const [history, setHistory] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [zoomPick, setZoomPick] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [editGoal, setEditGoal] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastActive = useRef(Date.now());
  const resultRef = useRef<HTMLElement>(null);
  const touch = () => (lastActive.current = Date.now());

  const stop = useCallback((why = "") => {
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setPhase("choose");
    setZoomPick(false);
    setPreview("");
    stopSpeaking();
    if (why) setNotice(why);
  }, []);

  // 화면을 떠나면 반드시 끄기
  useEffect(() => () => stopStream(streamRef.current), []);

  // 5분 동안 안 쓰면 자동으로 끄기 / 카메라는 앱을 벗어나면 끄기
  useEffect(() => {
    if (phase !== "live") return;
    const timer = window.setInterval(() => {
      if (Date.now() - lastActive.current > IDLE_LIMIT_MS) stop("5분 동안 쓰지 않아서 카메라를 껐어요. 필요하면 다시 켜 주세요.");
    }, 15_000);
    const onHide = () => {
      if (document.hidden && source === "camera") stop("다른 화면으로 가셔서 카메라를 껐어요. 필요하면 다시 켜 주세요.");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [phase, source, stop]);

  // 기다리는 시간 표시
  useEffect(() => {
    if (!loading) return;
    setElapsed(0);
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [loading]);

  function choose(s: Source) {
    setSource(s);
    setMediaError("");
    setNotice("");
    if (agreed) void start(s);
    else setPhase("consent");
  }

  async function start(s: Source) {
    setStarting(true);
    setMediaError("");
    try {
      const stream = await openStream(s);
      streamRef.current = stream;
      // 브라우저의 '공유 중지' 버튼을 누르면 우리 쪽도 끄기
      stream.getVideoTracks()[0]?.addEventListener("ended", () => stop("공유를 멈췄어요."));
      setAgreed(true);
      setPhase("live");
      setGuide(null);
      setHistory([]);
      touch();
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
      say(s === "camera" ? "카메라가 켜졌어요. 키오스크 화면을 비추고 보고 알려주세요 버튼을 눌러 주세요." : "화면 공유가 시작됐어요.");
    } catch (e) {
      setMediaError((e as Error).message);
      setPhase("choose");
    } finally {
      setStarting(false);
    }
  }

  async function ask(mode: GuideMode, focus?: { x: number; y: number }) {
    if (loading) return;
    touch();
    setError("");
    let image: string | undefined;
    if (mode !== "rephrase") {
      const v = videoRef.current;
      const shot = v ? captureFrame(v, focus) : null;
      if (!shot || !shot.base64) {
        setError("화면이 아직 준비되지 않았어요. 1~2초 뒤 다시 눌러 주세요.");
        return;
      }
      image = shot.base64;
      setPreview(shot.preview);
    }
    stopSpeaking();
    setLoading(true);
    try {
      const g = await askGuide({
        mode,
        goal: goal.trim(),
        source,
        image,
        storeSlug: store?.slug,
        easyKorean: settings.easyKorean,
        history,
        previous: guide?.instruction,
      });
      setGuide(g);
      setShowTerms(mode === "translate" || mode === "zoom");
      setHistory((h) => [...h, { role: "user" as const, text: USER_TEXT[mode] }, { role: "assistant" as const, text: g.instruction }].slice(-8));
      say(speechFor(g));
      if (canSaveHistory) void saveChat(`${goal.trim() || "(목표 없음)"} — ${USER_TEXT[mode]}`, g.instruction, "helper").catch(() => {});
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      touch();
    }
  }

  function onVideoTap(e: MouseEvent<HTMLVideoElement>) {
    if (!zoomPick || !videoRef.current) return;
    const p = tapToVideoPoint(videoRef.current, e.clientX, e.clientY);
    if (!p) return;
    setZoomPick(false);
    void ask("zoom", p);
  }

  const goalChips = store ? store.missions.map((m) => m.title) : DEFAULT_GOALS;
  const what = source === "camera" ? "카메라" : "화면 공유";

  // ───────────────────────── 화면 ─────────────────────────
  return (
    <div>
      <PageHeader
        title="AI 화면 도우미"
        icon="📷"
        desc="키오스크나 화면을 보여 주시면, 다음에 무엇을 누를지 한 단계씩 알려 드려요."
      />

      {store && (
        <div className="card tile bg-mint border-transparent p-4 mb-4 flex items-center gap-3">
          <span aria-hidden className="text-[2rem]">
            {store.icon}
          </span>
          <p>
            <b>{store.name}</b>에서 도와드릴게요.
            <span className="block text-muted text-[0.9rem]">이 매장 키오스크 특징을 AI가 참고해요.</span>
          </p>
        </div>
      )}

      {notice && (
        <div className="mb-4">
          <Notice>{notice}</Notice>
        </div>
      )}
      {mediaError && (
        <div className="mb-4">
          <Notice tone="error">{mediaError}</Notice>
        </div>
      )}

      {/* 1) 고르기 */}
      {phase === "choose" && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => choose("camera")}
            disabled={starting || !cameraSupported}
            className="card tile w-full text-left p-5 flex items-center gap-4 hover:border-primary disabled:opacity-50"
          >
            <span aria-hidden className="bg-sky tile grid place-items-center w-20 h-20 rounded-2xl text-[2.6rem] shrink-0">
              📷
            </span>
            <span>
              <span className="block font-extrabold text-[1.3rem]">카메라로 비추기</span>
              <span className="block text-muted">휴대전화로 키오스크·기계 화면·안내문을 비춰요</span>
              <span className="inline-block mt-1 text-[0.8rem] font-bold text-accent">추천</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => choose("screen")}
            disabled={starting || !screenShareSupported}
            className="card tile w-full text-left p-5 flex items-center gap-4 hover:border-primary disabled:opacity-50"
          >
            <span aria-hidden className="bg-lilac tile grid place-items-center w-20 h-20 rounded-2xl text-[2.6rem] shrink-0">
              🖥️
            </span>
            <span>
              <span className="block font-extrabold text-[1.3rem]">이 기기 화면 보여주기</span>
              <span className="block text-muted">
                {screenShareSupported ? "컴퓨터에서 보고 있는 다른 창·탭을 AI에게 보여 줘요" : "이 기기(휴대전화·태블릿)에서는 쓸 수 없어요"}
              </span>
            </span>
          </button>
          {starting && <Notice>켜는 중이에요… 허용할지 묻는 창이 뜨면 ‘허용’을 눌러 주세요.</Notice>}
          <p className="text-muted text-[0.88rem] pt-2">
            ※ 휴대전화의 다른 앱 화면을 계속 따라가며 안내하는 기능은 안드로이드 전용 앱(화면 녹화 권한)이 있어야 해서 아직 없어요. 지금은 다른 휴대전화나 이 휴대전화 카메라로 비춰 주세요.
          </p>
        </div>
      )}

      {/* 2) 동의 */}
      {phase === "consent" && (
        <section className="card p-5" aria-labelledby="consent-title">
          <h2 id="consent-title" className="font-extrabold text-[1.3rem] mb-3">
            {what}를 켜기 전에 알려 드려요
          </h2>
          <ul className="space-y-2 text-[1.02rem]">
            <li>✅ {what}는 <b>직접 켜고, 언제든 ‘끄기’</b>로 끌 수 있어요.</li>
            <li>✅ 켜져 있는 동안 화면 아래에 <b>빨간 표시</b>가 계속 보여요.</li>
            <li>✅ <b>‘보고 알려주세요’를 누를 때만</b> 사진 한 장을 AI에게 보내요. 영상은 보내지 않아요.</li>
            <li>✅ 사진은 <b>저장하지 않아요.</b> 5분 동안 안 쓰면 자동으로 꺼져요.</li>
            <li>⚠️ 비밀번호·카드번호·주민번호가 보이는 화면은 <b>비추지 마세요.</b> 결제는 직접 확인하고 누르세요.</li>
            {health?.freeTierNotice && <li>ℹ️ 지금은 무료 AI(Google Gemini)를 써서, 보낸 사진이 Google 서비스 개선에 쓰일 수 있어요.</li>}
          </ul>
          <div className="grid grid-cols-2 gap-3 mt-5">
            <button type="button" className="btn-line" onClick={() => setPhase("choose")}>
              취소
            </button>
            <button type="button" className="btn-primary" onClick={() => start(source)} disabled={starting}>
              {starting ? "켜는 중…" : "알겠어요, 켜기"}
            </button>
          </div>
        </section>
      )}

      {/* 3) 사용 중 */}
      {phase === "live" && (
        <div className="space-y-4">
          <div className="relative rounded-3xl overflow-hidden bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              onClick={onVideoTap}
              className={`w-full max-h-[52vh] object-contain ${zoomPick ? "cursor-crosshair" : ""}`}
              aria-label={zoomPick ? "크게 볼 부분을 눌러 주세요" : `${what} 미리보기`}
            />
            <span className="absolute top-3 left-3 rounded-full bg-danger text-white font-bold text-[0.85rem] px-3 py-1" aria-hidden>
              ● {source === "camera" ? "카메라" : "화면 공유"} 켜짐
            </span>
            {zoomPick && (
              <div className="absolute inset-x-0 bottom-0 bg-black/70 text-white text-center font-bold p-3" role="status">
                크게 볼 부분을 손가락으로 눌러 주세요
              </div>
            )}
          </div>

          {/* 안내 결과 */}
          {guide && !loading && (
            <section ref={resultRef} className="card p-5 scroll-mt-24" aria-live="polite" aria-label="AI 안내">
              {guide.goal_reached && (
                <p className="rounded-2xl bg-mint tile p-3 font-extrabold text-[1.15rem] mb-3">
                  <span aria-hidden>👏</span> 다 하셨어요! 잘하셨어요.
                </p>
              )}
              {guide.sensitive_screen && (
                <div className="mb-3">
                  <Notice tone="warn">
                    <b>비밀번호·카드 정보를 넣는 화면이에요.</b> 숫자는 AI가 읽지 않아요. 주변을 살피고 직접 확인하며 입력해 주세요.
                  </Notice>
                </div>
              )}
              {guide.screen_summary && <p className="text-muted text-[0.95rem] mb-1">{guide.screen_summary}</p>}
              <p className="text-[1.35rem] font-extrabold leading-snug">{guide.instruction}</p>

              {guide.button_label && (
                <div className="mt-4 rounded-2xl border-2 border-primary bg-sky tile p-4">
                  <p className="text-[0.85rem] font-bold text-muted">누를 버튼</p>
                  <p className="text-[1.5rem] font-extrabold text-primary break-words">“{guide.button_label}”</p>
                  {guide.location_hint && (
                    <p className="mt-1 font-semibold">
                      <span aria-hidden>📍</span> {guide.location_hint}
                    </p>
                  )}
                </div>
              )}

              {guide.confidence === "low" && (
                <div className="mt-3">
                  <Notice tone="warn">
                    <b>잘 안 보여서 확실하지 않아요.</b> {guide.uncertainty_note || "조금 더 가까이, 정면에서, 빛 반사를 피해 다시 찍어 주세요."}
                  </Notice>
                </div>
              )}

              <div className="flex flex-wrap gap-2 mt-4" data-noread>
                <SpeakButton text={speechFor(guide)} label="다시 듣기" />
                {guide.english_terms.length > 0 && (
                  <button type="button" className="btn-line !min-h-0 py-2 !px-4" onClick={() => setShowTerms((s) => !s)} aria-expanded={showTerms}>
                    <span aria-hidden>🔤</span> 영어 버튼 뜻 {showTerms ? "접기" : `보기 (${guide.english_terms.length})`}
                  </button>
                )}
              </div>

              {showTerms && guide.english_terms.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {guide.english_terms.map((t, i) => (
                    <li key={i} className="rounded-2xl bg-sun tile p-3">
                      <span className="font-extrabold" lang="en">
                        {t.en}
                      </span>{" "}
                      → <b>{t.ko}</b>
                      <span className="block text-[0.92rem] text-ink/80">{t.meaning}</span>
                    </li>
                  ))}
                </ul>
              )}

              {guide.back_tip && (
                <p className="mt-3 text-[0.95rem]">
                  <span aria-hidden>↩️</span> <b>되돌아가려면:</b> {guide.back_tip}
                </p>
              )}
            </section>
          )}

          {loading && (
            <Notice>
              <span aria-hidden>👀</span> 화면을 보고 있어요… {elapsed}초 <span className="text-muted">(보통 10~20초, 붐비면 더 걸려요)</span>
            </Notice>
          )}
          {error && <Notice tone="error">{error}</Notice>}

          {/* 목표: 안내를 받기 전에는 크게, 받은 뒤에는 한 줄로 */}
          {!guide || editGoal ? (
            <section className="card p-4" aria-labelledby="goal-label">
              <label id="goal-label" htmlFor="goal" className="font-bold text-[1.1rem] block mb-2">
                하고 싶은 일 <span className="text-muted font-normal text-[0.9rem]">(말하지 않아도 돼요)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="예: 아메리카노 포장 주문"
                  maxLength={120}
                  className="flex-1 min-w-0 rounded-2xl border-2 border-line bg-card px-4 text-[1.05rem]"
                  style={{ minHeight: "var(--tap)" }}
                />
                {stt.supported && (
                  <button
                    type="button"
                    className={stt.listening ? "btn bg-danger text-white" : "btn-soft"}
                    onClick={() => (stt.listening ? stt.stop() : stt.start((t) => setGoal(t)))}
                    aria-label={stt.listening ? "말하기 끝내기" : "하고 싶은 일을 말로 입력"}
                  >
                    <span aria-hidden>{stt.listening ? "⏹" : "🎤"}</span>
                  </button>
                )}
              </div>
              {stt.listening && <p className="mt-2 font-bold text-primary">{stt.interim || "말씀해 주세요…"}</p>}
              {stt.error && <p className="mt-2 text-warn text-[0.9rem]">{stt.error}</p>}
              <div className="flex flex-wrap gap-2 mt-3">
                {goalChips.map((c) => (
                  <button key={c} type="button" className="chip" onClick={() => (setGoal(c), setEditGoal(false))} aria-pressed={goal === c}>
                    {c}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <div className="card px-4 py-3 flex items-center gap-3">
              <p className="flex-1 min-w-0">
                <span className="text-muted text-[0.85rem] block">하고 싶은 일</span>
                <span className="font-bold truncate block">{goal || "(말하지 않음)"}</span>
              </p>
              <button type="button" className="btn-line !min-h-0 py-2 !px-4" onClick={() => setEditGoal(true)}>
                바꾸기
              </button>
            </div>
          )}

          {/* 묻기 버튼 */}
          {!guide ? (
            <button type="button" className="btn-primary w-full !text-[1.2rem]" style={{ minHeight: "calc(var(--tap) * 1.3)" }} onClick={() => ask(wantTranslate ? "translate" : "start")} disabled={loading}>
              <span aria-hidden>📸</span> 지금 화면 보고 알려주세요
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="btn-primary col-span-2 !text-[1.2rem]" style={{ minHeight: "calc(var(--tap) * 1.3)" }} onClick={() => ask("next")} disabled={loading}>
                <span aria-hidden>✅</span> 했어요, 다음은요?
              </button>
              <button type="button" className="btn-soft" onClick={() => ask("start")} disabled={loading}>
                <span aria-hidden>📸</span> 다시 보기
              </button>
              <button type="button" className="btn-soft" onClick={() => ask("rephrase")} disabled={loading}>
                <span aria-hidden>💬</span> 다른 말로
              </button>
              <button type="button" className="btn-soft" onClick={() => ask("back")} disabled={loading}>
                <span aria-hidden>↩️</span> 잘못 눌렀어요
              </button>
              <button type="button" className="btn-soft" onClick={() => ask("translate")} disabled={loading}>
                <span aria-hidden>🔤</span> 영어 뜻
              </button>
              <button
                type="button"
                className={`col-span-2 ${zoomPick ? "btn bg-sun text-ink border-2 border-warn" : "btn-soft"}`}
                onClick={() => setZoomPick((z) => !z)}
                disabled={loading}
                aria-pressed={zoomPick}
              >
                <span aria-hidden>🔍</span> {zoomPick ? "크게 보기 취소" : "한 부분 크게 보고 설명 듣기"}
              </button>
            </div>
          )}

          {preview && (
            <details className="text-muted text-[0.88rem]">
              <summary className="cursor-pointer py-2">AI에게 보낸 사진 보기 (저장되지 않아요)</summary>
              <img src={preview} alt="AI에게 보낸 사진" className="mt-2 rounded-2xl max-h-56 border border-line" />
            </details>
          )}

          <p className="text-muted text-[0.85rem]">
            AI 안내가 틀릴 수도 있어요. 결제·송금처럼 돈이 드는 버튼은 화면 글자를 꼭 직접 확인하고 누르세요. 도움이 더 필요하면 직원에게 물어보셔도 괜찮아요.
          </p>

          <div className="h-24" aria-hidden />

          {/* 항상 보이는 켜짐 표시 + 끄기 */}
          <div
            className="fixed left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded-full bg-danger text-white shadow-lg pl-5 pr-2 py-2"
            style={{ bottom: "calc(var(--tap) + 1.25rem + env(safe-area-inset-bottom))" }}
            role="status"
            data-noread
          >
            <span className="font-bold whitespace-nowrap">
              <span aria-hidden className="animate-pulse">
                ●
              </span>{" "}
              {what} 켜짐 · 저장 안 함
            </span>
            <button type="button" onClick={() => stop("껐어요.")} className="rounded-full bg-white text-danger font-extrabold px-5 py-2" style={{ minHeight: "calc(var(--tap) * 0.75)" }}>
              끄기
            </button>
          </div>
        </div>
      )}

      {phase !== "live" && (
        <p className="mt-6 text-[0.95rem]">
          먼저 연습해 보고 싶으세요? <Link to="/practice" className="underline font-bold text-primary">키오스크 연습</Link>
        </p>
      )}
    </div>
  );
}
