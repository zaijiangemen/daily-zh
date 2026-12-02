#!/usr/bin/env node
/*
 * 사람 검수(중국어 담당자)용 자료 만들기 (프로젝트 루트에서 실행)
 *   node tools/qa/make-review.js          → review/*.md + review/검수자료.html
 *   node tools/qa/make-review.js --pdf    → 위 + review/검수자료.pdf (Edge/Chrome 헤드리스 인쇄)
 * 입력: data/*.js(index.html 순서), 검수-필요-명대사.md(우선 확인 목록)
 * 콘텐츠를 고친 뒤 다시 실행하면 자료도 최신으로 바뀝니다.
 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process');

const ctx = { window: {} }; vm.createContext(ctx);
const html = fs.readFileSync('index.html', 'utf8');
for (const m of html.matchAll(/src="data\/([^"]+)"/g)) if (fs.existsSync('data/' + m[1])) vm.runInContext(fs.readFileSync('data/' + m[1], 'utf8'), ctx, { filename: m[1] });
const C = ctx.window.DAILY_ZH;
const OUT = 'review';
fs.mkdirSync(OUT, { recursive: true });

const LV = { beginner: '초급', intermediate: '중급', advanced: '고급' };
const lvOf = x => x.level || 'beginner';
const lineOf = (lv, day) => (C.daily.lines || []).find(x => lvOf(x) === lv && x.day === day);
const esc = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const src = s => s ? `${s.zh}${s.year ? ` (${s.year}` : ''}${s.type ? `${s.year ? ', ' : ' ('}${s.type}` : ''}${s.year || s.type ? ')' : ''}` : '';
const today = new Date().toISOString().slice(0, 10);
const JUDGE = '**판정:** ☐ 맞음 ☐ 수정 ☐ 교체 권장 ☐ 모르겠음  \n**의견·수정안:** ______________________________________';

// ── 1. 우선 확인 목록 읽기 (검수-필요-명대사.md) ────────────────────────────
const flagged = []; // {lv, day, kind: 'check'|'note'|'reading', note}
{
  let lv = null;
  for (const raw of fs.readFileSync('검수-필요-명대사.md', 'utf8').split(/\r?\n/)) {
    const t = raw.trim();
    if (t.startsWith('# ')) lv = t.includes('중급') ? 'intermediate' : t.includes('고급') ? 'advanced' : null;
    if (!lv) continue;
    let m = t.match(/^\|\s*(\d+)\s*\|(.*)\|\s*$/);
    if (m) { const cells = m[2].split('|').map(s => s.trim()); flagged.push({ lv, day: +m[1], kind: 'check', note: cells[cells.length - 1] }); continue; }
    m = t.match(/^[->]\s*Day (\d+)\D(.*)$/);
    if (m) flagged.push({ lv, day: +m[1], kind: /읽기 속/.test(t) ? 'reading' : 'note', note: t.replace(/^[->]\s*/, '') });
  }
}
const flagKey = new Set(flagged.filter(f => f.kind !== 'reading').map(f => f.lv + f.day));

