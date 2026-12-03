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

-- 변경 시각은 서버가 기록(클라이언트 값 무시). 변경 횟수 제한은 없음(2026-12-03-nickname-no-limit.sql)
create or replace function public.guard_nickname()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.nickname is distinct from old.nickname then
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


-- ───────── 랭킹 보드·별 소비형 열람 (D-30·D-31, 2026-12-03) — supabase/migrations/2026-12-03-board-stars.sql 과 같은 내용 ─────────
-- 랭킹 TOP 10 보드(D-30) + 별 소비형 열람(D-31) — 이미 운영 중인 DB에 한 번 실행합니다. 다시 실행해도 안전합니다.
-- 대시보드 > SQL Editor 에 "파일 내용"을 통째로 붙여 넣고 Run. 로그인 방식(이름+생년월일, D-14)은 바뀌지 않습니다.
--
-- 구성
--  1) profiles.show_on_board : 순위판 공개 여부(기본 꺼짐, 본인만 바꿈)
--  2) progress 보호 트리거    : done_at 을 서버 시각으로만 기록(클라이언트가 출석 날짜를 꾸미지 못하게)
--  3) reward_holidays        : 휴일(= data/curriculum.js schedule.holidays 와 같아야 함)
--  4) reward_calc            : 별·연속일 계산(= assets/rewards.js compute 와 같아야 함)
--  5) star_items / star_spends : 열람 상품(서버가 가격 결정) / 별 사용 기록
--  6) 앱에서 부르는 함수 4개  : my_reward_state · board_all · spend_stars  (security definer, 실명·user_id 비노출)
-- 별 계산식 검증: node tools/qa/check-rewards-parity.js 가 만든 supabase/tests/rewards-parity.sql 을 이 파일 실행 뒤 SQL Editor 에서 실행.

-- ───────── 1) 공개 여부 ─────────
alter table public.profiles add column if not exists show_on_board boolean not null default false;
grant update (show_on_board) on public.profiles to authenticated; -- 기존 nickname·last_seen_at 권한은 그대로

-- ───────── 2) progress 보호: 완료 시각은 서버가 정한다 ─────────
-- · 완료로 바뀌는 순간 done_at = 서버 now(). 이미 완료였다면 기존 값 유지. 완료 해제 시 null.
-- · 퀴즈 점수는 0 ≤ 정답 ≤ 문항수 로 맞춤(문항수 상한 50).
create or replace function public.guard_progress()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.done then
    if tg_op = 'UPDATE' and old.done and old.done_at is not null then
      new.done_at := old.done_at;
    else
      new.done_at := now();
    end if;
  else
    new.done_at := null;
  end if;
  if new.quiz_total is not null then
    new.quiz_total := least(greatest(new.quiz_total, 0), 50);
    new.quiz_correct := least(greatest(coalesce(new.quiz_correct, 0), 0), new.quiz_total);
  end if;
  return new;
end;
$$;

drop trigger if exists progress_guard on public.progress;
create trigger progress_guard
  before insert or update on public.progress
  for each row execute function public.guard_progress();

-- ───────── 3) 휴일 (data/curriculum.js 의 schedule.holidays 와 같게 유지) ─────────
create table if not exists public.reward_holidays (day date primary key);
alter table public.reward_holidays enable row level security; -- 정책 없음 = 앱에서 직접 접근 불가(함수만 읽음)
revoke all on public.reward_holidays from anon, authenticated;
delete from public.reward_holidays;
insert into public.reward_holidays (day) values
  ('2026-12-25'), ('2027-01-01'), ('2027-02-05'), ('2027-02-08'), ('2027-02-09'), ('2027-03-01');

