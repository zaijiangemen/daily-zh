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
