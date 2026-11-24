/**
 * AI 호출은 모두 이 파일에서만 합니다. (API 키는 서버 환경변수에만 있음)
 * - 사진은 메모리에서 AI로 바로 보내고 끝. 우리 서버의 파일·DB·로그에는 남기지 않습니다.
 *
 * AI 회사 고르기 (Secrets에 넣은 키로 자동 결정)
 *   GEMINI_API_KEY    → Google Gemini  (무료 등급 사용 가능, 기본값)
 *   ANTHROPIC_API_KEY → Anthropic Claude (유료, 나중에 실제 서비스로 갈 때)
 *   둘 다 있으면 AI_PROVIDER=gemini | anthropic 로 고릅니다.
 */
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { getStore } from "../shared/stores.ts";

type Provider = "gemini" | "anthropic";

const env = (k: string) => process.env[k]?.trim() || "";

export function activeProvider(): Provider | null {
  const want = env("AI_PROVIDER");
  if (want === "anthropic" && env("ANTHROPIC_API_KEY")) return "anthropic";
  if (want === "gemini" && env("GEMINI_API_KEY")) return "gemini";
  if (env("GEMINI_API_KEY")) return "gemini";
  if (env("ANTHROPIC_API_KEY")) return "anthropic";
  return null;
}

// 무료 등급 모델 이름은 자주 바뀝니다. 오류가 나면 Google AI Studio에서 지금 이름을 확인해 GEMINI_MODEL 에 넣으세요.
// 앞 모델이 혼잡(503)·사용량 초과(429)·없음(404)이면 다음 모델로 차례로 넘어갑니다.
const GEMINI_MODELS = () => {
  const list = [env("GEMINI_MODEL"), "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"].filter(Boolean);
  return [...new Set(list)];
};
const CLAUDE_MODEL = () => env("ANTHROPIC_MODEL") || "claude-sonnet-5-5";

export function providerInfo() {
  const p = activeProvider();
  return {
    provider: p,
    model: p === "gemini" ? GEMINI_MODELS()[0] : p === "anthropic" ? CLAUDE_MODEL() : null,
    // Gemini 무료 등급은 보낸 내용이 Google 제품 개선에 쓰일 수 있습니다 (Google 요금 안내 기준).
    freeTierNotice: p === "gemini",
  };
}

export class UserError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** AI 서비스 오류를 어르신이 이해할 수 있는 말로 바꿉니다. */
export function toUserError(e: unknown): UserError {
  if (e instanceof UserError) return e;
  const status = (e as { status?: number })?.status;
  const msg = String((e as Error)?.message ?? "");
  // 원인 확인용 기록 (오류 종류만 남기고 사진·질문 내용은 남기지 않음) → Replit Console에서 확인
  console.error("[AI 오류]", status ?? "-", msg.slice(0, 200));
  if (status === 401 || status === 403 || /API key not valid|API_KEY_INVALID|invalid x-api-key/i.test(msg))
    return new UserError("AI 키가 올바르지 않아요. 관리자에게 키 설정을 확인해 달라고 해 주세요.", 503);
  if (status === 429) return new UserError("오늘 무료 사용량이 많아요. 1분쯤 뒤에 다시 눌러 주세요.", 429);
  if (status === 404) return new UserError("AI 모델 이름이 바뀌었어요. 관리자에게 모델 설정 확인을 요청해 주세요.", 503);
  if (status === 400) return new UserError("사진을 읽지 못했어요. 조금 더 가까이, 흔들리지 않게 다시 찍어 주세요.", 400);
  if (status && status >= 500) return new UserError("AI 서비스가 잠시 불안정해요. 잠시 뒤 다시 시도해 주세요.", 502);
  if (isTimeout(e)) return new UserError("AI 답이 너무 늦어지고 있어요. 잠시 뒤 다시 눌러 주세요.", 504);
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(msg))
    return new UserError("AI 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.", 502);
  return new UserError("알 수 없는 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.", 500);
}

function requireProvider(): Provider {
  const p = activeProvider();
  if (!p) throw new UserError("AI 키가 아직 설정되지 않았어요. 관리자에게 GEMINI_API_KEY 설정을 요청해 주세요.", 503);
  return p;
}