-- ───────── 4) 별·연속일 계산 (assets/rewards.js compute 와 같은 규칙) ─────────
-- 평일(월~금, 휴일 제외)을 "출석일"로 센다. 주말·휴일은 쉬어도 연속을 끊지 않는다.
create or replace function public.reward_is_school_day(d date, hol date[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select extract(isodow from d) < 6 and not (d = any (hol));
$$;

-- p_dates: 완료한 Day 의 완료 날짜(여러 Day가 같은 날이면 중복 가능, null 제외)
-- p_done : 완료한 Day 수(완료 날짜가 없는 옛 기록도 포함) / p_perfect : 퀴즈 만점인 완료 Day 수
create or replace function public.reward_calc(p_dates date[], p_done int, p_perfect int, p_today date, p_holidays date[])
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  -- 아래 값은 assets/rewards.js CONFIG.stars 와 같아야 한다(check-rewards-parity.js 가 비교)
  c_day constant int := 1;          -- Day 완료
  c_quiz constant int := 1;         -- 퀴즈 만점
  c_bonus constant int := 3;        -- 연속 보너스
  c_every constant int := 7;        -- 보너스 주기(연속 출석 N회마다)
  v_att date[] := array(select distinct x from unnest(p_dates) x where x is not null);
  v_first date;
  v_pending boolean;
  v_c date;
  v_cur int := 0;
  v_run int := 0;
  v_best int := 0;
  v_bonus int := 0;
  v_d date;
  v_mon date;
  v_ok boolean := true;
  v_on int := 0;
  v_stars int;
begin
  select min(x) into v_first from unnest(v_att) x;

  -- 현재 연속: 오늘이 평일인데 아직 안 했으면 어제부터 센다
  v_pending := public.reward_is_school_day(p_today, p_holidays) and not (p_today = any (v_att));
  v_c := case when v_pending then p_today - 1 else p_today end;
  while v_first is not null and v_c >= v_first loop
    if v_c = any (v_att) then
      v_cur := v_cur + 1;
    elsif public.reward_is_school_day(v_c, p_holidays) then
      exit;
    end if;
    v_c := v_c - 1;
  end loop;

  -- 최장 연속·보너스: 처음 출석한 날부터 오늘까지 앞으로 훑는다
  if v_first is not null then
    v_d := v_first;
    while v_d <= p_today loop
      if v_d = any (v_att) then
        v_run := v_run + 1;
        if v_run > v_best then v_best := v_run; end if;
        if v_run % c_every = 0 then v_bonus := v_bonus + 1; end if;
      elsif public.reward_is_school_day(v_d, p_holidays) and v_d < p_today then
        v_run := 0;
      end if;
      v_d := v_d + 1;
    end loop;
  end if;

  -- 이번 주 개근: 월~오늘 사이 평일을 모두 출석했고(오늘은 아직 안 했어도 인정) 하루 이상 출석
  v_mon := p_today - (extract(isodow from p_today)::int - 1);
  for i in 0..4 loop
    v_d := v_mon + i;
    if v_d > p_today then exit; end if;
    if v_d = any (v_att) then
      v_on := v_on + 1;
    elsif public.reward_is_school_day(v_d, p_holidays) and v_d < p_today then
      v_ok := false;
    end if;
  end loop;

  v_stars := coalesce(p_done, 0) * c_day + coalesce(p_perfect, 0) * c_quiz + v_bonus * c_bonus;
  return jsonb_build_object(
    'stars', v_stars, 'streak', v_cur, 'best', v_best, 'attend_days', coalesce(cardinality(v_att), 0),
    'bonus', v_bonus, 'done_days', coalesce(p_done, 0), 'perfect', coalesce(p_perfect, 0),
    'week_full', v_ok and v_on > 0);
end;
$$;

-- 한 사용자의 현재 값(진도 테이블에서 직접 계산). 앱에서 직접 부를 수 없다.
-- 날짜는 한국 시간 기준. business 레벨은 아직 과정이 없어 제외(열리면 목록에 추가).
create or replace function public.reward_stats(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.reward_calc(
    coalesce(array_agg((g.done_at at time zone 'Asia/Seoul')::date) filter (where g.done_at is not null), '{}'::date[]),
    count(*)::int,
    (count(*) filter (where g.quiz_total > 0 and g.quiz_correct = g.quiz_total))::int,
    (now() at time zone 'Asia/Seoul')::date,
    array(select h.day from public.reward_holidays h))
  from public.progress g
  where g.user_id = p_user and g.done and g.level in ('beginner', 'intermediate', 'advanced');
$$;

-- ───────── 5) 열람 상품·별 사용 기록 ─────────
-- 가격의 기준은 서버(star_items). assets/board.js 의 LIBRARY.items 와 id·cost 가 같아야 한다(check-rewards-parity.js 가 비교).
create table if not exists public.star_items (
  id     text primary key check (char_length(id) between 1 and 60),
  title  text not null default '',
  cost   int  not null check (cost > 0),
  active boolean not null default true
);
alter table public.star_items enable row level security;
revoke all on public.star_items from anon, authenticated;

-- 아래 3개는 구조 검증용 샘플입니다. 실제 글귀·산문과 가격은 정해지면 이 목록을 바꿔 다시 실행하세요(과거 사용 기록의 가격은 유지됨).
insert into public.star_items (id, title, cost) values
  ('sample-quote-1', '샘플 글귀 1', 2),
  ('sample-quote-2', '샘플 글귀 2', 3),
  ('sample-essay-1', '샘플 산문 1', 5)
on conflict (id) do update set title = excluded.title, cost = excluded.cost, active = true;

create table if not exists public.star_spends (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  item_id    text not null references public.star_items (id),
  cost       int  not null check (cost > 0), -- 사용 당시 가격
  created_at timestamptz not null default now(),
  unique (user_id, item_id)                  -- 같은 글은 한 번만 열고, 다시 열어도 차감 안 함
);
alter table public.star_spends enable row level security;
drop policy if exists "own star spends read" on public.star_spends;
create policy "own star spends read" on public.star_spends for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.star_spends from anon, authenticated;
grant select on public.star_spends to authenticated; -- 쓰기는 spend_stars() 로만

-- ───────── 6) 앱에서 부르는 함수 ─────────
-- 내 별 상태: 누적(칭호·랭킹 기준) / 사용 / 사용 가능 / 연 글 목록
create or replace function public.my_reward_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_s jsonb;
  v_spent int;
  v_opened jsonb;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_s := public.reward_stats(v_uid);
  select coalesce(sum(cost), 0)::int, coalesce(jsonb_agg(item_id order by created_at), '[]'::jsonb)
    into v_spent, v_opened from public.star_spends where user_id = v_uid;
  return v_s || jsonb_build_object(
    'spent', v_spent,
    'available', (v_s ->> 'stars')::int - v_spent,
    'opened', v_opened,
    'show_on_board', coalesce((select p.show_on_board from public.profiles p where p.id = v_uid), false));
end;
$$;

-- 글귀·산문 열기: 가격은 서버가 정하고, 사용자별 잠금으로 동시 요청·이중 차감을 막는다.
-- status: opened(새로 열고 차감) · already(이미 열었음, 차감 없음) · insufficient(별 부족) · unknown_item
create or replace function public.spend_stars(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cost int;
  v_earned int;
  v_spent int;
  v_status text;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select i.cost into v_cost from public.star_items i where i.id = p_item and i.active;
  if not found then
    return jsonb_build_object('status', 'unknown_item');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('dz-stars:' || v_uid::text, 0));

  v_earned := (public.reward_stats(v_uid) ->> 'stars')::int;
  select coalesce(sum(cost), 0)::int into v_spent from public.star_spends where user_id = v_uid;

  if exists (select 1 from public.star_spends where user_id = v_uid and item_id = p_item) then
    v_status := 'already';
  elsif v_earned - v_spent < v_cost then
    v_status := 'insufficient';
  else
    insert into public.star_spends (user_id, item_id, cost) values (v_uid, p_item, v_cost);
    v_spent := v_spent + v_cost;
    v_status := 'opened';
  end if;
  return jsonb_build_object('status', v_status, 'cost', v_cost, 'earned', v_earned, 'spent', v_spent, 'available', v_earned - v_spent);
end;
$$;

-- 순위판: 공개를 켠 사람만 닉네임·별·값으로 나온다(실명·user_id 없음). 내 위치(rank)는 호출한 본인 값만 담는다.
-- 퀴즈 정답률 순위는 없음(D-23). 동점은 같은 순위, 한 보드에 최대 10줄.
create or replace function public.board_all()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_all jsonb;
  v_me record;
  v_pub int;
  v_streak jsonb; v_attend jsonb; v_stars jsonb; v_week jsonb;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'nick', p.nickname,
           'pub', (p.show_on_board and p.nickname is not null),
           'stars', (x.s ->> 'stars')::int,
           'streak', (x.s ->> 'streak')::int,
           'attend', (x.s ->> 'attend_days')::int,
           'wk', (x.s ->> 'week_full')::boolean)), '[]'::jsonb)
    into v_all
    from public.profiles p
    cross join lateral (select public.reward_stats(p.id) as s) x
    where (p.show_on_board and p.nickname is not null) or p.id = v_uid;

  select count(*)::int into v_pub from jsonb_to_recordset(v_all) as t(id uuid, pub boolean) where t.pub;

  select * into v_me from jsonb_to_recordset(v_all) as t(id uuid, nick text, pub boolean, stars int, streak int, attend int, wk boolean) where t.id = v_uid;

  select coalesce(jsonb_agg(jsonb_build_object('rank', r, 'nick', nick, 'stars', stars, 'value', streak, 'me', id = v_uid) order by rn), '[]'::jsonb) into v_streak
    from (select t.*, rank() over (order by t.streak desc) r, row_number() over (order by t.streak desc, t.stars desc, t.nick) rn
            from jsonb_to_recordset(v_all) as t(id uuid, nick text, pub boolean, stars int, streak int, attend int, wk boolean) where t.pub and t.streak > 0) q
    where rn <= 10;
  select coalesce(jsonb_agg(jsonb_build_object('rank', r, 'nick', nick, 'stars', stars, 'value', attend, 'me', id = v_uid) order by rn), '[]'::jsonb) into v_attend
    from (select t.*, rank() over (order by t.attend desc) r, row_number() over (order by t.attend desc, t.stars desc, t.nick) rn
            from jsonb_to_recordset(v_all) as t(id uuid, nick text, pub boolean, stars int, streak int, attend int, wk boolean) where t.pub and t.attend > 0) q
    where rn <= 10;
  select coalesce(jsonb_agg(jsonb_build_object('rank', r, 'nick', nick, 'stars', stars, 'value', stars, 'me', id = v_uid) order by rn), '[]'::jsonb) into v_stars
    from (select t.*, rank() over (order by t.stars desc) r, row_number() over (order by t.stars desc, t.nick) rn
            from jsonb_to_recordset(v_all) as t(id uuid, nick text, pub boolean, stars int, streak int, attend int, wk boolean) where t.pub and t.stars > 0) q
    where rn <= 10;
  select coalesce(jsonb_agg(jsonb_build_object('nick', nick, 'stars', stars, 'me', id = v_uid) order by nick), '[]'::jsonb) into v_week
    from (select t.* from jsonb_to_recordset(v_all) as t(id uuid, nick text, pub boolean, stars int, streak int, attend int, wk boolean) where t.pub and t.wk order by t.nick limit 30) q;

  return jsonb_build_object(
    'streak', v_streak, 'attend', v_attend, 'stars', v_stars, 'week', v_week,
    'participants', v_pub,
    'me', jsonb_build_object(
      'on_board', coalesce(v_me.pub, false),
      'week_full', coalesce(v_me.wk, false),
      'streak', coalesce(v_me.streak, 0), 'attend', coalesce(v_me.attend, 0), 'stars', coalesce(v_me.stars, 0),
      -- 내 값이 0 이면 순위 없음(null). 공개를 꺼 둔 사람은 "공개한 사람들 사이에서 몇 위쯤인지"만 본인에게 보인다.
      'rank_streak', case when coalesce(v_me.streak, 0) > 0 then 1 + (select count(*) from jsonb_to_recordset(v_all) as t(id uuid, pub boolean, streak int) where t.pub and t.id <> v_uid and t.streak > v_me.streak) end,
      'rank_attend', case when coalesce(v_me.attend, 0) > 0 then 1 + (select count(*) from jsonb_to_recordset(v_all) as t(id uuid, pub boolean, attend int) where t.pub and t.id <> v_uid and t.attend > v_me.attend) end,
      'rank_stars', case when coalesce(v_me.stars, 0) > 0 then 1 + (select count(*) from jsonb_to_recordset(v_all) as t(id uuid, pub boolean, stars int) where t.pub and t.id <> v_uid and t.stars > v_me.stars) end));
