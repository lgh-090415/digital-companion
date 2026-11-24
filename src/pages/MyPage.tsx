/** 마이페이지: 접근성 설정 + 앱 상태 (로그인은 6부) */
import { Link } from "react-router-dom";
import { Notice, PageHeader, Segmented, SpeakButton, Toggle } from "../components/ui";
import { supabaseConfigured, useHealth } from "../lib/api";
import { FONT_LABEL, useSettings, type ButtonSize, type FontSize } from "../lib/settings";
import { hasKoreanVoice, sttSupported, ttsSupported } from "../lib/speech";

function StatusRow({ ok, label, help }: { ok: boolean | null; label: string; help: string }) {
  return (
    <li className="flex gap-3 items-start py-2">
      <span className="text-[1.3rem]" aria-hidden>
        {ok === null ? "⏳" : ok ? "✅" : "⚠️"}
      </span>
      <span>
        <span className="font-bold block">
          {label}
          <span className="sr-only">{ok === null ? " 확인 중" : ok ? " 정상" : " 확인 필요"}</span>
        </span>
        {ok === false && <span className="text-muted text-[0.9rem]">{help}</span>}
      </span>
    </li>
  );
}

export default function MyPage() {
  const { settings, update, reset } = useSettings();
  const { health, error } = useHealth();
  const rateLabel = settings.voiceRate <= 0.75 ? "아주 천천히" : settings.voiceRate <= 0.95 ? "천천히" : settings.voiceRate <= 1.15 ? "보통" : "빠르게";

  return (
    <div className="space-y-6">
      <PageHeader title="마이페이지" icon="🙂" desc="글씨, 버튼, 소리를 편하게 맞춰 보세요. 바꾸면 바로 적용돼요." />

      <Notice>
        <p className="font-bold">로그인은 다음 단계(6부)에서 생겨요.</p>
        <p className="text-[0.92rem] mt-1">지금 설정은 이 기기에만 저장돼요. 다른 기기에서는 다시 맞춰 주세요.</p>
      </Notice>

      <section className="space-y-3" aria-labelledby="sec-view">
        <h2 id="sec-view" className="font-extrabold text-[1.25rem]">
          <span aria-hidden>👀</span> 글씨와 화면
        </h2>
        <Segmented<FontSize>
          label="글씨 크기"
          value={settings.fontSize}
          onChange={(v) => update({ fontSize: v })}
          options={(["normal", "large", "xlarge"] as FontSize[]).map((v) => ({
            value: v,
            label: FONT_LABEL[v],
            sample: (
              <span aria-hidden className="font-extrabold leading-none" style={{ fontSize: v === "normal" ? 20 : v === "large" ? 26 : 32 }}>
                가
              </span>
            ),
          }))}
        />
        <Segmented<ButtonSize>
          label="버튼 크기"
          value={settings.buttonSize}
          onChange={(v) => update({ buttonSize: v })}
          options={[
            { value: "normal", label: "보통" },
            { value: "large", label: "크게 (누르기 쉽게)" },
          ]}
        />
        <Toggle
          label="고대비 모드"
          desc="검은 바탕에 노란·흰 글씨로 바꿔 또렷하게 보여요"
          checked={settings.highContrast}
          onChange={(v) => update({ highContrast: v })}
        />
      </section>

      <section className="space-y-3" aria-labelledby="sec-voice">
        <h2 id="sec-voice" className="font-extrabold text-[1.25rem]">
          <span aria-hidden>🔈</span> 소리
        </h2>
        {!ttsSupported && <Notice tone="warn">이 브라우저는 소리로 읽어 주는 기능을 지원하지 않아요. 크롬(Chrome)에서 열어 주세요.</Notice>}
        {ttsSupported && !hasKoreanVoice() && (
          <Notice tone="warn">이 기기에 한국어 목소리가 없을 수 있어요. 소리가 이상하면 기기 설정에서 ‘음성 출력(TTS)’ 한국어를 설치해 주세요.</Notice>
        )}
        <Toggle
          label="음성 안내"
          desc="AI 답과 안내를 자동으로 소리 내어 읽어 드려요"
          checked={settings.voiceEnabled}
          onChange={(v) => update({ voiceEnabled: v })}
        />
        <div className="card p-4">
          <label htmlFor="rate" className="font-bold text-[1.1rem] flex justify-between gap-2">
            <span>말하는 속도</span>
            <span className="text-primary">{rateLabel}</span>
          </label>
          <input
            id="rate"
            type="range"
            min={0.6}
            max={1.4}
            step={0.1}
            value={settings.voiceRate}
            onChange={(e) => update({ voiceRate: Number(e.target.value) })}
            className="w-full mt-4 h-10 accent-[rgb(var(--primary))]"
            aria-valuetext={rateLabel}
          />
          <div className="flex justify-between text-muted text-[0.85rem]" aria-hidden>
            <span>천천히</span>
            <span>빠르게</span>
          </div>
          <div className="mt-3">
            <SpeakButton text="안녕하세요. 이 정도 속도면 듣기 편하신가요?" label="이 속도로 들어보기" />
          </div>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="sec-lang">
        <h2 id="sec-lang" className="font-extrabold text-[1.25rem]">
          <span aria-hidden>💬</span> 말투
        </h2>
        <Toggle
          label="아주 쉬운 말로 설명"
          desc="AI가 어려운 단어 없이 더 쉽게 풀어서 답해요"
          checked={settings.easyKorean}
          onChange={(v) => update({ easyKorean: v })}
        />
      </section>

      <section aria-labelledby="sec-status">
        <h2 id="sec-status" className="font-extrabold text-[1.25rem] mb-3">
          <span aria-hidden>🔧</span> 앱 상태
        </h2>
        <div className="card p-4">
          <ul>
            <StatusRow ok={health ? health.ok : error ? false : null} label="서버 연결" help="서버가 꺼져 있어요. 관리자에게 알려 주세요." />
            <StatusRow
              ok={health ? health.ai : error ? false : null}
              label={health?.ai ? `AI 연결됨 (${health.provider === "gemini" ? "Google Gemini 무료" : "Claude"})` : "AI 연결"}
              help="AI 키가 설정되지 않았어요. 관리자에게 알려 주세요."
            />
            <StatusRow ok={supabaseConfigured} label="저장 공간(Supabase) 연결 정보" help="Supabase 설정이 없어요. 관리자에게 알려 주세요." />
            <StatusRow ok={ttsSupported} label="소리로 읽어주기" help="이 브라우저는 지원하지 않아요." />
            <StatusRow ok={sttSupported} label="말로 입력하기(마이크)" help="이 브라우저는 지원하지 않아요. 크롬(Chrome)을 써 주세요." />
          </ul>
          {health?.freeTierNotice && (
            <p className="text-muted text-[0.85rem] mt-2">
              무료 AI(Gemini)는 보낸 글·사진이 Google 제품 개선에 쓰일 수 있어요. 개인정보는 입력하지 마세요.
            </p>
          )}
        </div>
      </section>

      <Link to="/stores" className="btn-soft w-full">
        <span aria-hidden>🏪</span> 점주·관리자용: 매장 QR 만들기
      </Link>

      <button type="button" className="btn-line w-full" onClick={reset}>
        설정을 처음 상태로 되돌리기
      </button>
    </div>
  );
}
