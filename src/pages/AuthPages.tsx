/** 회원가입 · 로그인 · 비밀번호 찾기 · 새 비밀번호 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Field from "../components/Field";
import { Notice, PageHeader, Segmented, Toggle } from "../components/ui";
import { useAuth } from "../lib/auth";
import { FONT_LABEL, useSettings, type FontSize } from "../lib/settings";
import { supabase } from "../lib/supabase";

function NotConfigured() {
  return <Notice tone="warn">로그인 기능이 아직 설정되지 않았어요. 관리자에게 Supabase 설정을 요청해 주세요. 로그인 없이도 대부분의 기능은 쓸 수 있어요.</Notice>;
}

// ───────────────────────── 로그인 ─────────────────────────
export function Login() {
  const { signIn, configured, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) navigate("/me", { replace: true });
  }, [user, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
      navigate("/me", { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="로그인" icon="🔑" desc="로그인하면 연습 기록이 계정에 저장돼서 다른 기기에서도 볼 수 있어요." />
      {!configured ? (
        <NotConfigured />
      ) : (
        <form onSubmit={onSubmit} className="card p-5 space-y-4">
          <Field label="이메일" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="예: hong@naver.com" />
          <Field label="비밀번호" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className="btn-primary w-full" disabled={busy || !email || !password}>
            {busy ? "로그인하는 중…" : "로그인"}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/signup" className="btn-soft">
              회원가입
            </Link>
            <Link to="/reset-password" className="btn-line">
              비밀번호 찾기
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

// ───────────────────────── 회원가입 ─────────────────────────
export function Signup() {
  const { signUp, configured, user } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [fontSize, setFontSize] = useState<FontSize>(settings.fontSize);
  const [voice, setVoice] = useState(settings.voiceEnabled);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    if (user && !sentTo) navigate("/me", { replace: true });
  }, [user, sentTo, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!nickname.trim()) return setError("이름이나 별명을 적어 주세요.");
    if (password.length < 8) return setError("비밀번호는 8자 이상으로 만들어 주세요.");
    if (password !== password2) return setError("비밀번호 두 칸이 서로 달라요. 다시 확인해 주세요.");
    if (!agree) return setError("개인정보 안내에 동의해 주셔야 가입할 수 있어요.");
    setBusy(true);
    try {
      const { needsConfirm } = await signUp({ nickname, email, password, fontSize, voiceEnabled: voice });
      if (needsConfirm) setSentTo(email.trim());
      else navigate("/me", { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="max-w-xl">
        <PageHeader title="메일을 확인해 주세요" icon="📧" />
        <Notice>
          <p>
            <b>{sentTo}</b> 로 ‘가입 확인’ 메일을 보냈어요.
          </p>
          <p className="mt-2">메일 안의 링크를 누르면 가입이 끝나요. 메일이 안 보이면 스팸함도 확인해 주세요.</p>
        </Notice>
        <Link to="/login" className="btn-primary w-full mt-4">
          로그인 화면으로
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="회원가입" icon="📝" desc="꼭 필요한 정보만 받아요. 비밀번호는 안전하게 따로 보관돼요." />
      {!configured ? (
        <NotConfigured />
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="card p-5 space-y-4">
            <Field label="이름 또는 별명" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} autoComplete="nickname" required placeholder="예: 김순자, 순자님" help="실명이 아니어도 괜찮아요." />
            <Field label="이메일" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="예: hong@naver.com" help="로그인과 비밀번호 찾기에만 써요." />
            <Field label="비밀번호" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required help="8자 이상, 숫자와 글자를 섞어 주세요." />
            <Field label="비밀번호 한 번 더" type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required />
          </div>

          <Segmented<FontSize>
            label="글씨 크기 (나중에 바꿀 수 있어요)"
            value={fontSize}
            onChange={setFontSize}
            options={(["normal", "large", "xlarge"] as FontSize[]).map((v) => ({ value: v, label: FONT_LABEL[v] }))}
          />
          <Toggle label="음성 안내 쓰기" desc="안내를 소리로 읽어 드려요" checked={voice} onChange={setVoice} />

          <div className="card p-4">
            <p className="font-bold">개인정보 안내</p>
            <ul className="list-disc pl-5 mt-1 text-[0.95rem] space-y-1">
              <li>받는 정보: 이름(별명), 이메일, 글씨·음성 설정, 연습 기록, 질문 글자</li>
              <li>사진·영상, 카드번호, 주민번호는 받지 않아요</li>
              <li>기록 저장은 마이페이지에서 언제든 끄거나 모두 지울 수 있어요</li>
            </ul>
            <label className="flex items-center gap-3 mt-3 font-bold cursor-pointer" style={{ minHeight: "var(--tap)" }}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="w-7 h-7 accent-[rgb(var(--primary))]" />
              위 내용을 읽었고 동의해요
            </label>
          </div>

          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? "가입하는 중…" : "가입하기"}
          </button>
          <p className="text-center">
            이미 가입하셨나요?{" "}
            <Link to="/login" className="underline font-bold text-primary">
              로그인
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

// ───────────────────────── 비밀번호 찾기 ─────────────────────────
export function ResetPassword() {
  const { sendReset, configured } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await sendReset(email);
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="비밀번호 찾기" icon="🔓" desc="가입한 이메일로 새 비밀번호를 만드는 링크를 보내 드려요." />
      {!configured ? (
        <NotConfigured />
      ) : sent ? (
        <Notice>
          <b>{email}</b> 로 메일을 보냈어요. 메일 안의 링크를 누르고 새 비밀번호를 만들어 주세요. 안 보이면 스팸함도 확인해 주세요.
        </Notice>
      ) : (
        <form onSubmit={onSubmit} className="card p-5 space-y-4">
          <Field label="가입한 이메일" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className="btn-primary w-full" disabled={busy || !email}>
            {busy ? "보내는 중…" : "링크 보내기"}
          </button>
        </form>
      )}
    </div>
  );
}

// ───────────────────────── 새 비밀번호 (메일 링크로 들어옴) ─────────────────────────
export function UpdatePassword() {
  const { updatePassword, user, ready } = useAuth();
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [waited, setWaited] = useState(false);

  // 메일 링크의 정보로 로그인되는 데 잠깐 걸림
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 2500);
    return () => clearTimeout(t);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (pw.length < 8) return setError("비밀번호는 8자 이상으로 만들어 주세요.");
    if (pw !== pw2) return setError("두 칸이 서로 달라요.");
    setBusy(true);
    try {
      await updatePassword(pw);
      setDone(true);
      setTimeout(() => navigate("/me"), 1500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="새 비밀번호 만들기" icon="🔐" />
      {!supabase ? (
        <NotConfigured />
      ) : done ? (
        <Notice>새 비밀번호로 바꿨어요. 마이페이지로 이동할게요.</Notice>
      ) : !user ? (
        ready && waited ? (
          <Notice tone="warn">
            링크가 만료됐거나 잘못됐어요. <Link to="/reset-password" className="underline font-bold">비밀번호 찾기</Link>에서 다시 메일을 받아 주세요.
          </Notice>
        ) : (
          <Notice>확인하는 중이에요…</Notice>
        )
      ) : (
        <form onSubmit={onSubmit} className="card p-5 space-y-4">
          <Field label="새 비밀번호" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required help="8자 이상" />
          <Field label="새 비밀번호 한 번 더" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? "바꾸는 중…" : "비밀번호 바꾸기"}
          </button>
        </form>
      )}
    </div>
  );
}
