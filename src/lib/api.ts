/** 서버(/api) 부르기 — 오류는 항상 어르신이 이해할 수 있는 한국어 문장으로 바꿔서 던집니다. */
import { useEffect, useState } from "react";

export async function postJSON<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (e) {
    if ((e as Error)?.name === "TimeoutError" || (e as Error)?.name === "AbortError")
      throw new Error("답이 너무 오래 걸려서 멈췄어요. 잠시 뒤 다시 눌러 주세요.");
    throw new Error("인터넷 연결을 확인해 주세요. 와이파이나 데이터가 켜져 있는지 봐 주세요.");
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    throw new Error("서버 답을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }
  if (!res.ok) throw new Error(data?.error || "문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.");
  return data as T;
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

export function askAI(purpose: "ask" | "translate" | "coach", messages: ChatMessage[], easyKorean: boolean) {
  return postJSON<{ answer: string }>("/api/chat", { purpose, messages, easyKorean }).then((r) => r.answer);
}

export type Health = {
  ok: boolean;
  ai: boolean;
  provider: "gemini" | "anthropic" | null;
  model: string | null;
  freeTierNotice: boolean;
};

export function useHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/api/health")
      .then((r) => r.json())
      .then((h) => alive && setHealth(h))
      .catch(() => alive && setError("서버에 연결하지 못했어요."));
    return () => {
      alive = false;
    };
  }, []);
  return { health, error };
}

export const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

export type Guide = {
  screen_summary: string;
  sensitive_screen: boolean;
  instruction: string;
  button_label: string;
  location_hint: string;
  english_terms: { en: string; ko: string; meaning: string }[];
  goal_reached: boolean;
  confidence: "high" | "medium" | "low";
  uncertainty_note: string;
  back_tip: string;
};

export type GuideMode = "start" | "next" | "rephrase" | "back" | "zoom" | "translate";

export function askGuide(body: {
  mode: GuideMode;
  goal: string;
  source: "camera" | "screen";
  image?: string;
  storeSlug?: string;
  easyKorean: boolean;
  history: { role: "user" | "assistant"; text: string }[];
  previous?: string;
}) {
  return postJSON<Guide>("/api/guide", body);
}
