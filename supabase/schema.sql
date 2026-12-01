-- Daily 中文 — Supabase 스키마
-- 로그인: 이름 + 생년월일 → 브라우저에서 해시로 만든 내부 계정(가짜 이메일·비밀번호)으로 Supabase Auth 로그인
--         생년월일은 어디에도 저장하지 않습니다. 이름만 표시용으로 profiles 에 저장합니다.
-- 모든 테이블은 RLS 로 “본인 행만” 읽고 쓸 수 있습니다.

-- ───────── 프로필 ─────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- ───────── 학습 이력 (레벨·Day 별 완료·퀴즈) ─────────
create table if not exists public.progress (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  level        text not null check (level in ('beginner','intermediate','advanced','business')),
  day          int  not null check (day between 1 and 365),
  done         boolean not null default false,
  done_at      timestamptz,
  quiz_correct int,
  quiz_total   int,
  updated_at   timestamptz not null default now(),
  primary key (user_id, level, day)
);

-- ───────── 내 단어장 ─────────
create table if not exists public.notebook (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  zh         text not null check (char_length(zh) between 1 and 60),
  py         text not null default '' check (char_length(py) <= 200),
  ko         text not null default '' check (char_length(ko) <= 300),
  src        text not null default '' check (char_length(src) <= 100),
  known      boolean not null default false,
  added_at   timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, zh)
);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.notebook enable row level security;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own notebook" on public.notebook;
create policy "own notebook" on public.notebook for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.profiles, public.progress, public.notebook from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.progress, public.notebook to authenticated;

-- 가입 시 프로필 자동 생성 (이름은 가입 때 넘긴 display_name, 40자 제한)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), '학습자'), 40))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 관리자용 요약 (대시보드 SQL Editor 에서: select * from public.learner_summary;) — 앱에는 노출되지 않음
create or replace view public.learner_summary
with (security_invoker = true) as
select p.display_name,
       p.created_at,
       p.last_seen_at,
       count(*) filter (where g.done and g.level = 'beginner')     as beginner_done,
       count(*) filter (where g.done and g.level = 'intermediate') as intermediate_done,
       round(100.0 * sum(g.quiz_correct) / nullif(sum(g.quiz_total), 0)) as quiz_pct,
       (select count(*) from public.notebook n where n.user_id = p.id) as words
from public.profiles p
left join public.progress g on g.user_id = p.id
group by p.id;
revoke all on public.learner_summary from anon, authenticated;
