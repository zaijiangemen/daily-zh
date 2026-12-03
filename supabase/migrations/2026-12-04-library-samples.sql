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