// ── 2. 명대사 우선 확인 ────────────────────────────────────────────────
function lineBlock(x, id, note) {
  const o = [];
  o.push(`### ${id} · ${LV[lvOf(x)]} Day ${x.day} — ${x.source ? x.source.zh : ''}`);
  o.push('');
  o.push(`> **${x.zh}**  \n> ${x.py}  \n> ${x.ko}`);
  o.push('');
  o.push(`- 출처: ${src(x.source)}${x.who ? ` · 화자: ${x.who}` : ''}`);
  if (x.context) o.push(`- 장면 설명(학습지에 실린 글): ${x.context}`);
  if (note) o.push(`- **확인할 점:** ${note}`);
  o.push('');
  o.push(JUDGE);
  o.push('');
  return o.join('\n');
}
{
  const o = [`# 1. 명대사 — 우선 확인 (${today} 기준)`, '',
    '작성 과정에서 출처가 하나뿐이었거나, 판본마다 문구가 다르거나, 화자·장면을 확인하지 못한 항목입니다. 원작(자막·대본·원서)과 대조해 주세요.', '',
    '- **A 묶음(확인 필요):** 확신도 중간 이하. 꼭 봐 주세요.',
    '- **B 묶음(참고):** 문구는 두 곳 이상에서 확인했지만 이문(異文)이 있거나 고친 이력이 있는 항목. 시간이 되면 봐 주세요.', ''];
  let n = 0;
  for (const [kind, title] of [['check', 'A 묶음 — 확인 필요'], ['note', 'B 묶음 — 참고']]) {
    o.push(`## ${title}`, '');
    for (const lv of ['intermediate', 'advanced']) for (const f of flagged.filter(f => f.kind === kind && f.lv === lv).sort((a, b) => a.day - b.day)) {
      const x = lineOf(f.lv, f.day);
      const id = 'M-' + String(++n).padStart(2, '0');
      if (!x) { o.push(`### ${id} · ${LV[lv]} Day ${f.day}`, '', `- (데이터에서 찾지 못함) ${f.note}`, ''); continue; }
      o.push(lineBlock(x, id, f.note));
    }
  }
  const rd = flagged.filter(f => f.kind === 'reading');
  if (rd.length) {
    o.push('## C 묶음 — 읽기 본문 속 인용', '');
    for (const f of rd) {
      const L = C.lessons[f.lv][f.day - 1];
      o.push(`### M-${String(++n).padStart(2, '0')} · ${LV[f.lv]} Day ${f.day} 읽기 「${L.reading.title || ''}」`, '', `> ${L.reading.zh}`, '', `- **확인할 점:** ${f.note}`, '', JUDGE, '');
    }
  }
  fs.writeFileSync(path.join(OUT, '1-명대사-우선확인.md'), o.join('\n'));
  console.log('1-명대사-우선확인.md', n, '항목');
}

// ── 3. 명대사 전체 목록 ────────────────────────────────────────────────
{
  const o = [`# 2. 명대사 전체 목록 (${today} 기준)`, '',
    '중급·고급 학습지에 실린 “오늘의 명대사(명문장)” 전체입니다. ★는 1번 문서(우선 확인)에 있는 항목입니다. 훑어보시다 어색한 문구·번역이 있으면 Day 번호와 함께 적어 주세요.', ''];
  for (const lv of ['intermediate', 'advanced']) {
    const arr = (C.daily.lines || []).filter(x => lvOf(x) === lv).sort((a, b) => a.day - b.day);
    o.push(`## ${LV[lv]} (${arr.length}개)`, '', '| Day | 작품 | 대사 | 우리말 뜻 | |', '|---|---|---|---|---|');
    for (const x of arr) o.push(`| ${x.day} | ${esc(src(x.source))} | ${esc(x.zh)} | ${esc(x.ko)} | ${flagKey.has(lv + x.day) ? '★' : ''} |`);
    o.push('');
  }
  fs.writeFileSync(path.join(OUT, '2-명대사-전체.md'), o.join('\n'));
  console.log('2-명대사-전체.md');
}