end;
$$;

-- 실행 권한: 로그인한 사용자만. 계산용 내부 함수는 앱에서 못 부른다.
revoke all on function public.reward_is_school_day(date, date[]) from public, anon, authenticated;
revoke all on function public.reward_calc(date[], int, int, date, date[]) from public, anon, authenticated;
revoke all on function public.reward_stats(uuid) from public, anon, authenticated;
revoke all on function public.my_reward_state() from public, anon;
revoke all on function public.spend_stars(text) from public, anon;
revoke all on function public.board_all() from public, anon;
grant execute on function public.my_reward_state() to authenticated;
grant execute on function public.spend_stars(text) to authenticated;
grant execute on function public.board_all() to authenticated;

-- 별 서재: 주 1편 공개(D-33)와 가격 통일
--  · star_items 에 공개일(release_on)을 둔다. 공개일 전에는 서버가 열람(별 차감)을 거부한다(status = 'not_yet').
--  · 이미 연 글은 공개일과 상관없이 계속 열 수 있다(지난 글을 놓치지 않게).
--  · my_reward_state 가 'today'(한국 날짜)와 'released'(지금 공개된 항목 id)를 함께 돌려준다.
--  · 먼저 2026-12-03-board-stars.sql 이 적용되어 있어야 한다. 여러 번 실행해도 안전하다.
-- 주의: 글 본문은 아직 화면 코드(assets/library-config.js)에 들어 있어 "공개일"은 별 차감과 목록 노출만 막는다(O-11).