let gemini: GoogleGenAI | null = null;
let claude: Anthropic | null = null;
const geminiClient = () => (gemini ??= new GoogleGenAI({ apiKey: env("GEMINI_API_KEY") }));
const claudeClient = () => (claude ??= new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") }));

/** Gemini: 혼잡·한도 초과·모델 없음·시간 초과면 다음 모델로 넘어가며 시도 (모델당 18초, 전체 40초 안에서) */
const PER_MODEL_MS = 18_000;
const TOTAL_MS = 40_000;
export async function withGeminiFallback<T>(fn: (model: string, signal: AbortSignal) => Promise<T>): Promise<T> {
  const models = GEMINI_MODELS();
  const started = Date.now();
  let lastError: unknown;
  for (const model of models) {
    const left = TOTAL_MS - (Date.now() - started);
    if (left < 3_000) break;
    const signal = AbortSignal.timeout(Math.min(PER_MODEL_MS, left));
    try {
      return await fn(model, signal);
    } catch (e) {
      lastError = e;
      const s = (e as { status?: number })?.status;
      const timedOut = signal.aborted || isTimeout(e);
      const retryable = timedOut || s === 429 || s === 404 || s === 500 || s === 503;
      if (!retryable) throw e;
      console.warn(`[AI] ${model} 사용 불가(${timedOut ? "시간 초과" : s}) → 다음 모델 시도`);
      if (timedOut) lastError = new UserError("AI 답이 너무 늦어지고 있어요. 잠시 뒤 다시 눌러 주세요.", 504);
    }
  }
  throw lastError ?? new UserError("AI 답이 너무 늦어지고 있어요. 잠시 뒤 다시 눌러 주세요.", 504);
}

function isTimeout(e: unknown) {
  const name = (e as Error)?.name ?? "";
  return name === "AbortError" || name === "TimeoutError" || /aborted|timeout/i.test(String((e as Error)?.message ?? ""));
}

// ─────────────────────────── 공통 호출 2가지 ───────────────────────────

/** 정해진 모양(JSON)으로 답 받기. 사진 1장을 함께 보낼 수 있음 */
async function askStructured(system: string, userText: string, image: string | undefined, schema: Record<string, unknown>) {
  const p = requireProvider();
  if (p === "gemini") {
    const parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [];
    if (image) parts.push({ inlineData: { mimeType: "image/jpeg", data: image } });
    parts.push({ text: userText });
    const res = await withGeminiFallback((model, signal) =>
      geminiClient().models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          abortSignal: signal,
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          maxOutputTokens: 1200,
          temperature: 0.3,
        },
      }),
    );
    return parseJson(res.text);
  }
  const content: Anthropic.ContentBlockParam[] = [];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } });
  content.push({ type: "text", text: userText });
  const res = await claudeClient().messages.create(
    {
    model: CLAUDE_MODEL(),
    max_tokens: 1200,
    system,
    tools: [{ name: "answer", description: "정해진 형식으로 답한다.", input_schema: schema as Anthropic.Tool.InputSchema }],
    tool_choice: { type: "tool", name: "answer" },
    messages: [{ role: "user", content }],
    },
    { timeout: TOTAL_MS },
  );
  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") throw new UserError("AI가 답을 만들지 못했어요. 다시 한번 눌러 주세요.", 502);
  return block.input as Record<string, unknown>;
}

/** 보통 대화로 답 받기 */
async function askText(system: string, messages: { role: "user" | "assistant"; content: string }[]) {
  const p = requireProvider();
  if (p === "gemini") {
    const res = await withGeminiFallback((model, signal) =>
      geminiClient().models.generateContent({
        model,
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        config: { abortSignal: signal, systemInstruction: system, maxOutputTokens: 800, temperature: 0.5 },
      }),
    );
    return (res.text ?? "").trim();
  }
  const res = await claudeClient().messages.create({ model: CLAUDE_MODEL(), max_tokens: 800, system, messages }, { timeout: TOTAL_MS });
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

function parseJson(text: string | undefined): Record<string, unknown> {
  if (!text) throw new UserError("AI가 답을 만들지 못했어요. 다시 한번 눌러 주세요.", 502);
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        /* 아래로 */
      }
    }
    throw new UserError("AI 답을 읽지 못했어요. 다시 한번 눌러 주세요.", 502);
  }
}

// ─────────────────────────── 공통 말하기·안전 규칙 ───────────────────────────
const BASE_RULES = `
너는 '디지털 동행'의 AI 도우미야. 디지털 기기가 낯선 어르신을 돕는다.
말하기 규칙:
- 존댓말, 짧은 문장, 한 번에 한 가지 행동만 알려 준다.
- 어려운 말·영어·외래어는 쉬운 우리말로 바꾸고, 필요하면 괄호로 원래 말을 적는다.
- 확실하지 않으면 추측을 사실처럼 말하지 말고 "확실하지 않아요"라고 말한다.
안전 규칙:
- 비밀번호, 인증번호, 주민등록번호, 카드번호, 계좌번호 등은 절대 받아 적거나 되풀이하지 않는다.
- 결제·송금·로그인 같은 민감한 행동은 어르신이 직접 확인하고 누르도록 안내한다. 대신 눌러 준다고 말하지 않는다.
- 너는 화면을 보고 설명만 할 수 있다. 기기를 직접 조작할 수 없다.`;

