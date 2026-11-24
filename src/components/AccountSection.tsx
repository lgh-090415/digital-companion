/** 마이페이지: 계정 · 개인정보 · 가족 공유 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { createShareToken, deleteAllCloud, getActiveShareToken, revokeShareTokens } from "../lib/cloud";
import { clearRecords } from "../lib/records";
import Field from "./Field";
import { Notice, Toggle } from "./ui";

export default function AccountSection() {
  const { configured, ready, user, profile, profileError, signOut, updateProfile } = useAuth();
  const [nick, setNick] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => setNick(profile?.nickname ?? ""), [profile?.nickname]);
  useEffect(() => {
    if (user && profile?.share_with_family) getActiveShareToken().then(setShareToken).catch((e) => setErr((e as Error).message));
    else setShareToken(null);
  }, [user, profile?.share_with_family]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setErr("");
    setMsg("");
    try {
      await fn();
      setMsg(ok);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (!configured) return <Notice tone="warn">로그인 기능이 아직 설정되지 않았어요. 설정은 이 기기에만 저장돼요.</Notice>;
  if (!ready) return <p className="text-muted">확인하는 중…</p>;

  if (!user)
    return (
      <section className="card p-5" aria-labelledby="acc-title">
        <h2 id="acc-title" className="font-extrabold text-[1.25rem]">
          <span aria-hidden>🔑</span> 로그인
        </h2>
        <p className="mt-1">로그인하면 연습 기록과 설정이 계정에 저장돼서 휴대전화를 바꿔도 이어서 할 수 있어요. 로그인하지 않아도 대부분 쓸 수 있어요.</p>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <Link to="/login" className="btn-primary">
            로그인
          </Link>
          <Link to="/signup" className="btn-soft">
            회원가입
          </Link>
        </div>
      </section>
    );

  const shareUrl = shareToken ? `${window.location.origin}/family/${shareToken}` : "";

  return (
    <div className="space-y-4">
      <section className="card p-5" aria-labelledby="acc-title">
        <h2 id="acc-title" className="font-extrabold text-[1.3rem]">
          <span aria-hidden>👋</span> {profile?.nickname || "어르신"}님, 반가워요
        </h2>
        <p className="text-muted text-[0.9rem]">{user.email}</p>
        {profileError && (
          <div className="mt-3">
            <Notice tone="error">{profileError}</Notice>
          </div>
        )}
        <form
          className="mt-4 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (nick.trim()) void run(() => updateProfile({ nickname: nick.trim() }), "이름을 바꿨어요.");
          }}
        >
          <Field label="이름 또는 별명" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} />
          <button type="submit" className="btn-soft w-full" disabled={!nick.trim() || nick.trim() === profile?.nickname}>
            이름 저장
          </button>
        </form>
        <button type="button" className="btn-line w-full mt-3" onClick={() => void signOut()}>
          로그아웃
        </button>
      </section>

      {msg && <Notice>{msg}</Notice>}
      {err && <Notice tone="error">{err}</Notice>}

      <section className="space-y-3" aria-labelledby="privacy-title">
        <h2 id="privacy-title" className="font-extrabold text-[1.25rem]">
          <span aria-hidden>🔒</span> 개인정보와 공유
        </h2>
        <Toggle
          label="연습 기록·질문 저장"
          desc="끄면 앞으로의 연습 결과와 질문 글자를 계정에 저장하지 않아요"
          checked={profile?.save_history !== false}
          onChange={(v) => void run(() => updateProfile({ save_history: v }), v ? "앞으로 기록을 저장해요." : "앞으로 기록을 저장하지 않아요.")}
        />

        <div className="card p-4">
          <Toggle
            label="가족에게 학습 현황 보여주기"
            desc="허락하면 링크를 가진 가족이 연습 요약(횟수·어려운 부분)을 볼 수 있어요"
            checked={Boolean(profile?.share_with_family)}
            onChange={(v) =>
              void run(async () => {
                if (!v) await revokeShareTokens();
                await updateProfile({ share_with_family: v });
                if (!v) setShareToken(null);
              }, v ? "공유를 허락했어요. 아래에서 링크를 만들어 가족에게 보내 주세요." : "공유를 껐어요. 보낸 링크도 더 이상 열리지 않아요.")
            }
          />
          {profile?.share_with_family && (
            <div className="mt-3 space-y-2">
              <p className="text-[0.9rem] text-muted">가족이 보는 것: 별명, 연습 횟수, 해 본 연습, 어려워한 부분, 최근 연습 10개. 이메일·질문 내용·사진은 보이지 않아요.</p>
              {shareUrl ? (
                <>
                  <p className="rounded-xl bg-sky p-3 break-all text-[0.9rem]">{shareUrl}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() =>
                        navigator.clipboard
                          ?.writeText(shareUrl)
                          .then(() => setCopied(true))
                          .catch(() => setErr("복사하지 못했어요. 주소를 길게 눌러 복사해 주세요."))
                      }
                    >
                      {copied ? "복사했어요 ✓" : "링크 복사"}
                    </button>
                    <button
                      type="button"
                      className="btn-line"
                      disabled={shareBusy}
                      onClick={() =>
                        void run(async () => {
                          setShareBusy(true);
                          await revokeShareTokens();
                          setShareToken(null);
                          setShareBusy(false);
                        }, "링크를 끊었어요. 필요하면 새로 만들 수 있어요.")
                      }
                    >
                      링크 끊기
                    </button>
                  </div>
                  <p className="text-[0.88rem] text-muted">복사한 링크를 카카오톡이나 문자로 가족에게 보내 주세요.</p>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-primary w-full"
                  disabled={shareBusy}
                  onClick={() =>
                    void run(async () => {
                      setShareBusy(true);
                      try {
                        setShareToken(await createShareToken());
                      } finally {
                        setShareBusy(false);
                      }
                    }, "공유 링크를 만들었어요.")
                  }
                >
                  공유 링크 만들기
                </button>
              )}
            </div>
          )}
        </div>

        <div className="card p-4">
          <p className="font-bold">내 기록 지우기</p>
          <p className="text-muted text-[0.9rem]">계정과 이 기기에 저장된 연습 기록·질문 기록을 모두 지워요.</p>
          {!confirmDelete ? (
            <button type="button" className="btn-line w-full mt-3" onClick={() => setConfirmDelete(true)}>
              모두 지우기
            </button>
          ) : (
            <div className="mt-3">
              <p className="font-bold text-danger">정말 지울까요? 되돌릴 수 없어요.</p>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <button type="button" className="btn-line" onClick={() => setConfirmDelete(false)}>
                  아니요
                </button>
                <button
                  type="button"
                  className="btn bg-danger text-white"
                  onClick={() =>
                    void run(async () => {
                      await deleteAllCloud();
                      clearRecords();
                      setConfirmDelete(false);
                    }, "기록을 모두 지웠어요.")
                  }
                >
                  네, 지울게요
                </button>
              </div>
            </div>
          )}
          <p className="text-muted text-[0.85rem] mt-3">계정 자체를 없애고 싶으시면 관리자에게 요청해 주세요.</p>
        </div>
      </section>
    </div>
  );
}
