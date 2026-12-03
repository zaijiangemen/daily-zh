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

-- ───────── 닉네임 (D-26, 2026-12-03) — supabase/migrations/2026-12-03-nickname.sql 과 같은 내용 ─────────
-- 닉네임 (D-26) — 이미 운영 중인 DB에 한 번 실행합니다. 다시 실행해도 안전합니다.
-- 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run. 로그인 방식(이름+생년월일, D-14)은 바뀌지 않습니다.
-- 닉네임은 표시용: 2~12자, 대소문자 구분 없이 고유, 변경은 30일에 1회.

alter table public.profiles
  add column if not exists nickname text,
  add column if not exists nickname_changed_at timestamptz;

alter table public.profiles drop constraint if exists profiles_nickname_len;
alter table public.profiles add constraint profiles_nickname_len
  check (nickname is null or char_length(nickname) between 2 and 12);

-- 기존 가입자에게 자동 닉네임(학습자 + 숫자 4자리) 채우기
update public.profiles
set nickname = '학습자' || lpad((('x' || substr(md5(id::text), 1, 6))::bit(24)::int % 10000)::text, 4, '0')
where nickname is null;

create unique index if not exists profiles_nickname_key on public.profiles (lower(nickname));

-- 클라이언트가 고칠 수 있는 컬럼을 닉네임·마지막 접속으로 제한(이름·가입일은 못 바꿈)
revoke update on public.profiles from authenticated;
grant update (nickname, last_seen_at) on public.profiles to authenticated;

-- 변경 제한: 닉네임이 바뀔 때만 30일에 1회. 변경 시각은 서버가 기록(클라이언트 값 무시)
create or replace function public.guard_nickname()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.nickname is distinct from old.nickname then
    if old.nickname_changed_at is not null and now() - old.nickname_changed_at < interval '30 days' then
      raise exception 'nickname_rate_limit' using errcode = 'P0001';
    end if;
    new.nickname_changed_at := now();
  else
    new.nickname_changed_at := old.nickname_changed_at;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_nickname on public.profiles;
create trigger profiles_guard_nickname
  before update on public.profiles
  for each row execute function public.guard_nickname();

-- 가입 시 프로필 생성: 가입 화면에서 받은 닉네임을 쓰고, 비었거나 이미 쓰는 중이면 자동 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  want text := left(trim(coalesce(new.raw_user_meta_data ->> 'nickname', '')), 12);
  nick text;
  i int := 0;
begin
  loop
    nick := case when i = 0 and char_length(want) >= 2 then want
                 else '학습자' || lpad(floor(random() * 10000)::int::text, 4, '0') end;
    begin
      insert into public.profiles (id, display_name, nickname)
      values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), '학습자'), 40), nick)
      on conflict (id) do nothing;
      return new;
    exception when unique_violation then
      i := i + 1;
      if i > 8 then raise; end if;
    end;
  end loop;
end;
$$;