// ─────────────────────────── ① 화면/카메라 안내 ───────────────────────────
export interface GuideInput {
  image?: string; // base64 JPEG (머리말 없이)
  mode: "start" | "next" | "rephrase" | "back" | "zoom" | "translate";
  goal: string;
  source: "camera" | "screen";
  storeSlug?: string;
  easyKorean?: boolean;
  history?: { role: "user" | "assistant"; text: string }[];
  previous?: string; // 직전 안내 (다른 말로 설명할 때)
}

export interface Guide {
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
}

const GUIDE_SCHEMA = {
  type: "object",
  properties: {
    screen_summary: { type: "string", description: "지금 화면이 무엇인지 한 문장 (예: '음료 크기를 고르는 화면이에요.')" },
    sensitive_screen: { type: "boolean", description: "비밀번호·인증번호·카드번호·주민번호 입력 또는 결제 승인 화면이면 true" },
    instruction: { type: "string", description: "지금 해야 할 행동 1가지, 1~2문장, 쉬운 존댓말" },
    button_label: { type: "string", description: "눌러야 할 버튼에 적힌 글자 그대로. 없으면 빈 문자열" },
    location_hint: { type: "string", description: "그 버튼의 위치 (예: '화면 오른쪽 아래, 빨간 버튼'). 모르면 빈 문자열" },
    english_terms: {
      type: "array",
      description: "화면에 보이는 영어 버튼/메뉴 중 중요한 것 최대 5개",
      items: {
        type: "object",
        properties: {
          en: { type: "string" },
          ko: { type: "string", description: "우리말 뜻" },
          meaning: { type: "string", description: "누르면 어떻게 되는지 쉬운 설명" },
        },
        required: ["en", "ko", "meaning"],
      },
    },
    goal_reached: { type: "boolean", description: "어르신의 목표가 이미 끝났으면 true" },
    confidence: { type: "string", enum: ["high", "medium", "low"], description: "사진이 흐리거나 일부만 보이면 low" },
    uncertainty_note: { type: "string", description: "확실하지 않은 이유와 어떻게 다시 찍으면 좋은지. 확실하면 빈 문자열" },
    back_tip: { type: "string", description: "이 화면에서 이전으로 돌아가거나 취소하는 방법. 모르면 빈 문자열" },
  },
  required: [
    "screen_summary",
    "sensitive_screen",
    "instruction",
    "button_label",
    "location_hint",
    "english_terms",
    "goal_reached",
    "confidence",
    "uncertainty_note",
    "back_tip",
  ],
};

const MODE_TEXT: Record<GuideInput["mode"], string> = {
  start: "처음 화면이에요. 목표를 이루려면 지금 무엇을 눌러야 하는지 알려 주세요.",
  next: "어르신이 방금 안내대로 했다고 해요. 바뀐 화면을 보고 다음 행동을 알려 주세요.",
  rephrase: "어르신이 방금 설명을 이해하지 못했어요. 같은 내용을 완전히 다른 쉬운 말과 비유로 다시 설명해 주세요.",
  back: "어르신이 잘못 누른 것 같다고 해요. 이전 화면으로 돌아가거나 취소하는 방법을 instruction 에 알려 주세요.",
  zoom: "어르신이 화면의 이 부분을 크게 보여 줬어요. 이 부분에 무엇이 쓰여 있고 무슨 뜻인지 설명해 주세요.",
  translate: "화면에 있는 영어(외국어) 버튼과 글자를 우리말로 풀어 주세요. english_terms 를 꼭 채우고, instruction 에는 목표와 관련된 버튼을 알려 주세요.",
};

