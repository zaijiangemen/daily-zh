#!/usr/bin/env node
/*
 * 배포용 사이트 폴더 만들기 → dist/site
 *   node tools/make-site.js                         (메일 링크: https://daily-zh.vercel.app/)
 *   node tools/make-site.js --base-url=https://...  (다른 주소로 배포할 때)
 * 그다음:  cd dist/site  →  vercel deploy --prod --yes
 *
 * 담는 것: index.html, assets/, lib/, data/, vercel.json, .vercel/project.json(Vercel 프로젝트 연결),
 *          emails/<level>-day-NN.html (콘텐츠가 있는 모든 레벨)
 * 담지 않는 것: docs/, tools/, supabase/, .claude/, 토큰 파일 등
 */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'site');
const arg = (process.argv.find(a => a.startsWith('--base-url=')) || '').split('=')[1];
const BASE = arg || 'https://daily-zh.vercel.app/';

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(OUT, 'index.html'));
['assets', 'lib', 'data'].forEach(d => fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true }));
fs.copyFileSync(path.join(ROOT, 'deploy', 'vercel.json'), path.join(OUT, 'vercel.json'));
fs.mkdirSync(path.join(OUT, '.vercel'));
fs.copyFileSync(path.join(ROOT, 'deploy', 'vercel-project.json'), path.join(OUT, '.vercel', 'project.json'));

// 콘텐츠가 있는 레벨만 메일 생성
const levels = fs.readdirSync(path.join(ROOT, 'data'))
  .map(f => (f.match(/^(beginner|intermediate|advanced|business)-\d+\.js$/) || [])[1]).filter(Boolean);
[...new Set(levels)].forEach(lv => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build-emails.js'), '--level=' + lv, '--base-url=' + BASE, '--out=' + path.join(OUT, 'emails')], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(out.split('\n')[0] + '\n');
});
fs.rmSync(path.join(OUT, 'emails', 'schedule.csv'), { force: true });
console.log('✓ dist/site 준비 완료 → cd dist/site && vercel deploy --prod --yes');
