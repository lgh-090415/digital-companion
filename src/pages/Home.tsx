import { Link } from "react-router-dom";
import { FEATURES, TINT_BG, type Feature } from "../lib/features";

function FeatureCard({ f, wide = false }: { f: Feature; wide?: boolean }) {
  return (
    <Link
      to={f.to}
      className={`card tile group flex ${wide ? "col-span-2 flex-row items-center gap-4 sm:gap-5 p-5" : "flex-col gap-3 p-4"}
        hover:border-primary hover:shadow-md transition active:scale-[0.99]`}
      aria-label={`${f.title}. ${f.desc}${f.ready ? "" : `. 아직 준비 중이에요`}`}
    >
      <span
        aria-hidden
        className={`${TINT_BG[f.tint]} tile shrink-0 grid place-items-center rounded-2xl border border-transparent ${
          wide ? "w-[4.5rem] h-[4.5rem] text-[2.4rem]" : "w-16 h-16 text-[2.1rem]"
        }`}
      >
        {f.icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 flex-wrap">
          <span className={`font-extrabold ${wide ? "text-[1.35rem]" : "text-[1.15rem]"}`}>{f.title}</span>
          {!f.ready && (
            <span className="rounded-full bg-line/70 text-muted text-[0.75rem] font-bold px-2 py-0.5">준비 중</span>
          )}
        </span>
        <span className="block text-muted text-[0.92rem] mt-1 leading-snug">{f.desc}</span>
      </span>
      {wide && (
        <span aria-hidden className="hidden sm:block text-primary text-[1.8rem] font-bold">
          →
        </span>
      )}
    </Link>
  );
}

export default function Home() {
  const [first, ...rest] = FEATURES;
  return (
    <div>
      <section className="mb-5">
        <h1 className="text-[1.6rem] font-extrabold leading-snug">무엇을 도와드릴까요?</h1>
        <p className="text-muted mt-1">아래에서 하고 싶은 일을 눌러 주세요. 천천히 하셔도 괜찮아요.</p>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <FeatureCard f={first} wide />
        {rest.map((f) => (
          <FeatureCard key={f.id} f={f} />
        ))}
      </div>

      <section className="mt-6 card p-5 bg-mint border-transparent tile">
        <p className="font-extrabold text-[1.15rem]">
          <span aria-hidden>💡</span> 처음이신가요?
        </p>
        <p className="mt-1 text-ink/90">
          글씨가 작으면 위쪽 <b>‘가’</b> 버튼을, 화면 글자를 듣고 싶으면 <b>‘읽기’</b>를 눌러 보세요. 더 자세한 설정은 아래
          <b> 마이페이지</b>에 있어요.
        </p>
      </section>
    </div>
  );
}