export async function guide(input: GuideInput): Promise<Guide> {
  const store = getStore(input.storeSlug);
  const sourceText =
    input.source === "camera"
      ? "사진은 어르신이 휴대전화 카메라로 '키오스크(무인 주문기)' 또는 기기 화면을 찍은 것이다. 비스듬하거나 반사가 있을 수 있다."
      : "사진은 어르신이 직접 공유한 컴퓨터/태블릿 화면이다.";
  const storeText = store
    ? `\n어르신은 지금 '${store.name}'(${store.categoryLabel})에 있다. 이 매장 키오스크 특징:\n- ${store.kioskTips.join("\n- ")}\n(특징은 참고용이며, 사진 내용과 다르면 사진을 우선한다.)`
    : "";
  const easy = input.easyKorean ? "\n- 특히 쉬운 말로: 초등학생도 알아들을 만큼 쉬운 단어만 쓴다." : "";

  const system = `${BASE_RULES}${easy}
상황: ${sourceText}${storeText}
어르신의 목표가 있으면 그 목표를 이루기 위해 지금 눌러야 할 버튼 '하나만' 안내한다. 다른 선택지를 나열하지 않는다.
목표가 없거나 화면이 목표와 상관없으면, 이 화면이 무엇이고 무엇을 할 수 있는지 짧게 알려 준다.
사진에 키오스크·화면이 잘 안 보이면 confidence=low 로 하고, 어떻게 다시 찍으면 되는지(더 가까이, 정면에서, 빛 반사 피하기) 알려 준다.
위치는 '화면 왼쪽 위/가운데/오른쪽 아래'처럼, 색과 그림도 함께 말해 준다.
비밀번호·카드번호 입력 화면이면 sensitive_screen=true 로 하고, 숫자 내용은 읽지 말고 "직접 확인하고 입력하세요"라고만 안내한다.
답은 반드시 정해진 JSON 형식으로만 한다.`;

  const history = (input.history ?? []).slice(-6);
  const userText = [
    `어르신의 목표: ${input.goal || "(목표를 말하지 않음 — 화면이 무엇인지와 할 수 있는 일을 알려 주세요)"}`,
    history.length
      ? "지금까지의 대화:\n" + history.map((h) => `${h.role === "user" ? "어르신" : "도우미"}: ${h.text}`).join("\n")
      : "",
    input.previous ? `직전 안내: ${input.previous}` : "",
    `요청: ${MODE_TEXT[input.mode]}`,
    input.image ? "" : "(이번에는 사진 없이 직전 안내를 바탕으로 답하세요.)",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    return normalizeGuide((await askStructured(system, userText, input.image, GUIDE_SCHEMA)) as Partial<Guide>);
  } catch (e) {
    throw toUserError(e);
  }
}

export function normalizeGuide(g: Partial<Guide>): Guide {
  const conf = g.confidence === "high" || g.confidence === "medium" || g.confidence === "low" ? g.confidence : "low";
  return {
    screen_summary: String(g.screen_summary ?? ""),
    sensitive_screen: Boolean(g.sensitive_screen),
    instruction: String(g.instruction || "화면을 다시 한번 비춰 주세요."),
    button_label: String(g.button_label ?? ""),
    location_hint: String(g.location_hint ?? ""),
    english_terms: Array.isArray(g.english_terms)
      ? g.english_terms
          .filter((t) => t && typeof t === "object")
          .slice(0, 5)
          .map((t) => ({ en: String(t.en ?? ""), ko: String(t.ko ?? ""), meaning: String(t.meaning ?? "") }))
      : [],
    goal_reached: Boolean(g.goal_reached),
    confidence: conf,
    uncertainty_note: String(g.uncertainty_note ?? ""),
    back_tip: String(g.back_tip ?? ""),
  };
}

// ─────────────────────────── 대화 (음성 질문 · 번역 · 연습 조언) ───────────────────────────
export interface ChatInput {
  messages: { role: "user" | "assistant"; content: string }[];
  purpose: "ask" | "translate" | "coach";
  easyKorean?: boolean;
}

const PURPOSE_TEXT: Record<ChatInput["purpose"], string> = {
  ask: "어르신의 디지털 기기 사용 질문에 답한다. 단계가 여러 개면 첫 단계만 먼저 알려 주고 '다음은요?'라고 물으면 이어서 알려 준다. 4문장 이내.",
  translate:
    "어르신이 보낸 영어(또는 외국어) 문장이나 버튼 이름을 우리말로 옮긴다. 형식: 첫 줄 '뜻: (번역)', 둘째 줄 '쉽게 말하면: (실제로 무슨 기능인지, 누르면 어떻게 되는지)'. 여러 개면 줄마다 하나씩.",
  coach:
    "어르신의 키오스크 연습 결과를 보고 따뜻하게 칭찬하고, 어려워한 부분 한 가지를 쉬운 요령으로 알려 주고, 다음 연습 하나를 권한다. 3~4문장.",
};

export async function chat(input: ChatInput): Promise<string> {
  const msgs = input.messages
    .filter((m) => m.content?.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") throw new UserError("질문 내용이 비어 있어요. 다시 말씀해 주세요.");
  const easy = input.easyKorean ? "\n- 특히 쉬운 말로: 초등학생도 알아들을 만큼 쉬운 단어만 쓴다." : "";
  const system = `${BASE_RULES}${easy}\n역할: ${PURPOSE_TEXT[input.purpose]}\n마크다운 기호(#, *, -)는 쓰지 말고 말하듯이 쓴다. 답은 소리로도 읽힌다.`;
  try {
    const text = await askText(system, msgs);
    if (!text) throw new UserError("AI가 답을 만들지 못했어요. 다시 한번 물어봐 주세요.", 502);
    return text;
  } catch (e) {
    throw toUserError(e);
  }
}
