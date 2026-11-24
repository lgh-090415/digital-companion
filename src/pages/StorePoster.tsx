/** 키오스크 옆에 붙일 A4 포스터 (인쇄용) */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getStore } from "../../shared/stores";
import { makeQr, storeUrl } from "../lib/qr";
import { isTemporaryOrigin } from "./StoresQR";

export default function StorePoster() {
  const { slug } = useParams();
  const store = getStore(slug);
  const [img, setImg] = useState("");

  useEffect(() => {
    if (store) makeQr(storeUrl(store.slug), 900).then(setImg).catch(() => setImg(""));
  }, [store]);

  if (!store) return <p className="p-6">매장을 찾지 못했어요.</p>;

  return (
    <div className="min-h-dvh bg-white text-[#111]">
      <div className="max-w-3xl mx-auto p-4 flex gap-3 flex-wrap print:hidden">
        <Link to="/stores" className="btn-line">
          ← 매장 QR 목록
        </Link>
        <button type="button" className="btn-primary" onClick={() => window.print()} disabled={!img}>
          🖨️ 인쇄하기
        </button>
        {isTemporaryOrigin() && <p className="text-danger font-bold w-full">개발용 임시 주소예요. 고정 주소(onrender.com)에서 인쇄해 주세요.</p>}
      </div>

      <article className="poster mx-auto bg-white flex flex-col items-center text-center px-10 py-10" style={{ width: "min(100%, 210mm)" }}>
        <p className="text-[22px] font-bold" style={{ color: store.color }}>
          {store.icon} {store.name.replace(/\s*\(예시.*\)/, "")}
        </p>
        <h1 className="mt-4 text-[44px] leading-tight font-extrabold">
          키오스크가
          <br />
          어려우세요?
        </h1>
        <p className="mt-4 text-[24px] leading-snug">
          휴대전화 카메라로 아래 <b>QR</b>을 찍으면
          <br />
          AI가 <b>한 단계씩</b> 알려 드려요
        </p>
        <div className="mt-8 rounded-3xl border-[6px] p-4" style={{ borderColor: store.color }}>
          {img ? <img src={img} alt={`${store.name} QR 코드`} className="w-[300px] h-[300px]" /> : <div className="w-[300px] h-[300px]" />}
        </div>
        <ol className="mt-8 text-left text-[22px] space-y-2 font-semibold">
          <li>① 휴대전화 기본 카메라를 켜요</li>
          <li>② 이 QR에 비춰요</li>
          <li>③ 화면에 뜬 주소를 눌러요</li>
        </ol>
        <p className="mt-8 text-[18px] text-[#444]">비밀번호·카드번호는 절대 묻지 않아요. 무료예요.</p>
        <p className="mt-2 text-[18px] font-extrabold text-[#2962c4]">🤝 디지털 동행</p>
      </article>
    </div>
  );
}
