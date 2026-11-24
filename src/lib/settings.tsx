/**
 * 접근성 설정 (글씨·버튼 크기, 고대비, 음성, 쉬운 말)
 * - 이 기기 브라우저(localStorage)에 저장합니다. 6부에서 로그인하면 Supabase 프로필과 맞춥니다.
 * - 화면 전체에 적용: <html> 의 글씨 크기, data-btn, hc 클래스를 바꿉니다.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { speakText } from "./speech";

export type FontSize = "normal" | "large" | "xlarge";
export type ButtonSize = "normal" | "large";

export interface Settings {
  fontSize: FontSize;
  buttonSize: ButtonSize;
  highContrast: boolean;
  voiceEnabled: boolean; // 안내를 자동으로 소리 내어 읽기
  voiceRate: number; // 0.6 ~ 1.4
  easyKorean: boolean; // AI가 더 쉬운 말로 답하기
}

export const DEFAULT_SETTINGS: Settings = {
  fontSize: "large",
  buttonSize: "normal",
  highContrast: false,
  voiceEnabled: true,
  voiceRate: 0.9,
  easyKorean: false,
};

export const FONT_PX: Record<FontSize, number> = { normal: 17, large: 20, xlarge: 24 };
export const FONT_LABEL: Record<FontSize, string> = { normal: "보통", large: "크게", xlarge: "아주 크게" };

const KEY = "dc-settings-v1";

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const s = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as Settings;
    s.voiceRate = Math.min(1.4, Math.max(0.6, Number(s.voiceRate) || DEFAULT_SETTINGS.voiceRate));
    if (!(s.fontSize in FONT_PX)) s.fontSize = DEFAULT_SETTINGS.fontSize;
    return s;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
  /** 음성 안내가 켜져 있을 때만 읽기. force=true 면 항상 읽기(사용자가 직접 누른 '듣기' 버튼) */
  say: (text: string, force?: boolean) => void;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);

  useEffect(() => {
    const html = document.documentElement;
    html.style.fontSize = `${FONT_PX[settings.fontSize]}px`;
    html.dataset.btn = settings.buttonSize;
    html.classList.toggle("hc", settings.highContrast);
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* 저장 공간이 막힌 브라우저: 이번 접속 동안만 적용 */
    }
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), []);
  const say = useCallback(
    (text: string, force = false) => {
      if (force || settings.voiceEnabled) speakText(text, settings.voiceRate);
    },
    [settings.voiceEnabled, settings.voiceRate],
  );

  const value = useMemo(() => ({ settings, update, reset, say }), [settings, update, reset, say]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("SettingsProvider 안에서만 쓸 수 있어요");
  return ctx;
}
