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
