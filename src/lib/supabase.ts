/** Supabase 연결 — 화면에 넣는 키는 '공개용(anon/publishable)' 키라 RLS 보안 규칙으로 보호됩니다. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

/** Supabase 오류를 어르신이 이해할 수 있는 말로 */
export function friendlyAuthError(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? e ?? "");
  const code = String((e as { code?: string })?.code ?? "");
  if (/Invalid login credentials/i.test(msg)) return "이메일 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.";
  if (/already registered|already been registered|user_already_exists/i.test(msg + code)) return "이미 가입된 이메일이에요. 로그인해 주세요.";
  if (/Email not confirmed/i.test(msg)) return "이메일 인증을 아직 안 하셨어요. 받은 편지함(스팸함도)에서 ‘디지털 동행’ 메일의 링크를 눌러 주세요.";
  if (/Password should be at least|weak_password/i.test(msg + code)) return "비밀번호가 너무 짧거나 쉬워요. 8자 이상으로 숫자와 글자를 섞어 주세요.";
  if (/rate limit|too many|over_email_send_rate_limit/i.test(msg + code)) return "메일을 너무 자주 보냈어요. 한 시간쯤 뒤에 다시 시도해 주세요.";
  if (/invalid.*email|email_address_invalid/i.test(msg + code)) return "이메일 주소 모양이 올바르지 않아요. 예: hong@naver.com";
  if (/same_password|should be different/i.test(msg + code)) return "예전과 다른 새 비밀번호를 넣어 주세요.";
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "인터넷 연결을 확인해 주세요.";
  if (/permission denied|42501/i.test(msg + code)) return "저장 권한 설정이 빠져 있어요. 관리자에게 알려 주세요. (Supabase 표 권한: README의 Supabase 설정 참고)";
  if (/JWT|session/i.test(msg)) return "로그인이 풀렸어요. 다시 로그인해 주세요.";
  return "문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.";
}