alter table public.star_items add column if not exists release_on date not null default date '2000-01-01';

-- 항목·가격·공개일(매주 월요일). assets/library-config.js 의 items 와 id·cost·release 가 같아야 한다(check-rewards-parity.js 가 비교).
insert into public.star_items (id, title, cost, release_on) values
  ('sample-quote-1', '샘플 글귀 1', 3, date '2026-11-30'),
  ('sample-quote-2', '샘플 글귀 2', 3, date '2026-12-07'),
  ('sample-essay-1', '샘플 산문 1', 3, date '2026-12-14')
on conflict (id) do update set title = excluded.title, cost = excluded.cost, release_on = excluded.release_on, active = true;

create or replace function public.my_reward_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_s jsonb;
  v_spent int;
  v_opened jsonb;
  v_released jsonb;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  v_s := public.reward_stats(v_uid);
  select coalesce(sum(cost), 0)::int, coalesce(jsonb_agg(item_id order by created_at), '[]'::jsonb)
    into v_spent, v_opened from public.star_spends where user_id = v_uid;
  select coalesce(jsonb_agg(i.id order by i.release_on, i.id), '[]'::jsonb)
    into v_released from public.star_items i where i.active and i.release_on <= v_today;
  return v_s || jsonb_build_object(
    'spent', v_spent,
    'available', (v_s ->> 'stars')::int - v_spent,
    'opened', v_opened,
    'today', v_today,
    'released', v_released,
    'show_on_board', coalesce((select p.show_on_board from public.profiles p where p.id = v_uid), false));
