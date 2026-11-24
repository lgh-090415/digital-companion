/** 나의 학습 기록 — 이 기기에 저장된 연습 결과를 모아 보여 주고 다음 학습을 추천 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Notice, PageHeader } from "../components/ui";
import { useAuth } from "../lib/auth";
import { deleteAllCloud, listRecentQuestions, uploadLocal, useAllRecords } from "../lib/cloud";
import { clearRecords, MODE_LABEL, recommendNext, summarize } from "../lib/records";

function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function Records() {
  const { user } = useAuth();
  const { records, localOnly, loading, error, reload, setRecords } = useAllRecords(Boolean(user));
  const [confirmClear, setConfirmClear] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveMsg, setMoveMsg] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  useEffect(() => {
    if (user) listRecentQuestions().then(setQuestions).catch(() => {});
  }, [user]);
  const sum = useMemo(() => summarize(records), [records]);
  const rec = useMemo(() => recommendNext(records, records[0]), [records]);

  return (
    <div className="space-y-5">
      <PageHeader title="나의 학습 기록" icon="📒" desc="지금까지 연습한 내용과 다음에 하면 좋은 공부를 보여 드려요." />

      <p className="text-[0.9rem] font-bold text-muted" role="status">
        {user ? (loading ? "계정 기록을 불러오는 중…" : "☁️ 계정에 저장된 기록이에요") : "📱 이 기기에 저장된 기록이에요"}
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      {user && localOnly.length > 0 && (
        <Notice>
          <p>
            이 기기에만 있는 기록이 <b>{localOnly.length}개</b> 있어요. 계정으로 옮기면 다른 기기에서도 볼 수 있어요.
          </p>
          <button
            type="button"
            className="btn-primary w-full mt-3"
            disabled={moving}
            onClick={async () => {
              setMoving(true);
              setMoveMsg("");
              try {
                await uploadLocal(localOnly);
                setMoveMsg("계정으로 옮겼어요.");
                await reload();
              } catch (e) {
                setMoveMsg((e as Error).message);
              } finally {
                setMoving(false);
              }
            }}
          >
            {moving ? "옮기는 중…" : "계정으로 옮기기"}
          </button>
          {moveMsg && <p className="mt-2 font-bold">{moveMsg}</p>}
        </Notice>
      )}

      {records.length === 0 ? (
        <Notice>
          <p className="font-bold">아직 연습 기록이 없어요.</p>
          <p className="mt-1">키오스크 연습을 한 번 해 보시면 여기에 기록이 생겨요.</p>
          <Link to="/practice" className="btn-primary mt-3">
            키오스크 연습하러 가기
          </Link>
        </Notice>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2 text-center" aria-label="요약">
            <div className="card tile bg-sky p-3">
              <p className="text-muted text-[0.8rem] font-bold">연습한 횟수</p>
              <p className="font-extrabold text-[1.4rem]">{sum.total}번</p>
            </div>
            <div className="card tile bg-mint p-3">
              <p className="text-muted text-[0.8rem] font-bold">해 본 연습</p>
              <p className="font-extrabold text-[1.4rem]">
                {sum.missionsDone}/{sum.missionsTotal}
              </p>
            </div>
            <div className="card tile bg-sun p-3">
              <p className="text-muted text-[0.8rem] font-bold">완료율</p>
              <p className="font-extrabold text-[1.4rem]">{sum.rate}%</p>
            </div>
          </section>

          <div className="card p-4">
            <p className="font-bold mb-2">전체 연습 중 해 본 정도</p>
            <div className="h-4 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuenow={sum.rate} aria-valuemin={0} aria-valuemax={100} aria-label="완료율">
              <div className="h-full bg-accent" style={{ width: `${sum.rate}%` }} />
            </div>
            <p className="text-muted text-[0.88rem] mt-2">혼자 해 보기까지 성공한 연습: {sum.missionsSelfDone}개</p>
          </div>

          {sum.hardSkills.length > 0 && (
            <section className="card p-4" aria-labelledby="hard-title">
              <h2 id="hard-title" className="font-extrabold text-[1.15rem] mb-2">
                <span aria-hidden>🔎</span> 자주 어려워한 부분
              </h2>
              <ul className="space-y-1.5">
                {sum.hardSkills.slice(0, 4).map((h) => (
                  <li key={h.skill} className="flex justify-between rounded-xl bg-warn-bg px-3 py-2">
                    <span>{h.label}</span>
                    <b>{h.count}번</b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {questions.length > 0 && (
            <section className="card p-4" aria-labelledby="q-title">
              <h2 id="q-title" className="font-extrabold text-[1.15rem] mb-2">
                <span aria-hidden>💬</span> 최근에 물어본 것
              </h2>
              <ul className="space-y-1.5">
                {questions.map((q, i) => (
                  <li key={i} className="rounded-xl bg-sky px-3 py-2">
                    {q}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {rec && (
            <Link to={`/practice/${rec.storeSlug}/${rec.missionId}`} className="card tile block p-5 border-2 border-primary bg-sky">
              <span className="text-[0.85rem] font-bold text-muted">다음 추천 공부</span>
              <span className="block font-extrabold text-[1.2rem] text-primary">{rec.title}</span>
              <span className="block mt-1">{rec.reason}</span>
            </Link>
          )}

          <section aria-labelledby="recent-title">
            <h2 id="recent-title" className="font-extrabold text-[1.15rem] mb-2">
              최근 연습
            </h2>
            <ul className="space-y-2">
              {records.slice(0, 15).map((r) => (
                <li key={r.id} className="card p-3 flex items-center gap-3">
                  <span aria-hidden className="text-[1.4rem]">
                    {r.difficulty === "쉬움" ? "🌟" : r.difficulty === "보통" ? "👍" : "💪"}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold truncate">
                      {r.categoryLabel} · {r.missionTitle}
                    </span>
                    <span className="block text-muted text-[0.85rem]">
                      {fmtDate(r.date)} · {MODE_LABEL[r.mode]} · 틀림 {r.mistakes} · 도움 {r.hints}
                    </span>
                  </span>
                  <span className="text-[0.85rem] font-bold shrink-0">{r.difficulty}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="card p-4">
            <p className="text-muted text-[0.9rem]">
              {user ? "계정과 이 기기의 기록을 함께 지워요. 가족 공유는 마이페이지에서 켜고 끌 수 있어요." : "기록은 이 기기에만 저장돼요. 로그인하면 계정에 저장하고, 원하시면 가족과 공유할 수 있어요."}
            </p>
            {!confirmClear ? (
              <button type="button" className="btn-line w-full mt-3" onClick={() => setConfirmClear(true)}>
                기록 모두 지우기
              </button>
            ) : (
              <div className="mt-3">
                <p className="font-bold text-danger">정말 지울까요? 지우면 되돌릴 수 없어요.</p>
                <div className="grid grid-cols-2 gap-3 mt-2">
                  <button type="button" className="btn-line" onClick={() => setConfirmClear(false)}>
                    아니요
                  </button>
                  <button
                    type="button"
                    className="btn bg-danger text-white"
                    onClick={async () => {
                      if (user) await deleteAllCloud().catch(() => {});
                      clearRecords();
                      setRecords([]);
                      setConfirmClear(false);
                    }}
                  >
                    네, 지울게요
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
