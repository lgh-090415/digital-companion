/** 여러 화면에서 함께 쓰는 큰 버튼·스위치·안내 상자 */
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useSettings } from "../lib/settings";

/** 화면 제목 + 뒤로 가기 */
export function PageHeader({ title, desc, icon }: { title: string; desc?: string; icon?: string }) {
  const navigate = useNavigate();
  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
        className="btn-line !min-h-0 py-2 !px-4 mb-3"
        aria-label="이전 화면으로 돌아가기"
        data-noread
      >
        <span aria-hidden>←</span> 뒤로
      </button>
      <h1 className="text-[1.6rem] font-extrabold flex items-center gap-2">
        {icon && <span aria-hidden>{icon}</span>}
        {title}
      </h1>
      {desc && <p className="text-muted mt-1">{desc}</p>}
    </div>
  );
}

/** 켜기/끄기 스위치 (글자로 상태도 함께 보여 줌) */
export function Toggle({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="card w-full flex flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left"
      style={{ minHeight: "var(--tap)" }}
    >
      <span className="flex-1 min-w-[62%]">
        <span className="block font-bold text-[1.1rem]">{label}</span>
        {desc && <span className="block text-muted text-[0.9rem] mt-0.5">{desc}</span>}
      </span>
      <span className="ml-auto shrink-0 flex items-center gap-3">
        <span className={`font-bold text-[0.9rem] ${checked ? "text-primary" : "text-muted"}`}>{checked ? "켜짐" : "꺼짐"}</span>
        <span aria-hidden className={`relative w-16 h-9 rounded-full transition ${checked ? "bg-primary" : "bg-line"}`}>
          <span className={`absolute top-1 h-7 w-7 rounded-full bg-card shadow transition-all ${checked ? "left-8" : "left-1"}`} />
        </span>
      </span>
    </button>
  );
}

/** 여러 개 중 하나 고르기 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; sample?: ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="card p-4">
      <legend className="sr-only">{label}</legend>
      <p className="font-bold text-[1.1rem] mb-3" aria-hidden>
        {label}
      </p>
      <div className={`grid gap-2`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`btn !px-2 flex-col !gap-1 border-2 ${on ? "bg-primary text-on-primary border-primary" : "bg-card text-ink border-line"}`}
            >
              {o.sample}
              <span>{o.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** 안내 상자 */
export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error"; children: ReactNode }) {
  const style =
    tone === "error"
      ? "bg-warn-bg text-danger border-danger"
      : tone === "warn"
        ? "bg-warn-bg text-warn border-warn/40"
        : "bg-sky text-ink border-line";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-2xl border-2 p-4 ${style}`}>
      {children}
    </div>
  );
}

/** 이 글을 소리로 듣기 */
export function SpeakButton({ text, label = "소리로 듣기" }: { text: string; label?: string }) {
  const { say } = useSettings();
  return (
    <button type="button" className="btn-soft !min-h-0 py-2 !px-4" onClick={() => say(text, true)} aria-label={`${label}: ${text.slice(0, 30)}`}>
      <span aria-hidden>🔊</span> {label}
    </button>
  );
}

/** 큰 마이크 버튼 */
export function MicButton({ listening, onClick, disabled }: { listening: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? "말하기 끝내기" : "눌러서 말로 질문하기"}
      className={`relative mx-auto flex flex-col items-center justify-center rounded-full font-extrabold shadow-md transition
        w-40 h-40 text-[1.1rem] ${listening ? "bg-danger text-white" : "bg-primary text-on-primary"} disabled:opacity-50`}
    >
      {listening && <span aria-hidden className="absolute inset-0 rounded-full bg-danger/40 animate-ping" />}
      <span aria-hidden className="text-[3rem] leading-none relative">
        {listening ? "⏹" : "🎤"}
      </span>
      <span className="relative mt-1">{listening ? "듣고 있어요" : "눌러서 말하기"}</span>
    </button>
  );
}
