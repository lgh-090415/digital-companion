/**
 * 로그인 상태와 프로필
 * - 비밀번호는 Supabase Auth가 안전하게 관리합니다 (우리 DB·코드에는 저장 안 함)
 * - 로그인하면 프로필의 글씨 크기·음성 설정을 이 기기에 적용하고, 바꾸면 프로필에도 저장합니다
 */
import type { Session, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSettings, type FontSize } from "./settings";
import { friendlyAuthError, supabase } from "./supabase";

export interface Profile {
  id: string;
  nickname: string | null;
  font_size: FontSize | null;
  voice_enabled: boolean | null;
  save_history: boolean | null;
  share_with_family: boolean | null;
}

interface AuthCtx {
  ready: boolean;
  configured: boolean;
  user: User | null;
  profile: Profile | null;
  profileError: string;
  signUp: (p: { nickname: string; email: string; password: string; fontSize: FontSize; voiceEnabled: boolean }) => Promise<{ needsConfirm: boolean }>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  sendReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  updateProfile: (patch: Partial<Omit<Profile, "id">>) => Promise<void>;
  /** 기록 저장을 허락했는지 (로그인 + 저장 켬) */
  canSaveHistory: boolean;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { settings, update } = useSettings();
  const [ready, setReady] = useState(!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState("");
  const applyingProfile = useRef(false);
  const user = session?.user ?? null;

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // 로그인하면 프로필 불러와서 설정에 적용
  useEffect(() => {
    if (!supabase || !user) {
      setProfile(null);
      return;
    }
    let alive = true;
    supabase
      .from("profiles")
      .select("id,nickname,font_size,voice_enabled,save_history,share_with_family")
      .eq("id", user.id)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (!alive) return;
        setProfileError(error ? `프로필을 불러오지 못했어요. ${friendlyAuthError(error)}` : "");
        let p = data as Profile | null;
        if (!p && !error) {
          // 가입 트리거가 없던 예전 계정이면 지금 만들기
          const meta = user.user_metadata ?? {};
          const ins = await supabase!
            .from("profiles")
            .insert({ id: user.id, nickname: meta.nickname ?? "어르신", font_size: meta.font_size ?? "large", voice_enabled: meta.voice_enabled ?? true })
            .select()
            .maybeSingle();
          p = (ins.data as Profile) ?? null;
        }
        setProfile(p);
        if (p) {
          applyingProfile.current = true;
          update({
            ...(p.font_size ? { fontSize: p.font_size } : {}),
            ...(typeof p.voice_enabled === "boolean" ? { voiceEnabled: p.voice_enabled } : {}),
          });
          setTimeout(() => (applyingProfile.current = false), 0);
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // 설정을 바꾸면 프로필에도 저장 (1초 모아서)
  useEffect(() => {
    if (!supabase || !user || !profile || applyingProfile.current) return;
    if (profile.font_size === settings.fontSize && profile.voice_enabled === settings.voiceEnabled) return;
    const t = setTimeout(() => {
      supabase!
        .from("profiles")
        .update({ font_size: settings.fontSize, voice_enabled: settings.voiceEnabled })
        .eq("id", user.id)
        .then(({ error }) => {
          if (!error) setProfile((p) => (p ? { ...p, font_size: settings.fontSize, voice_enabled: settings.voiceEnabled } : p));
        });
    }, 1000);
    return () => clearTimeout(t);
  }, [settings.fontSize, settings.voiceEnabled, user, profile]);

  const need = () => {
    if (!supabase) throw new Error("로그인 기능이 아직 설정되지 않았어요. 관리자에게 알려 주세요.");
    return supabase;
  };

  const signUp: AuthCtx["signUp"] = useCallback(async ({ nickname, email, password, fontSize, voiceEnabled }) => {
    const sb = need();
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { nickname: nickname.trim(), font_size: fontSize, voice_enabled: voiceEnabled },
        emailRedirectTo: `${window.location.origin}/me`,
      },
    });
    if (error) throw new Error(friendlyAuthError(error));
    // 이미 가입된 이메일이면 Supabase는 빈 identities 로 돌려줌
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
      throw new Error("이미 가입된 이메일이에요. 로그인해 주세요.");
    return { needsConfirm: !data.session };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await need().auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(friendlyAuthError(error));
  }, []);

  const signOut = useCallback(async () => {
    await need().auth.signOut();
    setProfile(null);
  }, []);

  const sendReset = useCallback(async (email: string) => {
    const { error } = await need().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/update-password` });
    if (error) throw new Error(friendlyAuthError(error));
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await need().auth.updateUser({ password });
    if (error) throw new Error(friendlyAuthError(error));
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Omit<Profile, "id">>) => {
      if (!user) throw new Error("로그인이 필요해요.");
      // upsert: 프로필 줄이 없어도 만들고, 저장된 값을 돌려받아 정말 저장됐는지 확인
      const { data, error } = await need()
        .from("profiles")
        .upsert({ id: user.id, ...patch })
        .select("id,nickname,font_size,voice_enabled,save_history,share_with_family")
        .single();
      if (error) throw new Error(friendlyAuthError(error));
      setProfile(data as Profile);
      setProfileError("");
    },
    [user],
  );

  const value = useMemo<AuthCtx>(
    () => ({
      ready,
      configured: Boolean(supabase),
      user,
      profile,
      profileError,
      signUp,
      signIn,
      signOut,
      sendReset,
      updatePassword,
      updateProfile,
      canSaveHistory: Boolean(user && profile && profile.save_history !== false),
    }),
    [ready, user, profile, profileError, signUp, signIn, signOut, sendReset, updatePassword, updateProfile],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("AuthProvider 안에서만 쓸 수 있어요");
  return c;
}
