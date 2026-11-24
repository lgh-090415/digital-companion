/** 영어 번역: 영어 문장·버튼 이름을 우리말로 + 실제로 무슨 기능인지 쉽게 설명 */
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Notice, PageHeader, SpeakButton } from "../components/ui";
import { askAI } from "../lib/api";
import { useAuth } from "../lib/auth";
import { saveChat } from "../lib/cloud";
import { useSettings } from "../lib/settings";

const EXAMPLES = ["Sign Up", "Forgot Password?", "Payment", "Continue", "Take out"];

export default function Translate() {
  const { settings, say } = useSettings();
  const { canSaveHistory } = useAuth();
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run(input: string) {
    const q = input.trim();
    if (!q || loading) return;
    setText(q);
    setLoading(true);
    setError("");
    setResult("");
    try {
      const answer = await askAI("translate", [{ role: "user", content: q }], settings.easyKorean);
      setResult(answer);
      say(answer);
      if (canSaveHistory) void saveChat(q, answer, "translate").catch(() => {});
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(text);
  };

  return (
    <div>
      <PageHeader title="영어 번역" icon="🔤" desc="모르는 영어를 적으면 뜻과 함께 무슨 버튼인지 쉽게 알려 드려요." />

      <form onSubmit={onSubmit} className="card p-4">
        <label htmlFor="en" className="font-bold text-[1.1rem] block mb-2">
          영어를 적거나 붙여넣어 주세요
        </label>
        <textarea
          id="en"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={1500}
          lang="en"
          className="w-full rounded-2xl border-2 border-line bg-card p-4 text-[1.1rem]"
          placeholder="예: Forgot Password?"
        />
        <button type="submit" className="btn-primary w-full mt-3" disabled={loading || !text.trim()}>
          {loading ? "번역하고 있어요…" : "우리말로 바꾸기"}
        </button>
      </form>

      <div className="mt-4" data-noread>
        <p className="font-bold mb-2">자주 보는 영어 버튼</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((q) => (
            <button key={q} type="button" className="chip" lang="en" onClick={() => run(q)} disabled={loading}>
              {q}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {result && (
        <section className="card p-5 mt-5 bg-mint tile" aria-live="polite" aria-label="번역 결과">
          <p className="text-[0.85rem] font-bold text-muted mb-1" lang="en">
            {text}
          </p>
          <p className="whitespace-pre-line text-[1.15rem] leading-relaxed font-semibold">{result}</p>
          <div className="mt-3" data-noread>
            <SpeakButton text={result} label="다시 듣기" />
          </div>
        </section>
      )}

      <Notice>
        <p className="text-[0.95rem]">
          <span aria-hidden>📷</span> 화면이나 안내문을 <b>카메라로 비춰서</b> 번역하려면 <Link to="/helper?intent=translate" className="underline font-bold">AI 화면 도우미로 번역하기</Link>를 눌러 주세요.
        </p>
      </Notice>
    </div>
  );
}
