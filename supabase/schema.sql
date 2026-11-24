-- 디지털 동행 Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여넣고 Run 하세요.
-- 이미 같은 테이블이 있어도 지워지지 않도록 if not exists / add column if not exists 로 작성했습니다.
-- 원칙: 비밀번호는 Supabase Auth가 관리, 화면 사진·카메라 영상은 어떤 테이블에도 저장하지 않습니다.

create extension if not exists pgcrypto;

-- 1) 프로필 -----------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  font_size text default 'large',
  voice_enabled boolean default true,
  created_at timestamptz default now()
);
alter table public.profiles add column if not exists save_history boolean default true;
alter table public.profiles add column if not exists share_with_family boolean default false;

-- 2) 학습 기록 (키오스크 연습 결과) -------------------------------------------
create table if not exists public.learning_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null,
  completed boolean default false,
  difficulty text,
  created_at timestamptz default now()
);
alter table public.learning_records add column if not exists store_slug text;
alter table public.learning_records add column if not exists mission_id text;
alter table public.learning_records add column if not exists mode text;
alter table public.learning_records add column if not exists mistakes jsonb default '{}'::jsonb;
alter table public.learning_records add column if not exists hard_skills text[] default '{}';
alter table public.learning_records add column if not exists hints int default 0;
alter table public.learning_records add column if not exists duration_sec int;

-- 3) 대화 기록 (질문과 답 '글자'만, 사진은 저장 안 함) -------------------------
create table if not exists public.chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question text,
  answer text,
  created_at timestamptz default now()
);
alter table public.chat_history add column if not exists source text;

-- 4) 보이스피싱 분석 기록 (다음 단계 기능용으로 미리 생성) ----------------------
create table if not exists public.security_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  content_type text,
  risk_level text check (risk_level in ('낮음','주의','높음')),
  analysis_result jsonb,
  created_at timestamptz default now()
);

-- RLS: 본인 데이터만 보고 쓸 수 있게 ------------------------------------------
alter table public.profiles enable row level security;
alter table public.learning_records enable row level security;
alter table public.chat_history enable row level security;
alter table public.security_reports enable row level security;

drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "learning_own" on public.learning_records;
create policy "learning_own" on public.learning_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "chat_own" on public.chat_history;
create policy "chat_own" on public.chat_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "security_own" on public.security_reports;
create policy "security_own" on public.security_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 회원가입 시 프로필 자동 생성 (가입 화면에서 넣은 닉네임·글씨 크기·음성 여부) -----
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nickname, font_size, voice_enabled)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nickname', '어르신'),
    coalesce(new.raw_user_meta_data->>'font_size', 'large'),
    coalesce((new.raw_user_meta_data->>'voice_enabled')::boolean, true)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 로그인한 사용자에게 표 사용 권한 (최근 Supabase는 SQL로 만든 표에 자동으로 주지 않을 수 있어요)
-- 어떤 행을 볼 수 있는지는 위 RLS 규칙이 정합니다 (본인 것만).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.learning_records, public.chat_history, public.security_reports to authenticated;
