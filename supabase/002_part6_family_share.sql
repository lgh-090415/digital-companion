-- 6부 추가 SQL: 가족 공유 (schema.sql 을 먼저 실행한 뒤, 이 파일을 SQL Editor 에서 실행하세요)
-- 원칙: 본인이 '공유하기'를 켜고 링크를 만든 경우에만, 그 링크를 가진 사람이 '요약'만 볼 수 있어요.
--       이메일·질문 내용·사진은 공유하지 않아요. 언제든 링크를 끊을 수 있어요.

-- 연습 기록에 '틀린 횟수 합계' 칸 추가 (mistakes 칸에는 단계별 자세한 기록을 저장)
alter table public.learning_records add column if not exists mistake_count int default 0;

create table if not exists public.family_shares (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  revoked boolean default false
);

alter table public.family_shares enable row level security;

drop policy if exists "family_shares_own" on public.family_shares;
create policy "family_shares_own" on public.family_shares
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 링크로 요약 보기 (로그인 없이 호출 가능, 대신 아주 제한된 요약만 돌려줌)
create or replace function public.get_shared_progress(share_token uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  owner uuid;
  result json;
begin
  select fs.user_id into owner
  from public.family_shares fs
  join public.profiles p on p.id = fs.user_id
  where fs.token = share_token
    and fs.revoked = false
    and coalesce(p.share_with_family, false) = true;

  if owner is null then
    return null; -- 링크가 없거나, 끊었거나, 공유를 껐음
  end if;

  select json_build_object(
    'nickname', (select coalesce(nickname, '어르신') from public.profiles where id = owner),
    'total', (select count(*) from public.learning_records where user_id = owner),
    'missions_done', (select count(distinct (store_slug, mission_id)) from public.learning_records where user_id = owner and completed),
    'self_done', (select count(distinct (store_slug, mission_id)) from public.learning_records where user_id = owner and completed and mode = 'self'),
    'last_at', (select max(created_at) from public.learning_records where user_id = owner),
    'hard_skills', coalesce((
      select json_agg(json_build_object('skill', skill, 'count', cnt) order by cnt desc)
      from (
        select unnest(hard_skills) as skill, count(*) as cnt
        from (select hard_skills from public.learning_records where user_id = owner order by created_at desc limit 30) recent
        group by 1
      ) s
    ), '[]'::json),
    'recent', coalesce((
      select json_agg(r order by r.created_at desc)
      from (
        select created_at, category, store_slug, mission_id, mode, difficulty, hints, mistake_count
        from public.learning_records where user_id = owner
        order by created_at desc limit 10
      ) r
    ), '[]'::json)
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_shared_progress(uuid) from public;
grant execute on function public.get_shared_progress(uuid) to anon, authenticated;

-- 로그인한 사용자에게 표 사용 권한 (RLS 규칙으로 본인 것만)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.learning_records, public.chat_history, public.family_shares, public.security_reports to authenticated;
