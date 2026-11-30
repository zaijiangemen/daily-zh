#!/usr/bin/env node
/*
 * 병렬 작성으로 생긴 “오늘의 단어” 중복을 정리 (프로젝트 루트에서 실행)
 *   node tools/qa/dedupe-vocab.js intermediate          → 계획만 출력 (tools/qa/dedupe-plan.json)
 *   node tools/qa/dedupe-vocab.js intermediate --apply  → data/<level>-*.js 에 적용
 * 규칙: 먼저 나온 Day는 그대로 두고, 뒤 Day의 중복 단어를 그날 대화·예문·읽기에 실제로 나온
 *       “보충 사전” 단어(2~4글자, 이름·허사 제외) 중 하나로 바꿉니다.
 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const level = process.argv[2] || 'intermediate', apply = process.argv.includes('--apply');
const ctx = { window: {} }; vm.createContext(ctx);
const html = fs.readFileSync('index.html', 'utf8');
for (const m of html.matchAll(/src="data\/([^"]+)"/g)) if (fs.existsSync('data/' + m[1])) vm.runInContext(fs.readFileSync('data/' + m[1], 'utf8'), ctx);
const C = ctx.window.DAILY_ZH, DD = require(path.resolve('lib/dict.js')), D = DD.build(C);
const STOP = new Set('一下 这些 那些 这个 那个 不太 怎么 什么 我们 他们 你们 咱们 一点 一些 经理 这样 那样 这么 那么 时候 的话 现在 这里 那里 这儿 那儿 怎么办 为什么 怎么样 一个 两个 没有 可以 不是 还是 就是 但是 所以 因为 如果 虽然 已经 知道 觉得 今天 明天 昨天 上周 下周 一起 大家 自己 这次 上次 下次 一样 真的 不错 非常 我的 你的 他的 她的'.split(' '));
const vocab = new Set(); Object.values(C.lessons).forEach(a => a.forEach(l => l.vocab.forEach(v => vocab.add(v.zh))));
const idioms = new Set((C.daily.idioms || []).map(i => i.zh));
const seen = new Set();
Object.entries(C.lessons).forEach(([lv, arr]) => { if (lv !== level) arr.forEach(l => l.vocab.forEach(v => seen.add(v.zh))); });
const plan = {}, used = new Set(); let left = 0;
(C.lessons[level] || []).forEach(l => {
  const txt = l.dialogue.lines.map(x => x.zh).concat(...l.points.map(p => (p.examples || []).map(e => e.zh)), l.reading ? [l.reading.zh] : []);
  const cands = [];
  txt.forEach(s => D.segment(s).forEach(t => {
    const w = t.w;
    if (w && w.src === '보충 사전' && !vocab.has(t.t) && !used.has(t.t) && !idioms.has(t.t) && !STOP.has(t.t) &&
        [...t.t].length >= 2 && [...t.t].length <= 4 && !/[0-9A-Za-z]/.test(t.t) && !/^[A-Z]/.test(w.py) &&
        DD.syllables(w.py).length === [...t.t].length && !/이름|예시|성씨|호칭|사장님/.test(w.ko) && !cands.find(c => c.zh === t.t)) cands.push(w);
  }));
  l.vocab.forEach(v => {
    if (seen.has(v.zh)) {
      const c = cands.shift();
      if (c) { (plan[l.day] = plan[l.day] || []).push([v.zh, c.zh, c.py, c.ko]); used.add(c.zh); vocab.add(c.zh); }
      else { left++; console.log('  수동 처리 필요: Day ' + l.day + ' ' + v.zh); }
    } else seen.add(v.zh);
  });
});
fs.writeFileSync('tools/qa/dedupe-plan.json', JSON.stringify(plan, null, 1));
console.log('replacements', Object.values(plan).reduce((a, b) => a + b.length, 0), 'unresolved', left, '→ tools/qa/dedupe-plan.json');
if (!apply) process.exit(0);

const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let n = 0;
fs.readdirSync('data').filter(f => f.startsWith(level + '-')).forEach(f => {
  let s = fs.readFileSync('data/' + f, 'utf8');
  for (const d of Object.keys(plan)) {
    const m = new RegExp('day: *' + d + ', *week').exec(s); if (!m) continue;
    const st = s.indexOf('[', s.indexOf('vocab:', m.index)); let dep = 0, en = st;
    for (; en < s.length; en++) { if (s[en] === '[') dep++; else if (s[en] === ']') { dep--; if (!dep) break; } }
    let b = s.slice(st, en + 1);
    for (const [old, zh, py, ko] of plan[d]) {
      const re = new RegExp("[{] *zh: *['\"]" + reEsc(old) + "['\"][^}]*[}]");
      if (re.test(b)) { b = b.replace(re, "{ zh: '" + q(zh) + "', py: '" + q(py) + "', ko: '" + q(ko) + "' }"); n++; }
    }
    s = s.slice(0, st) + b + s.slice(en + 1);
  }
  fs.writeFileSync('data/' + f, s);
});
console.log('applied', n);
