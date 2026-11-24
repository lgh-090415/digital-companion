/**
 * 디지털 동행 서버
 * - /api/* : AI 프록시 (API 키를 화면 코드에 노출하지 않기 위해 서버를 거칩니다)
 * - 그 외   : 빌드된 화면(dist) 제공
 */
import express, { type Request, type Response, type NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
// .env 파일이 있으면 읽습니다 (Codespaces·내 컴퓨터용). Replit/Render처럼 환경변수로 넣으면 그쪽이 우선.
try {
  process.loadEnvFile(".env");
} catch {
  /* .env 없음 → 환경변수만 사용 */
}

import { chat, guide, providerInfo, UserError, type ChatInput, type GuideInput } from "./ai.ts";

const app = express();
const isProd = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT || (isProd ? 3000 : 3001));

app.disable("x-powered-by");
app.use(express.json({ limit: "4mb" }));

// 간단한 사용량 제한 (한 사람이 1분에 30번까지)
const hits = new Map<string, { n: number; t: number }>();
function rateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip ?? "x";
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now - h.t > 60_000) hits.set(key, { n: 1, t: now });
  else if (++h.n > 30) return res.status(429).json({ error: "너무 자주 누르셨어요. 1분쯤 쉬었다가 다시 해 주세요." });
  next();
}

const MODES = ["start", "next", "rephrase", "back", "zoom", "translate"] as const;
const MAX_IMAGE_CHARS = 3_000_000; // 약 2.2MB

app.get("/api/health", (_req, res) => {
  const info = providerInfo();
  res.json({ ok: true, ai: Boolean(info.provider), ...info });
});

// ① 카메라/화면 사진을 보고 다음 행동 안내
app.post("/api/guide", rateLimit, async (req, res) => {
  try {
    const b = req.body ?? {};
    if (!MODES.includes(b.mode)) throw new UserError("요청 형식이 올바르지 않아요.");
    if (b.image != null && (typeof b.image !== "string" || b.image.length > MAX_IMAGE_CHARS))
      throw new UserError("사진이 너무 커요. 다시 찍어 주세요.");
    if (b.mode !== "rephrase" && !b.image) throw new UserError("사진이 없어요. 카메라를 켜고 다시 눌러 주세요.");
    const input: GuideInput = {
      image: b.image || undefined,
      mode: b.mode,
      goal: String(b.goal ?? "").slice(0, 300),
      source: b.source === "screen" ? "screen" : "camera",
      storeSlug: typeof b.storeSlug === "string" ? b.storeSlug : undefined,
      easyKorean: Boolean(b.easyKorean),
      history: Array.isArray(b.history)
        ? b.history
            .filter((h: any) => (h?.role === "user" || h?.role === "assistant") && typeof h?.text === "string")
            .map((h: any) => ({ role: h.role, text: h.text.slice(0, 500) }))
        : [],
      previous: typeof b.previous === "string" ? b.previous.slice(0, 800) : undefined,
    };
    const result = await guide(input);
    // 사진(input.image)은 여기서 함수가 끝나면 사라집니다. 저장·로그 없음.
    res.json(result);
  } catch (e) {
    const err = e instanceof UserError ? e : new UserError("문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.", 500);
    res.status(err.status).json({ error: err.message });
  }
});

// 음성 질문 · 번역 · 연습 조언
app.post("/api/chat", rateLimit, async (req, res) => {
  try {
    const b = req.body ?? {};
    const purpose: ChatInput["purpose"] = ["ask", "translate", "coach"].includes(b.purpose) ? b.purpose : "ask";
    if (!Array.isArray(b.messages)) throw new UserError("요청 형식이 올바르지 않아요.");
    const messages = b.messages
      .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string")
      .map((m: any) => ({ role: m.role, content: m.content }));
    const answer = await chat({ messages, purpose, easyKorean: Boolean(b.easyKorean) });
    res.json({ answer });
  } catch (e) {
    const err = e instanceof UserError ? e : new UserError("문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.", 500);
    res.status(err.status).json({ error: err.message });
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "없는 주소예요." }));

// 빌드된 화면 제공 (npm run build 후)
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "../dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: isProd ? "1h" : 0 }));
  app.use((_req, res) => res.sendFile(path.join(dist, "index.html")));
} else {
  app.use((_req, res) =>
    res.status(200).send("화면이 아직 빌드되지 않았어요. 개발 중이면 npm run dev 주소(5173)로 접속하거나 npm run build 를 실행하세요."),
  );
}

app.listen(PORT, "0.0.0.0", () => {
  const info = providerInfo();
  console.log(`[디지털 동행] 서버 실행: http://localhost:${PORT}  (AI ${info.provider ? `연결됨: ${info.provider} / ${info.model}` : "키 없음"})`);
});
