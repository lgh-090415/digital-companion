/**
 * 매장 QR
 * - 만들기: 매장마다 "앱주소/s/매장이름" 주소를 QR로
 * - 읽기: 크롬(안드로이드)은 내장 BarcodeDetector, 없으면 jsQR(아이폰 등)
 * - 안전: 우리 앱 매장 QR이 아니면 자동으로 열지 않고 경고 (가짜 QR 사기 예방)
 */
import QRCode from "qrcode";
import jsQR from "jsqr";
import { getStore } from "../../shared/stores";

export function storeUrl(slug: string, origin = window.location.origin) {
  return `${origin}/s/${slug}`;
}

export function makeQr(text: string, width = 560) {
  return QRCode.toDataURL(text, { width, margin: 2, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } });
}

export type ScanResult =
  | { kind: "store"; slug: string; name: string }
  | { kind: "app"; path: string }
  | { kind: "external"; text: string; host: string | null };

/** 읽은 QR 글자를 판단 */
export function classifyQr(text: string, origin = window.location.origin): ScanResult {
  let url: URL | null = null;
  try {
    url = new URL(text.trim());
  } catch {
    return { kind: "external", text, host: null };
  }
  if (url.origin === origin) {
    const m = url.pathname.match(/^\/s\/([\w-]+)\/?$/);
    const store = m ? getStore(m[1]) : undefined;
    if (store) return { kind: "store", slug: store.slug, name: store.name };
    return { kind: "app", path: url.pathname + url.search };
  }
  return { kind: "external", text, host: url.host };
}

// ─────────── 읽기 ───────────
/* eslint-disable @typescript-eslint/no-explicit-any */
let detector: any = null;
let detectorChecked = false;

async function getDetector() {
  if (detectorChecked) return detector;
  detectorChecked = true;
  const BD = (window as any).BarcodeDetector;
  if (!BD) return null;
  try {
    const formats: string[] = (await BD.getSupportedFormats?.()) ?? [];
    if (formats.length && !formats.includes("qr_code")) return null;
    detector = new BD({ formats: ["qr_code"] });
  } catch {
    detector = null;
  }
  return detector;
}

const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;

/** 영상 한 장면에서 QR 찾기. 없으면 null */
export async function scanFrame(video: HTMLVideoElement): Promise<string | null> {
  if (!video.videoWidth) return null;
  const d = await getDetector();
  if (d) {
    try {
      const codes = await d.detect(video);
      if (codes?.[0]?.rawValue) return codes[0].rawValue as string;
      return null;
    } catch {
      /* 아래 jsQR로 */
    }
  }
  if (!canvas) return null;
  const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const found = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
  return found?.data ?? null;
}
