/**
 * [1부] 확인용 화면
 * 서버·AI 키·Supabase 설정이 제대로 됐는지만 보여 줍니다.
 * 2부에서 이 파일을 실제 앱(메인 화면·하단 메뉴)으로 바꿉니다.
 */
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { STORES } from "../shared/stores";

type Health = { ok: boolean; ai: boolean; provider: "gemini" | "anthropic" | null; model: string | null; freeTierNotice: boolean };

function Row({ ok, label, help }: { ok: boolean | null; label: string; help: string }) {
  return (
    <li className="flex gap-3 items-start rounded-2xl bg-card border border-line p-4">
      <span className="text-2xl" aria-hidden>{ok === null ? "⏳" : ok ? "✅" : "⚠️"}</span>
      <div>
        <p className="font-bold">{label}</p>
        {!ok && <p className="text-muted text-[0.9rem] mt-1">{help}</p>}
      </div>
    </li>
  );
}

function SetupCheck() {
  const [health, setHealth] = useState<Health | null>(null);
  const [err, setErr] = useState("");
  const supabaseOk = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setErr("서버에 연결하지 못했어요. 서버가 켜져 있는지 확인해 주세요."));
  }, []);

  return (
    <main className="max-w-2xl mx-auto p-5">
      <h1 className="text-[1.6rem] font-extrabold text-primary">🤝 디지털 동행 — 1부 설정 확인</h1>
      <p className="text-muted mt-1">아래 항목이 모두 ✅ 이면 다음 단계로 넘어갈 준비가 됐어요.</p>
      {err && <p className="mt-4 rounded-2xl bg-warn-bg text-warn p-4 font-bold">{err}</p>}
      <ul className="mt-5 space-y-3">
        <Row ok={health ? health.ok : err ? false : null} label="서버 연결" help="터미널에서 npm run build && npm start 로 서버를 켜 주세요." />
        <Row
          ok={health ? health.ai : err ? false : null}
          label={health?.ai ? `AI 연결됨 (${health.provider === "gemini" ? "Google Gemini 무료" : "Claude"} · ${health.model})` : "AI 키"}
          help=".env 에 GEMINI_API_KEY 를 넣고 서버를 다시 켜 주세요. (Google AI Studio에서 무료 발급)"
        />
        <Row ok={supabaseOk} label="Supabase 연결 정보" help=".env 에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 를 넣고 다시 빌드하세요." />
      </ul>
      {health?.freeTierNotice && (
        <p className="mt-4 rounded-2xl bg-warn-bg text-warn p-4 text-[0.9rem]">
          ℹ️ 무료 Gemini는 보낸 사진·글이 Google 제품 개선에 쓰일 수 있어요. 시험·발표용으로는 괜찮지만, 실제 서비스로 내놓을 때는 유료 등급이나 Claude로 바꾸세요.
          (우리 서버와 DB에는 사진을 저장하지 않습니다.)
        </p>
      )}
      <h2 className="text-[1.2rem] font-bold mt-8">연습용 매장 템플릿 ({STORES.length}곳, 모두 예시)</h2>
      <ul className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
        {STORES.map((s) => (
          <li key={s.slug} className="rounded-2xl bg-sky p-4">
            <span className="text-3xl" aria-hidden>{s.icon}</span>
            <p className="font-bold mt-1">{s.categoryLabel}</p>
            <p className="text-muted text-[0.85rem]">{s.missions.length}개 연습 과제</p>
          </li>
        ))}
      </ul>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SetupCheck />
  </React.StrictMode>,
);
