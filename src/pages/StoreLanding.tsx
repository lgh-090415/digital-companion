/** 매장 QR을 찍으면 열리는 화면: 지금 도움받기(카메라) 또는 먼저 연습하기 */
import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { getStore } from "../../shared/stores";
import { Notice, PageHeader } from "../components/ui";
import { useSettings } from "../lib/settings";

export default function StoreLanding() {
  const { slug } = useParams();
  const store = getStore(slug);
  const { say } = useSettings();

  useEffect(() => {
    if (store) say(`${store.name.replace(/\s*\(예시.*\)/, "")}에 오셨네요. 키오스크 앞이시면 카메라로 도와주세요 버튼을, 미리 연습하시려면 연습 버튼을 눌러 주세요.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (!store) {
    return (
      <div>
        <PageHeader title="매장을 찾지 못했어요" icon="🏪" />
        <Notice tone="warn">QR 주소가 바뀌었거나 없는 매장이에요. 직원에게 물어보시거나 아래에서 다시 찍어 주세요.</Notice>
        <div className="grid gap-3 mt-4">
          <Link to="/scan" className="btn-primary">
            QR 다시 찍기
          </Link>
          <Link to="/" className="btn-line">
            처음 화면으로
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title={store.name} icon={store.icon} desc={`${store.intro} 무엇을 도와드릴까요?`} />

      {store.isSample && <Notice>예시로 만든 매장이에요. 실제 매장과 화면이 다를 수 있어요.</Notice>}

      <Link
        to={`/helper?store=${store.slug}`}
        className="card tile flex items-center gap-4 p-5 border-2 border-primary bg-sky hover:shadow-md"
        aria-label="지금 키오스크 앞이에요. 카메라로 비추면 무엇을 누를지 알려 드려요"
      >
        <span aria-hidden className="text-[2.8rem]">
          📷
        </span>
        <span>
          <span className="block font-extrabold text-[1.35rem] text-primary">지금 키오스크 앞이에요</span>
          <span className="block">카메라로 비추면 무엇을 누를지 한 단계씩 알려 드려요</span>
        </span>
      </Link>

      <section className="card p-5" aria-labelledby="practice-title">
        <h2 id="practice-title" className="font-extrabold text-[1.25rem] flex items-center gap-2">
          <span aria-hidden>🧾</span> 먼저 연습해 볼래요
        </h2>
        <p className="text-muted mt-1">이 매장 키오스크와 비슷한 화면으로 미리 눌러 봐요. 진짜 결제는 되지 않아요.</p>
        <div className="grid gap-2 mt-3">
          {store.missions.map((m) => (
            <Link key={m.id} to={`/practice/${store.slug}/${m.id}`} className="btn-soft justify-between !px-5">
              <span>{m.title}</span>
              <span aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card p-5" aria-labelledby="tips-title">
        <h2 id="tips-title" className="font-extrabold text-[1.15rem]">
          <span aria-hidden>💡</span> 이 매장 키오스크는 이래요
        </h2>
        <ul className="mt-2 space-y-1.5 list-disc pl-5">
          {store.kioskTips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <p className="text-muted text-[0.88rem]">어려우시면 언제든 직원에게 도움을 요청하셔도 괜찮아요.</p>
    </div>
  );
}
