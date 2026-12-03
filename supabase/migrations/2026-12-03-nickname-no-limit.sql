-- 닉네임 변경 횟수 제한 폐지 (2026-12-03, 사용자 결정) — 2026-12-03-nickname.sql 을 먼저 적용한 DB에 한 번 실행합니다. 다시 실행해도 안전합니다.
-- 닉네임은 언제든 바꿀 수 있습니다(2~12자·중복 불가는 그대로). 변경 시각만 서버가 기록합니다.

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