// ── 4. 레슨 샘플 ─────────────────────────────────────────────────────
const SAMPLES = { beginner: [21, 41], intermediate: [1, 31, 61], advanced: [1, 31, 61] }; // 단계 첫날 위주
const zpk = (e, pre = '- ') => `${pre}${e.zh}  \n  ${e.py}  \n  ${e.ko}`;
function lessonDoc(lv, day, id) {
  const L = C.lessons[lv][day - 1], o = [];
  const pick = k => (C.daily[k] || []).find(x => lvOf(x) === lv && x.day === day);
  o.push(`## ${id} · ${LV[lv]} Day ${day} — ${L.title}`, '', `*${L.weekTitle} · ${L.subtitle || ''}*`, '');
  const st = pick('stories');
  if (st) o.push(`### 오늘의 이야기 — ${st.title}`, '', st.lead || '', '', ...(st.body || []).map(p => p + '\n'), st.fact ? `- 숫자로 보기: **${st.fact.num}** ${st.fact.label}\n` : '');
  o.push('### 공부 — 핵심 문형', '');
  for (const p of L.points || []) { o.push(`**${p.title}** — ${p.desc}`, ''); for (const e of p.examples || []) o.push(zpk(e)); o.push(''); }
  o.push('### 단어', '', '| 단어 | 병음 | 뜻 |', '|---|---|---|', ...L.vocab.map(v => `| ${esc(v.zh)} | ${esc(v.py)} | ${esc(v.ko)} |`), '');
  if (L.dialogue) {
    o.push(`### 대화 — ${L.dialogue.scene || ''}`, '');
    for (const d of L.dialogue.lines) o.push(`- **${d.s}:** ${d.zh}  \n  ${d.py}  \n  ${d.ko}`);
    o.push('');
  }
  if (L.reading) o.push(`### 짧은 읽기 — ${L.reading.title || ''}`, '', L.reading.zh, '', `*${L.reading.py}*`, '', L.reading.ko, '');
  const hz = pick('hanzi');
  if (hz) { o.push(`### 한자 풀이 — ${hz.radical} (${hz.name})`, '', hz.intro || '', ''); for (const w of hz.words || []) o.push(`- ${w.zh} ${w.py} — ${w.ko} (${w.why})`); o.push(''); }
  const id2 = pick('idioms');
  if (id2) o.push(`### 성어·관용어 — ${id2.zh}`, '', `${id2.py} · ${id2.ko}`, '', `- 글자 뜻: ${id2.literal || ''}`, `- 유래: ${id2.origin || ''}`, `- 쓰임: ${id2.usage || ''}`, id2.ex ? zpk(id2.ex, '- 예문: ') : '', '');
  const bz = pick('buzz');
  if (bz) o.push(`### 중단어(유행어) — ${bz.zh}`, '', `${bz.py} · ${bz.ko}`, '', bz.story || '', '', bz.ex ? zpk(bz.ex, '- 예문: ') : '', '');
  const ln = pick('lines');
  if (ln) o.push(`### 명대사 — ${src(ln.source)}`, '', `> **${ln.zh}**  \n> ${ln.py}  \n> ${ln.ko}`, '', ln.use ? zpk(ln.use, '- 활용 예문: ') : '', '');
  o.push('### 퀴즈', '');
  L.quiz.forEach((q, i) => o.push(`${i + 1}. ${q.q}  \n   ${q.options.map((op, j) => (j === q.answer ? `**(${'ABCD'[j]}) ${op} ✔**` : `(${'ABCD'[j]}) ${op}`)).join(' · ')}  \n   해설: ${q.explain || ''}`));
  o.push('');
  if (L.tip) o.push(`### 팁 — ${L.tip.title}`, '', L.tip.body, '');
  if (L.mission) o.push(`### 오늘의 미션`, '', L.mission, '');
  o.push('### 검수 의견', '', '**판정:** ☐ 그대로 좋음 ☐ 조금 손볼 곳 있음 ☐ 많이 고쳐야 함  ', '**고칠 곳(코너·문장·수정안):**', '', '______________________________________', '', '---', '');
  return o.join('\n');
}
{
  const o = [`# 3. 레슨 샘플 (${today} 기준)`, '',
    '레벨마다 단계가 시작되는 날을 골랐습니다(초급 2일 · 중급 3일 · 고급 3일). 하루치 학습지의 모든 코너를 웹 화면과 같은 순서로 옮겼습니다.', '',
    '봐 주실 점: ① 중국어 문장이 자연스러운지(실제로 이렇게 말하는지) ② 병음·성조 ③ 우리말 번역 ④ 문법 설명이 맞는지 ⑤ 이야기·유래 속 사실 정보 ⑥ 퀴즈 정답·해설.', ''];
  let n = 0;
  for (const lv of Object.keys(SAMPLES)) for (const d of SAMPLES[lv]) o.push(lessonDoc(lv, d, 'L-' + ++n));
  fs.writeFileSync(path.join(OUT, '3-레슨-샘플.md'), o.join('\n'));
  console.log('3-레슨-샘플.md', n, 'Day');
}

