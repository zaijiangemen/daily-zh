#!/usr/bin/env node
/*
 * Supabase 프로젝트를 만들고 스키마·인증 설정을 적용한 뒤 assets/config.js 를 씁니다.
 *
 *   1) https://supabase.com/dashboard/account/tokens 에서 Personal access token 발급
 *   2) 프로젝트 루트에 .supabase-token 파일을 만들고 토큰만 붙여 넣기 (git 에 올라가지 않음)
 *   3) node tools/supabase-setup.js            → 새 프로젝트 "daily-zh" 생성(서울 리전) + 설정
 *      node tools/supabase-setup.js --ref=xxxx → 이미 있는 프로젝트에 설정만 적용
 *
 * 토큰 값은 화면에 출력하지 않습니다. DB 비밀번호는 .supabase-db-password 에 저장됩니다(역시 git 제외).
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const API = 'https://api.supabase.com/v1';
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/); return m ? [m[1], m[2] || true] : [a, true]; }));

const tokenFile = path.join(ROOT, '.supabase-token');
const token = (process.env.SUPABASE_ACCESS_TOKEN || (fs.existsSync(tokenFile) ? fs.readFileSync(tokenFile, 'utf8') : '')).trim();
if (!token) { console.error('토큰이 없습니다. 프로젝트 루트에 .supabase-token 파일을 만들어 주세요.'); process.exit(1); }

async function api(method, p, body) {
  const r = await fetch(API + p, {
    method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!r.ok) throw new Error(method + ' ' + p + ' → ' + r.status + ' ' + (typeof data === 'string' ? data : JSON.stringify(data)).slice(0, 300));
  return data;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let ref = args.ref;
  if (!ref) {
    const orgs = await api('GET', '/organizations');
    if (!orgs.length) throw new Error('Supabase 조직이 없습니다. 대시보드에서 조직을 먼저 만들어 주세요.');
    const org = args.org ? orgs.find(o => o.id === args.org || o.slug === args.org) : orgs[0];
    const existing = (await api('GET', '/projects')).find(p => p.name === (args.name || 'daily-zh'));
    if (existing) { ref = existing.id || existing.ref; console.log('기존 프로젝트 사용:', existing.name, ref); }
    else {
      const dbPass = crypto.randomBytes(24).toString('base64url');
      fs.writeFileSync(path.join(ROOT, '.supabase-db-password'), dbPass + '\n', { mode: 0o600 });
      const p = await api('POST', '/projects', {
        name: args.name || 'daily-zh', organization_id: org.id, db_pass: dbPass,
        region: args.region || 'ap-northeast-2',
      });
      ref = p.id || p.ref;
      console.log('프로젝트 생성:', p.name, ref, '(조직:', org.name + ')');
    }
  }
  // 준비될 때까지 대기
  for (let i = 0; i < 60; i++) {
    const p = await api('GET', '/projects/' + ref);
    if (p.status === 'ACTIVE_HEALTHY') break;
    if (i === 0 || i % 6 === 0) console.log('프로젝트 준비 중…', p.status);
    await sleep(10000);
  }
  // 스키마
  const sql = fs.readFileSync(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8');
  for (let i = 0; i < 6; i++) {
    try { await api('POST', '/projects/' + ref + '/database/query', { query: sql }); console.log('스키마 적용 완료'); break; }
    catch (e) { if (i === 5) throw e; console.log('DB 준비 대기…'); await sleep(10000); }
  }
  // 인증: 이메일 확인 끄기(가짜 이메일 사용), 가입 허용
  const site = args.site || 'https://daily-zh.vercel.app';
  await api('PATCH', '/projects/' + ref + '/config/auth', {
    mailer_autoconfirm: true, external_email_enabled: true, disable_signup: false,
    site_url: site, uri_allow_list: site + '/**,http://localhost:5173/**', password_min_length: 8,
  });
  console.log('인증 설정 완료 (이메일 확인 없음)');
  // 공개 키 → assets/config.js
  const keys = await api('GET', '/projects/' + ref + '/api-keys');
  const pub = keys.find(k => k.type === 'publishable') || keys.find(k => k.name === 'anon');
  if (!pub || !pub.api_key) throw new Error('공개(anon/publishable) 키를 찾지 못했습니다.');
  const cfg = '/* Supabase 연결 정보 — 공개 키라 브라우저에 노출돼도 됩니다(데이터는 RLS 로 보호). tools/supabase-setup.js 가 생성 */\n' +
    'window.DZ_CONFIG = {\n  supabaseUrl: \'https://' + ref + '.supabase.co\',\n  supabaseKey: \'' + pub.api_key + '\',\n};\n';
  fs.writeFileSync(path.join(ROOT, 'assets', 'config.js'), cfg);
  console.log('assets/config.js 작성 완료 →', 'https://' + ref + '.supabase.co');
})().catch(e => { console.error('실패:', e.message); process.exit(1); });
