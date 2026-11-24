/** 모든 화면의 틀: 위쪽 앱 이름·읽어주기·글씨 크기, 아래쪽 메뉴 4개 */
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { FONT_LABEL, useSettings, type FontSize } from "../lib/settings";
import { speakText, stopSpeaking, ttsSupported } from "../lib/speech";

const NEXT_FONT: Record<FontSize, FontSize> = { normal: "large", large: "xlarge", xlarge: "normal" };

/** 지금 화면의 글자를 모아 읽기 (data-noread 가 붙은 부분은 빼고) */
function readMainText() {
  const main = document.getElementById("main");
  if (!main) return "";
  const clone = main.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-noread],[aria-hidden='true'],script,style").forEach((el) => el.remove());
  return (clone.innerText || clone.textContent || "").replace(/\s+\n/g, "\n").trim().slice(0, 2500);
}

function Header() {
  const { settings, update } = useSettings();
  const [reading, setReading] = useState(false);
  const location = useLocation();

  // 다른 화면으로 가면 읽기를 멈춤
  useEffect(() => {
    stopSpeaking();
    setReading(false);
  }, [location.pathname]);

  const toggleRead = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    const text = readMainText();
    if (text && speakText(text, settings.voiceRate, () => setReading(false))) setReading(true);
  };

  return (
    <header className="sticky top-0 z-20 bg-bg/95 backdrop-blur border-b border-line" data-noread>
      <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2">
        <Link to="/" className="flex items-center gap-1.5 sm:gap-2 font-extrabold text-[1.2rem] max-[399px]:text-[1.08rem] sm:text-[1.35rem] text-primary mr-auto shrink-0 whitespace-nowrap" aria-label="디지털 동행 홈으로">
          <img src="/icon-192.png" alt="" aria-hidden width={32} height={32} className="w-[1.45em] h-[1.45em] sm:w-[1.6em] sm:h-[1.6em] rounded-[0.42em] shrink-0 max-[369px]:hidden" />
          디지털 동행
        </Link>
        <div className="flex gap-1.5 sm:gap-2 ml-auto">
        {ttsSupported && (
          <button
            type="button"
            onClick={toggleRead}
            className={`${reading ? "btn-primary" : "btn-soft"} !px-2 sm:!px-3 !gap-1 !min-h-0 py-2`}
            aria-label={reading ? "읽기 멈추기" : "이 화면 글자를 소리로 읽어 주기"}
            aria-pressed={reading}
          >
            <span aria-hidden>{reading ? "⏹" : "🔊"}</span>
            <span className="text-[0.95rem] whitespace-nowrap">{reading ? "멈춤" : "읽기"}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => update({ fontSize: NEXT_FONT[settings.fontSize] })}
          className="btn-soft !px-2 sm:!px-3 !gap-1 !min-h-0 py-2"
          aria-label={`글씨 크기 바꾸기. 지금은 ${FONT_LABEL[settings.fontSize]}`}
        >
          <span aria-hidden className="font-extrabold">가</span>
          <span className="text-[0.95rem] whitespace-nowrap">{FONT_LABEL[settings.fontSize]}</span>
        </button>
        </div>
      </div>
    </header>
  );
}

const NAV = [
  { to: "/", label: "홈", icon: "🏠", end: true },
  { to: "/learn", label: "학습", icon: "📚", end: false },
  { to: "/helper", label: "AI 도우미", icon: "📷", end: false },
  { to: "/me", label: "마이페이지", icon: "🙂", end: false },
];

function BottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-20 bg-card border-t border-line pb-[env(safe-area-inset-bottom)]" aria-label="아래 메뉴" data-noread>
      <ul className="max-w-5xl mx-auto grid grid-cols-4">
        {NAV.map((n) => (
          <li key={n.to}>
            <NavLink
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-2 font-bold text-[0.9rem] ${
                  isActive ? "text-primary" : "text-muted"
                }`
              }
              style={{ minHeight: "var(--tap)" }}
            >
              {({ isActive }) => (
                <>
                  <span aria-hidden className={`text-[1.5rem] leading-none ${isActive ? "" : "grayscale opacity-70"}`}>
                    {n.icon}
                  </span>
                  <span>{n.label}</span>
                  {isActive && <span className="sr-only">(지금 보는 화면)</span>}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Layout() {
  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 btn-primary z-30">
        본문으로 바로 가기
      </a>
      <Header />
      <main id="main" className="flex-1 w-full max-w-5xl mx-auto px-4 pt-4 pb-32">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
