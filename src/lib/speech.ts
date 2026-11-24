/**
 * 음성 기능 — 브라우저에 들어 있는 기능만 써서 추가 비용이 없습니다.
 * - 읽어주기(TTS): speechSynthesis (기기에 설치된 한국어 목소리 사용)
 * - 말로 입력(STT): SpeechRecognition (크롬 계열. 음성은 브라우저 회사 서버에서 글자로 바뀝니다)
 */
import { useCallback, useEffect, useRef, useState } from "react";

// ─────────────── 읽어주기 (TTS) ───────────────
export const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

let koVoice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  const voices = window.speechSynthesis.getVoices();
  koVoice = voices.find((v) => v.lang === "ko-KR") ?? voices.find((v) => v.lang.toLowerCase().startsWith("ko")) ?? null;
}
if (ttsSupported) {
  pickVoice();
  window.speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
}

/** 그림 문자·기호를 빼서 읽기 좋게 */
export function cleanForSpeech(text: string) {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/[#*_`>|•→←]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function speakText(text: string, rate = 1, onEnd?: () => void) {
  if (!ttsSupported) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const clean = cleanForSpeech(text);
  if (!clean) return false;
  // 긴 글은 문장 단위로 나눠 읽기 (일부 기기에서 긴 글이 중간에 끊기는 문제 방지)
  const parts = clean.match(/[^.!?。\n]+[.!?。]?/g) ?? [clean];
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part.trim());
    u.lang = "ko-KR";
    u.rate = rate;
    if (koVoice) u.voice = koVoice;
    if (i === parts.length - 1 && onEnd) u.onend = onEnd;
    synth.speak(u);
  });
  return true;
}

export function stopSpeaking() {
  if (ttsSupported) window.speechSynthesis.cancel();
}

export function hasKoreanVoice() {
  if (!ttsSupported) return false;
  pickVoice();
  return Boolean(koVoice);
}

// ─────────────── 말로 입력 (STT) ───────────────
/* eslint-disable @typescript-eslint/no-explicit-any */
type Recognition = any;
function getRecognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
export const sttSupported = Boolean(getRecognitionClass());

const STT_ERRORS: Record<string, string> = {
  "not-allowed": "마이크 사용이 허용되지 않았어요. 주소창 옆 자물쇠 모양을 눌러 마이크를 '허용'으로 바꿔 주세요.",
  "service-not-allowed": "이 브라우저에서는 음성 입력을 쓸 수 없어요. 크롬(Chrome)에서 열어 주세요.",
  "no-speech": "말소리가 들리지 않았어요. 버튼을 누르고 조금 더 크게 말씀해 주세요.",
  "audio-capture": "마이크를 찾을 수 없어요. 마이크가 연결돼 있는지 확인해 주세요.",
  network: "인터넷 연결이 불안정해서 말을 글자로 바꾸지 못했어요. 다시 시도해 주세요.",
  aborted: "",
};

export function useSpeechRecognition() {
  const recRef = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => recRef.current?.abort?.(), []);

  const start = useCallback((onFinal: (text: string) => void) => {
    const Rec = getRecognitionClass();
    if (!Rec) {
      setError("이 브라우저는 음성 입력을 지원하지 않아요. 아래 글자 칸에 입력해 주세요.");
      return;
    }
    stopSpeaking(); // 안내 음성이 마이크에 들어가지 않게
    recRef.current?.abort?.();
    const rec: Recognition = new Rec();
    rec.lang = "ko-KR";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = "";
    rec.onresult = (e: any) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else live += r[0].transcript;
      }
      setInterim(finalText + live);
    };
    rec.onerror = (e: any) => {
      const msg = STT_ERRORS[e.error] ?? "음성 입력 중 문제가 생겼어요. 다시 눌러 주세요.";
      if (msg) setError(msg);
    };
    rec.onend = () => {
      setListening(false);
      setInterim("");
      const text = finalText.trim();
      if (text) onFinal(text);
    };
    setError("");
    setInterim("");
    setListening(true);
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      setError("음성 입력을 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    }
  }, []);

  const stop = useCallback(() => recRef.current?.stop?.(), []);

  return { supported: sttSupported, listening, interim, error, setError, start, stop };
}