end;
$$;

-- status: opened · already(이미 열었음, 차감 없음) · insufficient(별 부족) · not_yet(아직 공개 전) · unknown_item
create or replace function public.spend_stars(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_cost int;
  v_release date;
  v_earned int;
  v_spent int;
  v_status text;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select i.cost, i.release_on into v_cost, v_release from public.star_items i where i.id = p_item and i.active;
  if not found then
    return jsonb_build_object('status', 'unknown_item');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('dz-stars:' || v_uid::text, 0));

  v_earned := (public.reward_stats(v_uid) ->> 'stars')::int;
  select coalesce(sum(cost), 0)::int into v_spent from public.star_spends where user_id = v_uid;

  if exists (select 1 from public.star_spends where user_id = v_uid and item_id = p_item) then
    v_status := 'already';
  elsif v_release > v_today then
    v_status := 'not_yet';
  elsif v_earned - v_spent < v_cost then
    v_status := 'insufficient';
  else
    insert into public.star_spends (user_id, item_id, cost) values (v_uid, p_item, v_cost);
    v_spent := v_spent + v_cost;
    v_status := 'opened';
  end if;
  return jsonb_build_object('status', v_status, 'cost', v_cost, 'earned', v_earned, 'spent', v_spent, 'available', v_earned - v_spent);
end;
$$;

revoke all on function public.my_reward_state() from public, anon;
revoke all on function public.spend_stars(text) from public, anon;
grant execute on function public.my_reward_state() to authenticated;
grant execute on function public.spend_stars(text) to authenticated;

-- 별 서재 검토용 샘플 교체(D-33): 임시 샘플 3개를 지우고 근대 산문 2편·논어 1구절로 바꾼다.
--  · 먼저 2026-12-04-library-weekly.sql 이 적용되어 있어야 한다. 여러 번 실행해도 안전하다.
--  · 옛 샘플(sample-*)을 열어 쓴 별 기록(star_spends)도 함께 지운다 → 그때 쓴 별은 사용 가능 별로 돌아온다.
--  · 새 항목의 id·가격·공개일은 assets/library-config.js 와 같아야 한다(check-rewards-parity.js 가 비교).
--    검토용이라 공개일을 모두 같은 날(11-30)로 두었다. 실제 운영 때는 주마다 월요일로 나눈다.

delete from public.star_spends where item_id in ('sample-quote-1', 'sample-quote-2', 'sample-essay-1');
delete from public.star_items  where id      in ('sample-quote-1', 'sample-quote-2', 'sample-essay-1');

insert into public.star_items (id, title, cost, release_on) values
  ('zzq-congcong', '朱自清《匆匆》', 3, date '2026-11-30'),
  ('zzq-beiying', '朱自清《背影》(발췌)', 3, date '2026-11-30'),
  ('lunyu-7-21', '《论语》 三人行，必有我师', 3, date '2026-11-30')
on conflict (id) do update set title = excluded.title, cost = excluded.cost, release_on = excluded.release_on, active = true;
