import { useMemo } from "react";
import { Link } from "react-router-dom";
import { STORES } from "../../shared/stores";
import { PageHeader } from "../components/ui";
import { useAuth } from "../lib/auth";
import { useAllRecords } from "../lib/cloud";
import { missionDone, recommendNext } from "../lib/records";

export default function PracticeList() {
  const { user } = useAuth();
  const { records } = useAllRecords(Boolean(user));
  const rec = useMemo(() => recommendNext(records), [records]);

  return (
    <div>
      <PageHeader title="키오스크 연습" icon="🧾" desc="실제 기계처럼 생긴 화면으로 미리 연습해요. 틀려도 괜찮아요, 진짜 결제는 되지 않아요." />

      {rec && (
        <Link to={`/practice/${rec.storeSlug}/${rec.missionId}`} className="card tile block p-5 mb-5 border-2 border-primary bg-sky">
          <span className="text-[0.85rem] font-bold text-muted">오늘의 추천</span>
          <span className="block font-extrabold text-[1.25rem] text-primary">{rec.title}</span>
          <span className="block mt-1">{rec.reason}</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {STORES.map((s) => (
          <section key={s.slug} className="card p-4" aria-labelledby={`st-${s.slug}`}>
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid place-items-center w-14 h-14 rounded-2xl text-[2rem] shrink-0 tile" style={{ background: `${s.color}22` }}>
                {s.icon}
              </span>
              <div>
                <h2 id={`st-${s.slug}`} className="font-extrabold text-[1.2rem]">
                  {s.categoryLabel}
                </h2>
                <p className="text-muted text-[0.88rem]">{s.name}</p>
              </div>
            </div>
            <ul className="mt-3 space-y-2">
              {s.missions.map((m) => {
                const d = missionDone(records, s.slug, m.id);
                return (
                  <li key={m.id}>
                    <Link to={`/practice/${s.slug}/${m.id}`} className="btn-soft w-full justify-between !text-left !px-4">
                      <span>{m.title}</span>
                      <span className="shrink-0 text-[0.85rem]">
                        {d.self ? "✅ 혼자 성공" : d.any ? "☑️ 따라 해 봄" : "시작 →"}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <p className="text-muted text-[0.88rem] mt-5">
        ※ 지금 있는 6곳은 모두 예시로 만든 가상 매장이에요. 실제 매장 화면은 매장과 협력해 추가할 수 있어요.
      </p>
    </div>
  );
}
