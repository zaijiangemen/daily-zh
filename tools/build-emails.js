#!/usr/bin/env node
/*
 * 발송용 메일 HTML 일괄 생성
 *
 *   node tools/build-emails.js --base-url=https://intranet.example.com/daily-zh/
 *
 * 옵션
 *   --base-url=URL    웹 학습지가 올라갈 주소 (메일의 “웹에서 보기” 링크에 사용) — 필수 권장
 *   --level=beginner  생성할 레벨 (기본 beginner)
 *   --start=YYYY-MM-DD  발송 시작일 덮어쓰기 (기본: data/curriculum.js 의 schedule.startDate)
 *   --out=dist/emails 출력 폴더
 *
 * 결과
 *   dist/emails/<level>-day-01.html …  : 메일 본문(HTML) — 그대로 메일 시스템에 붙여 넣거나 API로 발송
 *   dist/emails/schedule.csv           : 발송일 · 제목 · 파일 목록 (예약 발송 등록용)
 */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.resolve(__dirname, '..');
var args = {};
process.argv.slice(2).forEach(function (a) {
  var m = a.match(/^--([^=]+)=?(.*)$/);
  if (m) args[m[1]] = m[2] === '' ? true : m[2];
});

// 브라우저용 데이터 파일을 그대로 읽어온다 (한 곳에서만 관리)
var ctx = { window: {} };
vm.createContext(ctx);
fs.readdirSync(path.join(ROOT, 'data')).sort(function (a, b) {
  return a === 'curriculum.js' ? -1 : b === 'curriculum.js' ? 1 : a.localeCompare(b);
}).forEach(function (f) {
  if (f.endsWith('.js')) vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'), ctx, { filename: f });
});
var C = ctx.window.DAILY_ZH;
var S = require(path.join(ROOT, 'lib', 'shared.js'));

var level = args.level || 'beginner';
var lv = C.levels.filter(function (l) { return l.id === level; })[0];
var lessons = C.lessons[level] || [];
if (!lv || !lessons.length) { console.error('레슨이 없는 레벨입니다: ' + level); process.exit(1); }

var schedule = Object.assign({}, C.schedule, args.start ? { startDate: args.start } : {});
var baseUrl = args['base-url'] || '';
if (!baseUrl) console.warn('⚠ --base-url 이 없어 “웹에서 보기” 링크가 상대 경로(index.html)로 들어갑니다.');
var webBase = baseUrl ? baseUrl.replace(/\/?$/, '/') : 'index.html';

var outDir = path.resolve(ROOT, args.out || 'dist/emails');
fs.mkdirSync(outDir, { recursive: true });

var dates = S.sendDates(schedule, lessons.length);
var csv = ['day,send_date,subject,file'];
lessons.forEach(function (L, i) {
  var file = level + '-day-' + String(L.day).padStart(2, '0') + '.html';
  var webUrl = (baseUrl ? webBase : 'index.html') + '#/' + level + '/' + L.day;
  var pick = function (k) { return ((C.daily || {})[k] || []).filter(function (x) { return x.day === L.day && (x.level || 'beginner') === level; })[0]; };
  var html = S.renderEmail(L, {
    program: C.program, levelName: lv.name, date: dates[i], webUrl: webUrl,
    story: pick('stories'), hanzi: pick('hanzi'), buzz: pick('buzz'), lines: pick('lines'), idioms: pick('idioms'),
  });
  fs.writeFileSync(path.join(outDir, file), html, 'utf8');
  var subject = '[' + C.program.name + '] ' + lv.name + ' Day ' + L.day + ' · ' + L.title;
  csv.push([L.day, dates[i], '"' + subject.replace(/"/g, '""') + '"', file].join(','));
});
fs.writeFileSync(path.join(outDir, 'schedule.csv'), '﻿' + csv.join('\n') + '\n', 'utf8');

console.log('✓ ' + lessons.length + '개 메일 생성 → ' + path.relative(ROOT, outDir));
console.log('  발송 기간: ' + dates[0] + ' ~ ' + dates[dates.length - 1] + ' (주말' + (schedule.skipWeekends ? '·' : ' 포함, ') + '휴일 ' + (schedule.holidays || []).length + '일 제외)');
