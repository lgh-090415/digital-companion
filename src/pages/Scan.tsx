/**
 * 앱 안에서 매장 QR 찍기
 * - QR은 이 기기 안에서만 읽어요 (사진을 어디에도 보내지 않음)
 * - 디지털 동행 매장 QR이 아니면 자동으로 열지 않고 경고합니다 (가짜 QR 사기 예방)
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { STORES } from "../../shared/stores";
import { Notice, PageHeader } from "../components/ui";
import { cameraSupported, openStream, stopStream } from "../lib/camera";
import { classifyQr, scanFrame, type ScanResult } from "../lib/qr";
import { useSettings } from "../lib/settings";

export default function Scan() {
  const navigate = useNavigate();
  const { say } = useSettings();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);

  const stop = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    stopStream(streamRef.current);
    streamRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => () => stop(), [stop]);
  useEffect(() => {
    const onHide = () => document.hidden && stop();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [stop]);

  async function start() {
    setError("");
    setResult(null);
    setStarting(true);
    try {
      const stream = await openStream("camera");
      streamRef.current = stream;
      setScanning(true);
      requestAnimationFrame(() => {
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        void v.play().catch(() => {});
      });
      say("QR 코드를 네모 칸 안에 비춰 주세요.");
      const startedAt = Date.now();
      timerRef.current = window.setInterval(async () => {
        const v = videoRef.current;
        if (!v || busyRef.current) return;
        if (Date.now() - startedAt > 90_000) {
          stop();
          setError("QR을 찾지 못해서 카메라를 껐어요. 밝은 곳에서 다시 해 보세요.");
          return;
        }
        busyRef.current = true;
        try {
          const text = await scanFrame(v);
          if (text) {
            stop();
            const r = classifyQr(text);
            setResult(r);
            if (r.kind === "store") {
              say(`${r.name.replace(/\s*\(예시.*\)/, "")} QR이에요.`);
              navigate(`/s/${r.slug}`);
            } else if (r.kind === "app") {
              navigate(r.path);
            } else {
              say("이 QR은 디지털 동행 매장 QR이 아니에요. 함부로 열지 마세요.");
            }
          }
        } finally {
          busyRef.current = false;
        }
      }, 350);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="매장 QR 찍기" icon="🔳" desc="키오스크 옆에 붙은 ‘디지털 동행’ QR을 비추면 그 매장에 맞춰 도와드려요." />

      {error && <Notice tone="error">{error}</Notice>}

      {result?.kind === "external" && (
        <div className="rounded-2xl border-2 border-danger bg-warn-bg p-5" role="alert">
          <p className="font-extrabold text-[1.2rem] text-danger">
            <span aria-hidden>⚠️</span> 디지털 동행 매장 QR이 아니에요
          </p>
          <p className="mt-2">
            {result.host ? (
              <>
                이 QR은 <b className="break-all">{result.host}</b> 주소로 연결돼요.
              </>
            ) : (
              <>
                QR 안에 이런 글자가 들어 있어요: <b className="break-all">{result.text.slice(0, 80)}</b>
              </>
            )}
          </p>
          <p className="mt-2">
            모르는 QR 주소는 <b>열지 마세요.</b> 돈을 보내라거나 개인정보·비밀번호를 넣으라고 하면 사기일 수 있어요. 궁금하면 가족이나 직원에게 먼저 물어보세요.
          </p>
          <button type="button" className="btn-primary w-full mt-4" onClick={start}>
            다시 찍기
          </button>
        </div>
      )}

      {!scanning && result?.kind !== "external" && (
        <div className="card p-5 text-center">
          {cameraSupported ? (
            <>
              <p className="mb-4">아래 버튼을 누르고, 카메라 허용 창이 뜨면 ‘허용’을 눌러 주세요.</p>
              <button type="button" className="btn-primary w-full !text-[1.2rem]" style={{ minHeight: "calc(var(--tap) * 1.3)" }} onClick={start} disabled={starting}>
                <span aria-hidden>📷</span> {starting ? "카메라 켜는 중…" : "카메라 켜고 QR 찍기"}
              </button>
              <p className="text-muted text-[0.85rem] mt-3">QR은 이 휴대전화 안에서만 읽어요. 사진을 어디에도 보내지 않아요.</p>
            </>
          ) : (
            <Notice tone="warn">이 브라우저에서는 카메라를 쓸 수 없어요. 휴대전화 기본 카메라 앱으로 QR을 비추고, 뜨는 주소를 눌러 주세요.</Notice>
          )}
        </div>
      )}

      {scanning && (
        <div className="space-y-3">
          <div className="relative rounded-3xl overflow-hidden bg-black aspect-[3/4] max-h-[60vh] mx-auto">
            <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover" aria-label="QR 찍는 카메라 화면" />
            <div aria-hidden className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="w-3/5 aspect-square rounded-3xl border-[5px] border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
            <span className="absolute top-3 left-3 rounded-full bg-danger text-white font-bold text-[0.85rem] px-3 py-1" aria-hidden>
              ● 카메라 켜짐
            </span>
          </div>
          <p className="text-center font-bold text-[1.1rem]" role="status">
            QR을 네모 칸 안에 맞춰 주세요…
          </p>
          <button type="button" className="btn-line w-full" onClick={stop}>
            카메라 끄기
          </button>
        </div>
      )}

      <section className="card p-4" aria-labelledby="pick-title">
        <h2 id="pick-title" className="font-bold text-[1.1rem]">
          QR이 없으면 매장을 직접 골라요
        </h2>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {STORES.map((s) => (
            <Link key={s.slug} to={`/s/${s.slug}`} className="btn-soft !justify-start !px-4">
              <span aria-hidden>{s.icon}</span> {s.categoryLabel}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
