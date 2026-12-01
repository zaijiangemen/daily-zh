#!/usr/bin/env node
/*
 * 작성 에이전트가 자기 파일을 검증할 때 쓰는 스크립트 (프로젝트 루트에서 실행)
 *   node tools/qa/verify-writer.js <level> <file.js> <fromDay> <toDay>
 *   예) node tools/qa/verify-writer.js intermediate intermediate-3.js 21 30
 * 확인: 레슨 수, 단어 중복(다른 모든 레슨 대비), 형식, 사전에 없는 글자, 읽기 길이(중급)
 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const [level, file, A, B] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
if (!level || !file || !A || !B) { console.error('usage: verify-writer.js <level> <file.js> <from> <to>'); process.exit(1); }

const ctx = { window: {} }; vm.createContext(ctx);
const html = fs.readFileSync('index.html', 'utf8');
const order = [...html.matchAll(/src="data\/([^"]+)"/g)].map(m => m[1]).filter(f => fs.existsSync('data/' + f));
if (!order.includes(file)) order.push(file);
for (const f of order) vm.runInContext(fs.readFileSync('data/' + f, 'utf8'), ctx, { filename: f });
const C = ctx.window.DAILY_ZH;
const D = require(path.resolve('lib/dict.js')).build(C);
const isMid = level !== 'beginner';
const mine = (C.lessons[level] || []).filter(l => l.day >= A && l.day <= B);
console.log('lessons', mine.length);

const other = new Set();
Object.entries(C.lessons).forEach(([lv, arr]) => arr.forEach(l => { if (!(lv === level && l.day >= A && l.day <= B)) l.vocab.forEach(v => other.add(v.zh)); }));
const dup = [];
mine.forEach(l => l.vocab.forEach(v => { if (other.has(v.zh)) dup.push(l.day + ':' + v.zh); other.add(v.zh); }));
console.log('dup vocab', dup.join(' ') || 'none');

const unk = new Set();
const chk = s => D.segment(s || '').forEach(x => { if (x.han && !x.w) unk.add(x.t); });
const bad = [];
const nVocab = isMid ? 10 : 8, nQuiz = isMid ? 4 : 3;
mine.forEach(L => {
  L.dialogue.lines.forEach(l => chk(l.zh));
  L.points.forEach(p => (p.examples || []).forEach(e => chk(e.zh)));
  if (L.vocab.length !== nVocab) bad.push(L.day + ' vocab ' + L.vocab.length);
  if (L.quiz.length !== nQuiz) bad.push(L.day + ' quiz ' + L.quiz.length);
  L.quiz.forEach(q => { if (!(q.answer >= 0 && q.answer < q.options.length)) bad.push(L.day + ' answer'); });
  if (isMid) {
    if (!L.reading) bad.push(L.day + ' reading missing');
    else {
      chk(L.reading.zh);
      const n = [...L.reading.zh].filter(c => /[㐀-鿿]/.test(c)).length;
      var rng = level === 'intermediate' ? [100, 190] : [180, 310]; // 고급·비즈니스는 더 긴 읽기
      if (n < rng[0] || n > rng[1]) bad.push(L.day + ' reading ' + n);
    }
  }
});
const kinds = isMid ? ['stories', 'lines', 'idioms', 'buzz'] : ['stories', 'hanzi', 'buzz'];
kinds.forEach(k => {
  const e = (C.daily[k] || []).filter(x => (x.level || 'beginner') === level && x.day >= A && x.day <= B);
  if (e.length !== B - A + 1) bad.push(k + ' ' + e.length);
  e.forEach(x => { if (k !== 'stories' && k !== 'hanzi') chk(x.zh); if (x.use) chk(x.use.zh); if (x.ex) chk(x.ex.zh); });
});
console.log('schema', bad.join(', ') || 'ok');
console.log('unknown:', [...unk].join(' '));
