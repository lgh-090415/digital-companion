/** 음성으로 질문하기: 마이크로 묻고 → AI가 쉬운 말로 답하고 → 소리로 읽어 줌 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MicButton, Notice, PageHeader, SpeakButton } from "../components/ui";
import { askAI, type ChatMessage } from "../lib/api";
import { useAuth } from "../lib/auth";
import { saveChat } from "../lib/cloud";
import { useSettings } from "../lib/settings";
import { stopSpeaking, useSpeechRecognition } from "../lib/speech";

const EXAMPLES = ["휴대전화로 기차표 예매하는 방법", "카카오톡으로 사진 보내는 법", "휴대전화 글씨를 크게 하는 법"];

export default function Ask() {
  const { settings, say } = useSettings();
  const { canSaveHistory } = useAuth();
  const stt = useSpeechRecognition();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  useEffect(() => () => stopSpeaking(), []);

  async function send(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    setError("");
    setText("");
    const next: ChatMessage[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setLoading(true);
    try {
      const answer = await askAI("ask", next, settings.easyKorean);
      setMessages([...next, { role: "assistant", content: answer }]);
      say(answer);
      if (canSaveHistory) void saveChat(q, answer, "ask").catch(() => {});
    } catch (e) {
      setError((e as Error).message);
      setMessages(messages); // 실패한 질문은 되돌려서 다시 보낼 수 있게
      setText(q);
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(text);
  };

  const lastIsAnswer = messages.at(-1)?.role === "assistant";

  return (
    <div>
      <PageHeader title="음성으로 질문하기" icon="🎤" desc="버튼을 누르고 궁금한 것을 말씀해 주세요. 쉬운 말로 답해 드려요." />

      {/* 대화 */}
      {messages.length > 0 && (
        <ol className="space-y-3 mb-5" aria-label="대화 내용" aria-live="polite">
          {messages.map((m, i) => (
            <li key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={`max-w-[88%] rounded-3xl px-5 py-4 ${
                  m.role === "user" ? "bg-primary text-on-primary rounded-br-md" : "card rounded-bl-md"
                }`}
              >
                <p className="text-[0.8rem] font-bold opacity-80 mb-1">{m.role === "user" ? "내 질문" : "AI 도우미"}</p>
                <p className="whitespace-pre-line text-[1.08rem] leading-relaxed">{m.content}</p>
                {m.role === "assistant" && (
                  <div className="mt-3" data-noread>
                    <SpeakButton text={m.content} label="다시 듣기" />
                  </div>
                )}
              </div>
            </li>
          ))}
          {loading && (
            <li className="flex justify-start">
              <div className="card rounded-3xl px-5 py-4 text-muted" role="status">
                <span aria-hidden>💭</span> 생각하고 있어요… 잠시만 기다려 주세요.
              </div>
            </li>
          )}
        </ol>
      )}
      <div ref={endRef} />

      {error && (
        <div className="mb-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {/* 이어서 묻기 */}
      {lastIsAnswer && !loading && (
        <div className="flex flex-wrap gap-2 mb-5" data-noread>
          <button type="button" className="chip" onClick={() => send("다음은요?")}>
            다음은요?
          </button>
          <button type="button" className="chip" onClick={() => send("잘 모르겠어요. 더 쉽게 다시 설명해 주세요.")}>
            잘 모르겠어요
          </button>
          <button type="button" className="chip" onClick={() => send("처음부터 다시 알려 주세요.")}>
            처음부터 다시
          </button>
        </div>
      )}

      {/* 말하기 */}
      <section className="card p-5 text-center" aria-label="질문하기">
        {stt.supported ? (
          <>
            <MicButton
              listening={stt.listening}
              disabled={loading}
              onClick={() => (stt.listening ? stt.stop() : stt.start((t) => send(t)))}
            />
            <p className="mt-3 min-h-[1.6em] text-[1.1rem] font-bold text-primary" aria-live="polite">
              {stt.listening ? stt.interim || "말씀해 주세요…" : ""}
            </p>
            {stt.error && (
              <div className="mt-2 text-left">
                <Notice tone="warn">{stt.error}</Notice>
              </div>
            )}
          </>
        ) : (
          <Notice tone="warn">이 브라우저에서는 말로 입력할 수 없어요. 아래 칸에 글자로 입력해 주세요. (크롬에서는 말로 할 수 있어요)</Notice>
        )}

        <form onSubmit={onSubmit} className="mt-4 flex gap-2">
          <label htmlFor="q" className="sr-only">
            질문을 글자로 입력
          </label>
          <input
            id="q"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="또는 여기에 글자로 입력하세요"
            className="flex-1 min-w-0 rounded-2xl border-2 border-line bg-card px-4 text-[1.05rem]"
            style={{ minHeight: "var(--tap)" }}
            maxLength={500}
          />
          <button type="submit" className="btn-primary" disabled={loading || !text.trim()}>
            보내기
          </button>
        </form>
      </section>

      {messages.length === 0 && (
        <section className="mt-5" data-noread>
          <p className="font-bold mb-2">이렇게 물어보세요</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((q) => (
              <button key={q} type="button" className="chip" onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
        </section>
      )}

      {messages.length > 0 && (
        <button type="button" className="btn-line w-full mt-5" onClick={() => (stopSpeaking(), setMessages([]), setError(""))}>
          대화 지우고 새로 시작
        </button>
      )}

      <p className="text-muted text-[0.85rem] mt-5">
        비밀번호, 주민등록번호, 카드번호 같은 개인정보는 말하지 마세요. AI 답이 틀릴 수도 있으니 돈이 드는 일은 꼭 다시 확인하세요.
      </p>
    </div>
  );
}
