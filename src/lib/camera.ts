/**
 * 카메라·화면 공유 다루기
 * - 사용자가 버튼을 눌렀을 때만 켜고, 언제든 끌 수 있어야 합니다.
 * - 사진은 '보고 알려주세요'를 누를 때 한 장만 메모리에서 만들어 보내고, 어디에도 저장하지 않습니다.
 */
export type Source = "camera" | "screen";

export const cameraSupported = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
export const screenShareSupported =
  typeof navigator !== "undefined" && Boolean((navigator.mediaDevices as MediaDevices | undefined)?.getDisplayMedia);

export async function openStream(source: Source): Promise<MediaStream> {
  if (!window.isSecureContext) throw new Error("보안 주소(https)에서만 카메라를 쓸 수 있어요. 주소가 https 로 시작하는지 확인해 주세요.");
  try {
    if (source === "camera") {
      if (!cameraSupported) throw new Error("이 브라우저에서는 카메라를 쓸 수 없어요. 크롬(Chrome)에서 열어 주세요.");
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
    }
    if (!screenShareSupported)
      throw new Error("이 기기에서는 화면 공유를 쓸 수 없어요. 휴대전화·태블릿에서는 '카메라로 비추기'를 써 주세요.");
    return await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  } catch (e) {
    throw new Error(friendlyMediaError(e, source));
  }
}

export function friendlyMediaError(e: unknown, source: Source): string {
  const name = (e as DOMException)?.name ?? "";
  const what = source === "camera" ? "카메라" : "화면 공유";
  if (name === "NotAllowedError" || name === "SecurityError")
    return `${what} 사용을 허락하지 않으셨어요. 다시 하려면 주소창 옆 자물쇠 모양을 눌러 '${what === "카메라" ? "카메라" : "화면"}'을 '허용'으로 바꿔 주세요.`;
  if (name === "NotFoundError" || name === "OverconstrainedError") return "카메라를 찾을 수 없어요. 다른 앱이 카메라를 쓰고 있지 않은지 확인해 주세요.";
  if (name === "NotReadableError" || name === "AbortError") return "카메라를 켜지 못했어요. 다른 앱(영상통화 등)을 닫고 다시 시도해 주세요.";
  if (e instanceof Error && e.message && !name) return e.message;
  return `${what}를 켜지 못했어요. 잠시 뒤 다시 시도해 주세요.`;
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

/**
 * 지금 보이는 장면을 JPEG 한 장으로 (base64, 머리말 없이)
 * focus 가 있으면 그 부분을 잘라 크게 (0~1 비율 좌표)
 */
export function captureFrame(video: HTMLVideoElement, focus?: { x: number; y: number }): { base64: string; preview: string } | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  let sx = 0,
    sy = 0,
    sw = vw,
    sh = vh;
  if (focus) {
    sw = Math.round(vw * 0.45);
    sh = Math.round(vh * 0.45);
    sx = Math.min(Math.max(focus.x * vw - sw / 2, 0), vw - sw);
    sy = Math.min(Math.max(focus.y * vh - sh / 2, 0), vh - sh);
  }
  const maxSide = 1280;
  const scale = Math.min(focus ? 2 : 1, maxSide / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  canvas.width = canvas.height = 0; // 메모리 바로 비우기
  return { base64: dataUrl.split(",")[1] ?? "", preview: dataUrl };
}

/** 영상 위를 누른 위치 → 실제 영상 안의 비율 좌표 (object-contain 여백 보정) */
export function tapToVideoPoint(video: HTMLVideoElement, clientX: number, clientY: number) {
  const rect = video.getBoundingClientRect();
  const vw = video.videoWidth || rect.width;
  const vh = video.videoHeight || rect.height;
  const scale = Math.min(rect.width / vw, rect.height / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const ox = rect.left + (rect.width - dw) / 2;
  const oy = rect.top + (rect.height - dh) / 2;
  const x = (clientX - ox) / dw;
  const y = (clientY - oy) / dh;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return { x, y };
}
