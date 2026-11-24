/** 가상 키오스크 화면 — 실제 기계처럼 검은 테두리, 매장 색 머리줄, 큰 메뉴 칸, 이전·처음으로, 주문 금액 */
import type { KioskOption, KioskScreen as Screen, StoreTemplate } from "../../shared/stores";

export interface CartLine {
  label: string;
  price: number;
}

interface Props {
  store: StoreTemplate;
  screen: Screen;
  highlightId?: string | null; // 반짝일 버튼
  wrongId?: string | null; // 방금 잘못 누른 버튼
  cart: CartLine[];
  canGoBack: boolean;
  onPick: (opt: KioskOption) => void;
  onBack: () => void;
  onHome: () => void;
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export default function KioskScreen({ store, screen, highlightId, wrongId, cart, canGoBack, onPick, onBack, onHome }: Props) {
  const total = cart.reduce((s, c) => s + c.price, 0);
  const cols = screen.columns ?? (screen.options.length >= 3 ? 3 : 2);
  const isDone = screen.kind === "done";

  return (
    <div className="rounded-[2rem] bg-[#1d2330] p-3 sm:p-4 shadow-xl" role="group" aria-label={`${store.name} 가상 키오스크`}>
      <div className="rounded-[1.4rem] overflow-hidden bg-white text-[#1b2430]" style={{ fontSize: "0.95em" }}>
        {/* 머리줄 */}
        <div className="flex items-center gap-2 px-3 py-2 text-white" style={{ background: store.color }}>
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack || isDone}
            className="rounded-xl bg-white/20 px-2.5 py-2 font-bold text-[0.85em] whitespace-nowrap disabled:opacity-30"
            aria-label="키오스크 이전 화면으로"
          >
            ◀ 이전
          </button>
          <span className="flex-1 min-w-0 text-center font-extrabold truncate text-[0.95em]" aria-hidden>
            {store.icon} {store.name.replace(/\s*\(예시.*\)/, "").replace(/ (접수기|승차권 발매기)$/, "")}
          </span>
          <button type="button" onClick={onHome} className="rounded-xl bg-white/20 px-2.5 py-2 font-bold text-[0.85em] whitespace-nowrap" aria-label="키오스크 처음 화면으로">
            처음
          </button>
        </div>

        {/* 화면 제목 */}
        <div className="px-4 pt-4 pb-2 text-center" aria-live="polite">
          <h2 className="font-extrabold text-[1.3em] leading-snug">{screen.title}</h2>
          {screen.subtitle && <p className="text-[0.85em] text-[#5b6472] mt-0.5">{screen.subtitle}</p>}
        </div>

        {/* 버튼들 */}
        {isDone ? (
          <div className="px-4 pb-6 pt-2 text-center">
            <div className="text-[3.5em]" aria-hidden>
              🎉
            </div>
            <p className="font-bold text-[#1b7a4f]">완료!</p>
          </div>
        ) : (
          <div className="grid gap-2.5 p-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {screen.options.map((o) => {
              const hi = o.id === highlightId;
              const wrong = o.id === wrongId;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => onPick(o)}
                  className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl border-[3px] px-2 py-3 text-center transition
                    ${hi ? "border-[#ff9f1a] bg-[#fff4df] kiosk-pulse" : wrong ? "border-[#d32f2f] bg-[#fdecec] kiosk-shake" : "border-[#e3e8ef] bg-[#f4f7fb] hover:bg-[#eaf1fb]"}`}
                  style={{ minHeight: screen.kind === "payment" && screen.options.length === 1 ? "7em" : "6.2em" }}
                  aria-label={`${o.label}${o.en ? ` (${o.en})` : ""}${o.price ? `, ${won(o.price)}` : ""}${hi ? ". 이 버튼을 누르세요" : ""}`}
                >
                  {o.icon && (
                    <span aria-hidden className="text-[1.9em] leading-none">
                      {o.icon}
                    </span>
                  )}
                  <span className="font-extrabold leading-tight text-[1.05em]">{o.label}</span>
                  {o.en && (
                    <span className="text-[0.75em] text-[#5b6472] font-semibold" lang="en">
                      {o.en}
                    </span>
                  )}
                  {typeof o.price === "number" && o.price > 0 && <span className="text-[0.85em] font-bold text-[#c2410c]">{won(o.price)}</span>}
                  {hi && (
                    <span aria-hidden className="absolute -top-3 -right-2 rounded-full bg-[#ff9f1a] text-white text-[0.75em] font-extrabold px-2 py-0.5 shadow">
                      여기 👆
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 주문 금액 */}
        {cart.length > 0 && (
          <div className="border-t border-[#e3e8ef] bg-[#f8fafc] px-4 py-2 text-[0.85em]">
            <p className="truncate text-[#5b6472]">{cart.map((c) => c.label).join(" · ")}</p>
            {total > 0 && <p className="font-extrabold text-right">합계 {won(total)}</p>}
          </div>
        )}
      </div>
      <div className="mx-auto mt-3 h-2 w-24 rounded-full bg-[#3a4356]" aria-hidden />
    </div>
  );
}
