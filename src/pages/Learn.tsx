import { Link } from "react-router-dom";
import { PageHeader } from "../components/ui";
import { getFeature, TINT_BG } from "../lib/features";

const ITEMS = ["practice", "basics", "records", "translate"];

export default function Learn() {
  return (
    <div>
      <PageHeader title="학습" icon="📚" desc="연습하고, 배우고, 내 기록을 확인하는 곳이에요." />
      <div className="grid gap-3 sm:grid-cols-2">
        {ITEMS.map((id) => {
          const f = getFeature(id)!;
          return (
            <Link key={id} to={f.to} className="card tile flex items-center gap-4 p-4 hover:border-primary" aria-label={`${f.title}. ${f.desc}${f.ready ? "" : ". 준비 중"}`}>
              <span aria-hidden className={`${TINT_BG[f.tint]} tile grid place-items-center w-16 h-16 rounded-2xl text-[2rem] shrink-0`}>
                {f.icon}
              </span>
              <span>
                <span className="font-extrabold text-[1.15rem] block">
                  {f.title}
                  {!f.ready && <span className="ml-2 text-[0.75rem] font-bold text-muted bg-line/70 rounded-full px-2 py-0.5 align-middle">준비 중</span>}
                </span>
                <span className="text-muted text-[0.92rem]">{f.desc}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
