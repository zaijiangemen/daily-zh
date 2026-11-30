#!/usr/bin/env node
/*
 * 과정 전체 검수 (프로젝트 루트에서 실행)
 *   node tools/qa/check-course.js beginner
 *   node tools/qa/check-course.js intermediate
 * 확인: Day 연속성·주차, 코너 데이터 개수, 단어/명대사/중단어 중복, 형식, 사전 누락, 문장 병음 vs 사전 병음
 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const level = process.argv[2] || 'beginner';
const ctx = { window: {} }; vm.createContext(ctx);
const html = fs.readFileSync('index.html', 'utf8');
for (const m of html.matchAll(/src="data\/([^"]+)"/g)) if (fs.existsSync('data/' + m[1])) vm.runInContext(fs.readFileSync('data/' + m[1], 'utf8'), ctx, { filename: m[1] });
const C = ctx.window.DAILY_ZH, DD = require(path.resolve('lib/dict.js')), D = DD.build(C);
const lvOf = x => x.level || 'beginner';
const L = C.lessons[level] || [];
const N = L.length;
const isMid = level !== 'beginner';
console.log('lessons', N, 'days ok', L.every((l, i) => l.day === i + 1));

const kinds = isMid ? ['stories', 'lines', 'idioms', 'buzz'] : ['stories', 'hanzi', 'buzz'];
kinds.forEach(k => {
  const d = (C.daily[k] || []).filter(x => lvOf(x) === level).map(x => x.day).sort((a, b) => a - b);
  console.log(k, d.length, d.join(',') === Array.from({ length: N }, (_, i) => i + 1).join(',') ? 'ok' : 'MISSING/EXTRA');
});
const wk = {}; L.forEach(l => (wk[l.week] = wk[l.week] || []).push(l.day));
console.log('weeks', Object.keys(wk).length);

// 단어 중복 (모든 레벨 대비)
const seen = {}, dups = [];
Object.entries(C.lessons).forEach(([lv, arr]) => { if (lv !== level) arr.forEach(l => l.vocab.forEach(v => { seen[v.zh] = seen[v.zh] || lv[0] + l.day; })); });
L.forEach(l => l.vocab.forEach(v => { if (seen[v.zh]) dups.push(v.zh + ' ' + seen[v.zh] + '/' + level[0] + l.day); else seen[v.zh] = level[0] + l.day; }));
console.log('dup vocab', dups.length, dups.join(', '));

// 명대사·중단어 중복
const norm = s => s.replace(/[，。！？、,.!?…\s“”"]/g, '');
const ln = (C.daily.lines || []).filter(x => lvOf(x) === level).sort((a, b) => a.day - b.day);
const ls = {}, ld = [];
ln.forEach(x => { const k = norm(x.zh); if (ls[k]) ld.push('D' + x.day + ' (=D' + ls[k] + ')'); else ls[k] = x.day; });
if (isMid) {
  const src = {}; ln.forEach(x => (src[x.source.zh] = src[x.source.zh] || []).push(x.day));
  console.log('dup lines', ld.length, ld.join(' '));
  console.log('sources used >1:', Object.entries(src).filter(e => e[1].length > 1).map(e => e[0] + ':' + e[1].join('/')).join(' | '));
}
const bs = {}, bd = [];
(C.daily.buzz || []).slice().sort((a, b) => (lvOf(a) > lvOf(b) ? 1 : -1) || a.day - b.day).forEach(x => { const k = norm(x.zh); if (bs[k]) bd.push(lvOf(x)[0] + x.day + ' ' + x.zh + ' (=' + bs[k] + ')'); else bs[k] = lvOf(x)[0] + x.day; });
ln.forEach(x => { if (bs[norm(x.zh)]) bd.push('line D' + x.day + ' = buzz ' + bs[norm(x.zh)]); });
console.log('dup buzz', bd.join(', ') || 'none');

// 형식
const nVocab = isMid ? 10 : 8, nQuiz = isMid ? 4 : 3, bad = [];
L.forEach(l => {
  if (l.vocab.length !== nVocab) bad.push(l.day + 'v'); if (l.quiz.length !== nQuiz) bad.push(l.day + 'q');
  l.quiz.forEach(q => { if (!(q.answer >= 0 && q.answer < q.options.length)) bad.push(l.day + 'ans'); });
  if (isMid && !l.reading) bad.push(l.day + 'reading');
});
console.log('schema', bad.join(',') || 'ok');

// 사전 누락
const unk = {};
const chk = (s, w) => D.segment(s || '').forEach(x => { if (x.han && !x.w) unk[x.t] = unk[x.t] || w; });
L.forEach(l => {
  l.dialogue.lines.forEach(x => chk(x.zh, 'D' + l.day));
  l.points.forEach(p => (p.examples || []).forEach(e => chk(e.zh, 'D' + l.day)));
  if (l.reading) chk(l.reading.zh, 'R' + l.day);
});
['lines', 'idioms', 'buzz'].forEach(k => (C.daily[k] || []).filter(x => lvOf(x) === level).forEach(x => {
  if (k === 'lines') chk(x.zh, 'L' + x.day); if (x.use) chk(x.use.zh, k + x.day); if (x.ex) chk(x.ex.zh, k + x.day);
}));
console.log('unknown', JSON.stringify(unk));

// 문장 병음 vs 사전 병음 (성조 제외 비교 — 다음자(地·得·了·还)와 분절 오차는 참고용)
const base = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü/g, 'v');
const pe = [];
L.forEach(l => l.dialogue.lines.concat(...l.points.map(p => p.examples || []), l.reading ? [l.reading] : []).forEach(x => {
  const chars = [...x.zh].filter(c => DD.HAN.test(c) && c !== '儿'), syl = DD.syllables(x.py);
  if (chars.length !== syl.length) return;
  let k = 0;
  D.segment(x.zh).forEach(t => {
    if (!t.han) return;
    const n = [...t.t].filter(c => c !== '儿').length, got = syl.slice(k, k + n).join(''); k += n;
    if (!t.w) return;
    const exp = DD.syllables(t.w.py).join('');
    if (base(got) !== base(exp)) pe.push('D' + l.day + ' ' + t.t + ' 문장:' + got + ' 사전:' + exp);
  });
}));
console.log('pinyin notes', pe.length); pe.slice(0, 40).forEach(x => console.log('  ', x));
const S = require(path.resolve('lib/shared.js'));
const dts = S.sendDates(C.schedule, N); console.log('send', dts[0], '~', dts[N - 1]);
