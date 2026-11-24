/** 점주·관리자용: 매장별 QR 만들기 · 이미지 저장 · 포스터 인쇄 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { STORES } from "../../shared/stores";
import { Notice, PageHeader } from "../components/ui";
import { makeQr, storeUrl } from "../lib/qr";

export function isTemporaryOrigin(host = window.location.hostname) {
  return host === "localhost" || host.endsWith(".github.dev") || host.endsWith(".app.github.dev") || host.startsWith("127.");
}

function StoreQrCard({ slug }: { slug: string }) {
  const store = STORES.find((s) => s.slug === slug)!;
  const url = storeUrl(slug);
  const [img, setImg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    makeQr(url)
      .then(setImg)
      .catch(() => setErr("QR을 만들지 못했어요."));
  }, [url]);

  return (
    <section className="card p-4 flex flex-col" aria-labelledby={`qr-${slug}`}>
      <h2 id={`qr-${slug}`} className="font-extrabold text-[1.15rem] flex items-center gap-2">
        <span aria-hidden>{store.icon}</span>
        {store.name}
      </h2>
      <div className="mt-3 grid place-items-center rounded-2xl bg-white p-3 border border-line">
        {img ? <img src={img} alt={`${store.name} QR 코드`} className="w-48 h-48" /> : <div className="w-48 h-48 grid place-items-center text-muted">{err || "만드는 중…"}</div>}
      </div>
      <p className="mt-2 text-[0.8rem] text-muted break-all">{url}</p>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Link to={`/stores/${slug}/poster`} className="btn-soft !text-[0.95rem]">
          포스터 인쇄
        </Link>
        <a href={img || undefined} download={`QR-${slug}.png`} className={`btn-line !text-[0.95rem] ${img ? "" : "pointer-events-none opacity-50"}`}>
          이미지 저장
        </a>
      </div>
      <Link to={`/s/${slug}`} className="text-primary underline font-bold text-[0.9rem] mt-2 text-center">
        QR로 열리는 화면 미리 보기
      </Link>
    </section>
  );
}

export default function StoresQR() {
  const temp = isTemporaryOrigin();
  return (
    <div>
      <PageHeader title="매장 QR 만들기" icon="🏪" desc="점주·관리자용이에요. 키오스크 옆에 붙이면, 어르신이 휴대전화로 찍어 바로 도움을 받을 수 있어요." />

      {temp && (
        <div className="mb-4">
          <Notice tone="warn">
            <b>지금은 개발용(임시) 주소예요.</b> 이 주소로 만든 QR은 다른 사람이 열 수 없어요. 고정 주소(onrender.com)에서 이 화면을 열어 QR을 만들어 주세요.
          </Notice>
        </div>
      )}

      <div className="mb-4">
        <Notice>
          지금 있는 매장은 모두 <b>예시</b>예요. 실제 매장에 붙이려면 그 매장 키오스크 화면 순서를 매장 목록(shared/stores.ts)에 추가한 뒤 QR을 만들어 주세요. 키오스크 회사와 연동할 필요는 없어요.
        </Notice>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STORES.map((s) => (
          <StoreQrCard key={s.slug} slug={s.slug} />
        ))}
      </div>
    </div>
  );
}
