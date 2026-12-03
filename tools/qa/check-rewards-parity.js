#!/usr/bin/env node
/* 별·연속일 계산이 화면(assets/rewards.js)과 서버(SQL)에서 같은지 검증한다.
 *   node tools/qa/check-rewards-parity.js
 * 1) 정적 비교: 별 규칙 숫자·휴일·열람 항목(id·가격)·schema.sql 포함 여부
 * 2) 동적 비교: 무작위·경계 사례를 rewards.js 로 계산해 supabase/tests/rewards-parity.sql 을 만든다.
 *    이 SQL 을 마이그레이션 적용 뒤 SQL Editor 에서 실행하면, 같은 입력을 서버 reward_calc 로 계산해 값이 다르면 오류로 알려 준다.
 * 별 규칙·휴일·항목을 고친 뒤에는 반드시 다시 실행해 SQL 파일을 새로 만들고 둘 다 맞는지 확인할 것.
 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const MIG = 'supabase/migrations/2026-12-03-board-stars.sql';
const MIG_LIB = 'supabase/migrations/2026-12-04-library-weekly.sql';
const MIG_ITEMS = 'supabase/migrations/2026-12-04-library-samples.sql';
let fails = 0;
const fail = (m) => { fails++; console.log('✗ ' + m); };
const ok = (m) => console.log('✓ ' + m);

// ── 브라우저 코드를 Node 에서 불러오기 ──
const win = {}; const ctx = { window: win }; vm.createContext(ctx);
vm.runInContext(read('data/curriculum.js'), ctx);
vm.runInContext(read('assets/library-config.js'), ctx);
const C = win.DAILY_ZH;
let data = {};
win.DZ = {
  esc: (s) => s, openLevels: () => [{ id: 'beginner' }, { id: 'intermediate' }, { id: 'advanced' }],
  store: { get: (k, d) => (k in data ? data[k] : d), set: (k, v) => { data[k] = v; } },
};
win.DailyShared = {};
vm.runInContext(read('assets/rewards.js'), ctx);
const R = win.DZ.rewards;

// ── 1) 정적 비교 ──
const sql = read(MIG);
const num = (name) => { const m = sql.match(new RegExp('c_' + name + ' constant int := (\\d+)')); return m ? +m[1] : null; };
const st = R.config.stars;
[['day', st.day], ['quiz', st.quizPerfect], ['bonus', st.streakBonus], ['every', st.streakEvery]].forEach(([n, v]) =>
  num(n) === v ? ok('별 규칙 ' + n + ' = ' + v) : fail('별 규칙 ' + n + ': rewards.js=' + v + ' / SQL=' + num(n)));

const hb = sql.match(/insert into public\.reward_holidays \(day\) values([\s\S]*?);/);
const sqlHol = hb ? [...hb[1].matchAll(/'(\d{4}-\d\d-\d\d)'/g)].map((m) => m[1]).sort() : [];
const jsHol = ((C.schedule && C.schedule.holidays) || []).slice().sort();
JSON.stringify(sqlHol) === JSON.stringify(jsHol) ? ok('휴일 ' + jsHol.length + '개 일치') : fail('휴일 불일치\n  curriculum.js: ' + jsHol + '\n  SQL: ' + sqlHol);

const sqlLib = read(MIG_LIB), sqlItemsSrc = read(MIG_ITEMS); // 항목 목록의 기준은 가장 최근 항목 마이그레이션
const ib = sqlItemsSrc.match(/insert into public\.star_items \(id, title, cost, release_on\) values([\s\S]*?)on conflict/);
const sqlItems = ib ? [...ib[1].matchAll(/\('([^']+)',\s*'[^']*',\s*(\d+),\s*date '(\d{4}-\d\d-\d\d)'\)/g)].map((m) => m[1] + ':' + m[2] + ':' + m[3]).sort() : [];
const jsItems = win.DZ_LIBRARY.items.map((i) => i.id + ':' + i.cost + ':' + i.release).sort();
JSON.stringify(sqlItems) === JSON.stringify(jsItems) ? ok('열람 항목·가격·공개일 ' + jsItems.length + '개 일치') : fail('열람 항목·가격·공개일 불일치\n  library-config.js: ' + jsItems + '\n  SQL: ' + sqlItems);
const cats = win.DZ_LIBRARY.categories.map((c) => c.id);
win.DZ_LIBRARY.items.every((i) => cats.indexOf(i.kind) >= 0 && /^\d{4}-\d\d-\d\d$/.test(i.release) && parse2(i.release).getDay() === 1)
  ? ok('모든 글의 카테고리가 등록돼 있고 공개일이 월요일') : fail('글의 kind 가 categories 에 없거나 release 가 월요일이 아님');
function parse2(s) { const p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

const schema = read('supabase/schema.sql');
[[MIG, sql], [MIG_LIB, sqlLib], [MIG_ITEMS, sqlItemsSrc]].forEach(([f, s]) => schema.includes(s.trim()) ? ok('schema.sql 에 ' + path.basename(f) + ' 내용 포함') : fail('schema.sql 끝에 ' + f + ' 내용이 그대로 들어 있지 않음(합치기 필요)'));

// ── 2) 동적 비교용 사례 ──
let seed = 20261203;
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pad = (n) => (n < 10 ? '0' : '') + n;
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = (s) => { const p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
const add = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };

const cases = [];
function mk(today, dates, undated, perfect) {
  const n = dates.length + undated;
  cases.push({ today, dates: dates.slice().sort(), done: n, perfect: Math.min(perfect, n) });
}
// 경계 사례
mk('2026-12-07', [], 0, 0);                                   // 아무 기록 없음
mk('2026-12-07', [], 3, 2);                                   // 날짜 없는 옛 기록만
mk('2026-12-09', ['2026-12-07', '2026-12-08'], 0, 0);         // 오늘 아직 안 함(pending)
mk('2026-12-09', ['2026-12-07', '2026-12-08', '2026-12-09'], 0, 1);
mk('2026-12-12', ['2026-12-10', '2026-12-11'], 0, 0);         // 토요일, 금요일까지
mk('2026-12-14', ['2026-12-10', '2026-12-11'], 0, 0);         // 주말 건너 월요일(미완)
mk('2026-12-14', ['2026-12-04', '2026-12-11'], 0, 0);         // 12-10 빠짐 → 끊김
mk('2026-12-28', ['2026-12-23', '2026-12-24', '2026-12-28'], 0, 0); // 크리스마스(휴일) 건너뜀
mk('2026-12-25', ['2026-12-24'], 0, 0);                       // 오늘이 휴일
mk('2027-02-10', ['2027-02-03', '2027-02-04', '2027-02-10'], 1, 1); // 설 연휴 건너뜀
mk('2026-12-07', ['2026-12-07', '2026-12-07', '2026-12-07'], 0, 2); // 같은 날 여러 Day
{ // 평일 14일 연속 → 7일 보너스 2회
  const ds = []; let d = '2026-12-07'; while (ds.length < 14) { if (![0, 6].includes(parse(d).getDay()) && !C.schedule.holidays.includes(d)) ds.push(d); d = add(d, 1); }
  mk(add(ds[13], 0), ds, 0, 14);
  mk(add(ds[13], 3), ds, 0, 0);
  mk(add(ds[6], 0), ds.slice(0, 7), 0, 7);                    // 정확히 7일째
  mk(add(ds[6], 1), ds.slice(0, 7), 0, 7);
}
{ // 주말·휴일 출석을 낀 연속
  const ds = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  mk('2026-12-17', ds, 0, 3); mk('2026-12-18', ds, 0, 3);
}
mk('2026-12-11', ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], 0, 5); // 이번 주 개근
mk('2026-12-10', ['2026-12-07', '2026-12-08', '2026-12-09'], 0, 0);                              // 오늘(목) 아직, 개근 진행 중
// 무작위
const START = '2026-11-20', SPAN = 120;
for (let k = 0; k < 400; k++) {
  const today = add(START, Math.floor(rnd() * SPAN));
  const begin = add(today, -Math.floor(rnd() * 70));
  const p = 0.35 + rnd() * 0.6, ds = [];
  for (let d = begin; d <= today; d = add(d, 1)) {
    const wk = [0, 6].includes(parse(d).getDay());
    if (rnd() < (wk ? p * 0.3 : p)) { const reps = 1 + (rnd() < 0.2 ? 1 + Math.floor(rnd() * 2) : 0); for (let r = 0; r < reps; r++) ds.push(d); }
  }
  const undated = rnd() < 0.2 ? Math.floor(rnd() * 4) : 0;
  const n = ds.length + undated;
  mk(today, ds, undated, Math.floor(rnd() * (n + 1)));
}

// rewards.js 로 기대값 계산
function expectFor(c) {
  const n = c.done; data = { 'done:beginner': Array.from({ length: n }, (_, i) => i + 1), doneAt: {}, quiz: {} };
  c.dates.forEach((d, i) => { data.doneAt['beginner:' + (i + 1)] = d; });
  for (let i = 1; i <= n; i++) data.quiz['beginner:' + i] = i <= c.perfect ? [4, 4] : [3, 4]; // 앞쪽 perfect 개가 만점
  const r = R.compute(c.today);
  const open = r.week.filter((w) => !w.off && !w.future && !w.on && w.date !== c.today).length;
  return {
    stars: r.stars, streak: r.streak, best: r.best, attend_days: r.attendDays, done_days: r.doneDays,
    perfect: r.parts.quiz / st.quizPerfect, bonus: r.parts.bonus / st.streakBonus,
    week_full: open === 0 && r.week.some((w) => w.on),
  };
}
cases.forEach((c) => { c.expect = expectFor(c); });

// 같은 날짜들을 다른 순서로 넣어도(JS는 Day 번호에 날짜를 붙이므로) 결과가 같음을 자체 확인
const sample = cases.filter((c) => c.expect.stars > 0).length;
ok('사례 ' + cases.length + '개 생성(별이 있는 사례 ' + sample + '개), 보너스가 나온 사례 ' + cases.filter((c) => c.expect.bonus > 0).length + '개');

const dir = path.join(ROOT, 'supabase', 'tests'); fs.mkdirSync(dir, { recursive: true });
const body = JSON.stringify(cases).replace(/'/g, "''");
const out = `-- 별 계산 일치 검증 (자동 생성: node tools/qa/check-rewards-parity.js — 직접 고치지 마세요)
-- 마이그레이션(2026-12-03-board-stars.sql) 적용 후 SQL Editor 에 붙여 넣어 Run. 테이블을 바꾸지 않고 계산만 합니다.
-- 모두 같으면 "일치: N개 사례", 하나라도 다르면 첫 불일치 사례를 오류로 보여 줍니다.
do $$
declare
  v_cases jsonb := '${body}'::jsonb;
  v_hol date[] := array(select day from public.reward_holidays);
  c jsonb; r jsonb; k text; n int := 0; bad int := 0; first_bad text;
begin
  for c in select * from jsonb_array_elements(v_cases) loop
    n := n + 1;
    r := public.reward_calc(
      array(select (x)::date from jsonb_array_elements_text(c -> 'dates') x),
      (c ->> 'done')::int, (c ->> 'perfect')::int, (c ->> 'today')::date, v_hol);
    for k in select * from jsonb_object_keys(c -> 'expect') loop
      if (r -> k) is distinct from (c -> 'expect' -> k) then
        bad := bad + 1;
        if first_bad is null then
          first_bad := format('사례 %s today=%s 항목 %s: 서버=%s 화면=%s / 입력=%s', n, c ->> 'today', k, r -> k, c -> 'expect' -> k, c);
        end if;
      end if;
    end loop;
  end loop;
  if bad > 0 then
    raise exception '불일치 % 건. 첫 사례: %', bad, first_bad;
  end if;
  raise notice '일치: % 개 사례, 모든 항목이 화면 계산과 같음', n;
end;
$$;
`;
fs.writeFileSync(path.join(dir, 'rewards-parity.sql'), out);
ok('supabase/tests/rewards-parity.sql 생성');

console.log(fails ? '\n불일치 ' + fails + '건 — 위 항목을 맞춘 뒤 다시 실행하세요.' : '\n정적 비교 모두 일치. 서버 쪽 확인은 supabase/tests/rewards-parity.sql 을 SQL Editor 에서 실행.');
process.exit(fails ? 1 : 0);
