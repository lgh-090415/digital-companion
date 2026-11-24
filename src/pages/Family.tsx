/** 가족이 보는 화면: 본인이 공유를 허락한 경우에만 '요약'을 보여 줌 (로그인 필요 없음) */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getStore, SKILL_LABEL, STORES, type Skill } from "../../shared/stores";
import { Notice, PageHeader } from "../components/ui";
import { getSharedProgress, type SharedProgress } from "../lib/cloud";

const totalMissions = STORES.reduce((a, s) => a + s.missions.length, 0);

function fmt(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export default function Family() {
  const { token } = useParams();
  const [data, setData] = useState<SharedProgress | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "none" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    getSharedProgress(token)
      .then((d) => {
        setData(d);
        setState(d ? "ok" : "none");
      })
      .catch((e) => {
        setError((e as Error).message);
        setState("error");
      });
  }, [token]);

  if (state === "loading") return <p className="p-6 text-muted" role="status">불러오는 중이에요…</p>;
  if (state === "error") return <Notice tone="error">{error}</Notice>;
  if (state === "none" || !data)
    return (
      <div>
        <PageHeader title="볼 수 없는 링크예요" icon="🔒" />
        <Notice>공유가 끝났거나, 본인이 공유를 껐거나, 주소가 잘못됐어요. 본인에게 새 링크를 부탁해 주세요.</Notice>
      </div>
    );

  const rate = totalMissions ? Math.round((data.missions_done / totalMissions) * 100) : 0;
  return (
    <div className="space-y-4">
      <PageHeader title={`${data.nickname}님의 학습 현황`} icon="👨‍👩‍👧" desc="본인이 공유를 허락해서 보이는 화면이에요. 요약만 보여 드려요." />
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card tile bg-sky p-3">
          <p className="text-muted text-[0.8rem] font-bold">연습 횟수</p>
          <p className="font-extrabold text-[1.4rem]">{data.total}번</p>
        </div>
        <div className="card tile bg-mint p-3">
          <p className="text-muted text-[0.8rem] font-bold">해 본 연습</p>
          <p className="font-extrabold text-[1.4rem]">
            {data.missions_done}/{totalMissions}
          </p>
        </div>
        <div className="card tile bg-sun p-3">
          <p className="text-muted text-[0.8rem] font-bold">혼자 성공</p>
          <p className="font-extrabold text-[1.4rem]">{data.self_done}개</p>
        </div>
      </div>
      <div className="card p-4">
        <p className="font-bold">전체 연습 중 {rate}%를 해 보셨어요</p>
        <div className="h-4 rounded-full bg-line overflow-hidden mt-2" aria-hidden>
          <div className="h-full bg-accent" style={{ width: `${rate}%` }} />
        </div>
        {data.last_at && <p className="text-muted text-[0.88rem] mt-2">마지막 연습: {fmt(data.last_at)}</p>}
      </div>
      {data.hard_skills.length > 0 && (
        <section className="card p-4">
          <h2 className="font-extrabold text-[1.15rem] mb-2">어려워하시는 부분</h2>
          <ul className="space-y-1.5">
            {data.hard_skills.slice(0, 4).map((h) => (
              <li key={h.skill} className="flex justify-between rounded-xl bg-warn-bg px-3 py-2">
                <span>{SKILL_LABEL[h.skill as Skill] ?? h.skill}</span>
                <b>{h.count}번</b>
              </li>
            ))}
          </ul>
          <p className="text-muted text-[0.88rem] mt-2">이 부분을 함께 연습해 드리면 큰 도움이 돼요.</p>
        </section>
      )}
      {data.recent.length > 0 && (
        <section>
          <h2 className="font-extrabold text-[1.15rem] mb-2">최근 연습</h2>
          <ul className="space-y-2">
            {data.recent.map((r, i) => {
              const s = getStore(r.store_slug);
              const m = s?.missions.find((x) => x.id === r.mission_id);
              return (
                <li key={i} className="card p-3">
                  <b>
                    {s?.categoryLabel ?? r.category} · {m?.title ?? r.mission_id}
                  </b>
                  <span className="block text-muted text-[0.85rem]">
                    {fmt(r.created_at)} · {r.mode === "self" ? "혼자 해 보기" : "따라 하기"} · {r.difficulty}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Link to="/practice" className="btn-soft w-full">
        어떤 연습인지 직접 보기
      </Link>
    </div>
  );
}