// ── 5. 한 파일로 묶은 HTML (인쇄·PDF용) ─────────────────────────────────
const inline = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>').replace(/ {2}$/gm, '').replace(/\\\|/g, '|');
function md2html(md) {
  const out = [], lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    let t = lines[i];
    // 줄 끝 두 칸(강제 줄바꿈)으로 이어지는 줄은 한 덩어리로 묶음
    const grab = (re) => { const buf = [t.replace(re, '')]; while (/ {2}$/.test(lines[i]) && i + 1 < lines.length) buf.push(lines[++i].replace(re, '').trim()); return buf.map(inline).join('<br>'); };
    if (!t.trim()) continue;
    let m;
    if ((m = t.match(/^(#{1,3}) (.*)/))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if (t.trim() === '---') { out.push('<hr>'); continue; }
    if (t.startsWith('|')) {
      const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]); i--;
      const cells = r => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim()));
      out.push('<table><thead><tr>' + cells(rows[0]).map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>' +
        rows.slice(2).map(r => '<tr>' + cells(r).map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
      continue;
    }
    if (t.startsWith('> ')) { out.push(`<blockquote>${grab(/^> ?/)}</blockquote>`); continue; }
    if (/^(- |\d+\. )/.test(t)) {
      const ol = /^\d+\. /.test(t), items = [];
      while (i < lines.length && /^(- |\d+\. )/.test(lines[i])) { t = lines[i]; items.push(`<li>${grab(/^(- |\d+\. )/)}</li>`); i++; }
      i--; out.push(`<${ol ? 'ol' : 'ul'}>${items.join('')}</${ol ? 'ol' : 'ul'}>`); continue;
    }
    out.push(`<p>${grab(/^/)}</p>`);
  }
  return out.join('\n');
}
{
  const files = ['README.md', '1-명대사-우선확인.md', '2-명대사-전체.md', '3-레슨-샘플.md'].filter(f => fs.existsSync(path.join(OUT, f)));
  const body = files.map(f => `<section>${md2html(fs.readFileSync(path.join(OUT, f), 'utf8'))}</section>`).join('\n');
  const doc = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>Daily 中文 검수 자료</title><style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: "Malgun Gothic", "Microsoft YaHei", sans-serif; font-size: 10.5pt; line-height: 1.55; color: #222; }
  section { page-break-before: always; } section:first-child { page-break-before: auto; }
  h1 { font-size: 17pt; border-bottom: 2px solid #9b2c2c; padding-bottom: 4px; } h2 { font-size: 13.5pt; margin-top: 1.6em; color: #9b2c2c; }
  h3 { font-size: 11.5pt; margin: 1.4em 0 .4em; page-break-after: avoid; }
  blockquote { margin: .5em 0; padding: .5em .9em; background: #f6f3ec; border: 1px solid #e2dccd; border-radius: 4px; }
  table { border-collapse: collapse; width: 100%; font-size: 9pt; } th, td { border: 1px solid #ccc; padding: 3px 5px; vertical-align: top; } th { background: #f0ece2; }
  tr { page-break-inside: avoid; } li { margin: .15em 0; } hr { border: 0; border-top: 1px dashed #bbb; margin: 1.5em 0; }
  </style></head><body>${body}</body></html>`;
  fs.writeFileSync(path.join(OUT, '검수자료.html'), doc);
  console.log('검수자료.html');
  if (process.argv.includes('--pdf')) {
    // Edge 헤드리스는 이 PC에서 멈춰서 Chrome 우선. 한글 경로도 실패하므로 임시 폴더(영문 경로)에서 변환 후 복사.
    const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
    if (!exe) { console.log('PDF: Chrome/Edge 를 찾지 못함 — 검수자료.html 을 브라우저에서 인쇄하세요'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dz-pdf-'));
    fs.copyFileSync(path.join(OUT, '검수자료.html'), path.join(tmp, 'r.html'));
    try {
      cp.execFileSync(exe, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(tmp, 'prof')}`, '--no-pdf-header-footer',
        `--print-to-pdf=${path.join(tmp, 'r.pdf')}`, 'file:///' + path.join(tmp, 'r.html').replace(/\\/g, '/')], { stdio: 'ignore', timeout: 120000 });
    } catch (e) { console.log('PDF 변환 오류:', e.code || e.message); }
    const pdf = path.join(OUT, '검수자료.pdf');
    if (fs.existsSync(path.join(tmp, 'r.pdf'))) { fs.copyFileSync(path.join(tmp, 'r.pdf'), pdf); console.log('검수자료.pdf', Math.round(fs.statSync(pdf).size / 1024) + 'KB'); }
    else console.log('검수자료.pdf 생성 실패 — 검수자료.html 을 브라우저에서 PDF로 인쇄하세요');
  }
}
