/** 아직 만들지 않은 기능: 작동하는 척하지 않고 '준비 중'이라고 분명히 알려 줍니다. */
import { Link, useParams } from "react-router-dom";
import { PageHeader, Notice } from "../components/ui";
import { FEATURES, getFeature } from "../lib/features";

export default function ComingSoon({ id: fixedId }: { id?: string }) {
  const params = useParams();
  const f = getFeature(fixedId ?? params.id);
  const ready = FEATURES.filter((x) => x.ready);

  return (
    <div>
      <PageHeader title={f?.title ?? "준비 중인 기능"} icon={f?.icon} desc={f?.desc} />
      <Notice tone="warn">
        <p className="font-bold text-[1.1rem]">아직 만들고 있는 기능이에요.</p>
        <p className="mt-1">
          {f?.plan ? `${f.plan}에서 만들 예정이에요. ` : ""}지금 눌러도 작동하지 않아요.
        </p>
      </Notice>
      <h2 className="font-bold text-[1.2rem] mt-6 mb-3">지금 쓸 수 있는 기능</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {ready.map((r) => (
          <Link key={r.id} to={r.to} className="btn-soft justify-start !px-5">
            <span aria-hidden className="text-[1.5rem]">
              {r.icon}
            </span>
            {r.title}
          </Link>
        ))}
        <Link to="/" className="btn-line justify-start !px-5">
          <span aria-hidden className="text-[1.5rem]">
            🏠
          </span>
          처음 화면으로
        </Link>
      </div>
    </div>
  );
}
