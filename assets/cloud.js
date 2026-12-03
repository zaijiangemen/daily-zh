/*
 * 로그인 + 학습 기록 동기화 (Supabase)
 *  · 이름 + 생년월일 → SHA-256 해시 → 내부용 이메일·비밀번호로 Supabase Auth 로그인
 *    (생년월일은 서버에 보내지도 저장하지도 않습니다. 이름만 표시용으로 저장)
 *  · 로그인하면 이 브라우저의 기록과 서버 기록을 합치고, 이후 변경은 바로 서버에 저장
 *  · assets/config.js 가 비어 있으면 아무것도 하지 않고 브라우저 저장만 씁니다
 */
(function () {
  'use strict';
  var DZ = window.DZ, CFG = window.DZ_CONFIG || {};
  var SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  var LEVELS = ['beginner', 'intermediate', 'advanced', 'business'];
  var listeners = [];

  var cloud = DZ.cloud = {
    enabled: !!(CFG.supabaseUrl && CFG.supabaseKey),
    ready: false, user: null, name: '', client: null,
    onChange: function (fn) { listeners.push(fn); },
  };
  function emit() { listeners.forEach(function (fn) { try { fn(cloud); } catch (e) { console.error(e); } }); }

  // ───────── 이름·생년월일 → 내부 계정 ─────────
  function normName(n) { return String(n || '').normalize('NFC').replace(/\s+/g, ''); }
  cloud.checkBirth = function (b) {
    b = String(b || '').replace(/\D/g, '');
    if (b.length !== 8) return null;
    var y = +b.slice(0, 4), m = +b.slice(4, 6), d = +b.slice(6, 8);
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    if (y < 1920 || dt > new Date()) return null;
    return b;
  };
  async function derive(name, birth) {
    var data = new TextEncoder().encode('daily-zh|v1|' + normName(name) + '|' + birth);
    var buf = await crypto.subtle.digest('SHA-256', data);
    var hex = Array.from(new Uint8Array(buf)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    return { email: 'u' + hex.slice(0, 32) + '@daily-zh.app', password: 'Dz!' + hex.slice(32, 64) };
  }

  // ───────── SDK 로드 ─────────
  function loadSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = SDK; s.async = true;
      s.onload = res; s.onerror = function () { rej(new Error('로그인 모듈을 불러오지 못했어요(인터넷 연결 확인)')); };
      document.head.appendChild(s);
    });
  }

  // ───────── 로컬 ↔ 서버 ─────────
  function localDone(lv) { return DZ.store.get('done:' + lv, []); }
  function localQuiz() { return DZ.store.get('quiz', {}); }

  async function pullAndMerge() {
    var c = cloud.client, uid = cloud.user.id;
    var res = await Promise.all([
      c.from('progress').select('level,day,done,done_at,quiz_correct,quiz_total'),
      c.from('notebook').select('zh,py,ko,src,known,added_at'),
      c.from('profiles').select('display_name,created_at').eq('id', uid).maybeSingle(),
    ]);
    if (res[0].error) throw res[0].error;
    if (res[1].error) throw res[1].error;
    if (res[2].data) { cloud.name = res[2].data.display_name; cloud.since = res[2].data.created_at; }

    // 학습 이력: 서버 + 이 브라우저 기록 합치기
    var remote = res[0].data || [], up = [], quiz = localQuiz();
    LEVELS.forEach(function (lv) {
      var set = new Set(localDone(lv));
      remote.filter(function (r) { return r.level === lv && r.done; }).forEach(function (r) { set.add(r.day); });
      localDone(lv).forEach(function (d) {
        if (!remote.some(function (r) { return r.level === lv && r.day === d && r.done; })) up.push({ user_id: uid, level: lv, day: d, done: true, done_at: new Date().toISOString() });
      });
      DZ.store.set('done:' + lv, Array.from(set).sort(function (a, b) { return a - b; }));
    });
    if (DZ.doneAt) DZ.doneAt.merge(remote);
    remote.forEach(function (r) { if (r.quiz_total) quiz[r.level + ':' + r.day] = [r.quiz_correct, r.quiz_total]; });
    DZ.store.set('quiz', quiz);
    if (up.length) await c.from('progress').upsert(up, { onConflict: 'user_id,level,day' });

    // 단어장: 서버 우선, 이 브라우저에만 있는 단어는 올리기
    var rnb = res[1].data || [], have = {}, merged = [];
    rnb.forEach(function (w) { have[w.zh] = 1; merged.push({ zh: w.zh, py: w.py, ko: w.ko, src: w.src, known: w.known, at: Date.parse(w.added_at) || Date.now() }); });
    var upNb = DZ.store.get('notebook', []).filter(function (w) { return !have[w.zh]; });
    if (upNb.length) await c.from('notebook').upsert(upNb.map(function (w) { return { user_id: uid, zh: w.zh, py: w.py || '', ko: w.ko || '', src: w.src || '', known: !!w.known, added_at: new Date(w.at || Date.now()).toISOString() }; }), { onConflict: 'user_id,zh' });
    merged = merged.concat(upNb).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    DZ.store.set('notebook', merged);
    c.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', uid).then(function () {});
    loadNickname();
    loadBoardPref();
  }

  // 닉네임은 별도로 조회 — 컬럼이 아직 없는 DB여도 로그인·기록 동기화는 그대로 동작
  function loadNickname() {
    cloud.nickname = ''; cloud.nicknameChangedAt = null;
    return cloud.client.from('profiles').select('nickname,nickname_changed_at').eq('id', cloud.user.id).maybeSingle().then(function (r) {
      if (r && r.data) { cloud.nickname = r.data.nickname || ''; cloud.nicknameChangedAt = r.data.nickname_changed_at || null; }
      emit();
    }, function () {});
  }

  // 순위판 공개 여부도 별도 조회 — 컬럼이 없는 DB(SQL 적용 전)여도 로그인·동기화는 그대로, 값은 null(=서버 준비 안 됨)
  function loadBoardPref() {
    cloud.showOnBoard = null;
    return cloud.client.from('profiles').select('show_on_board').eq('id', cloud.user.id).maybeSingle().then(function (r) {
      if (r && !r.error && r.data) cloud.showOnBoard = !!r.data.show_on_board;
      emit();
    }, function () {});
  }

  // 서버 함수(rpc) 호출. SQL 이 아직 적용되지 않았으면 err.unavailable = true 로 알린다(화면은 "준비 중" 안내)
  function isMissing(e) {
    var m = String((e && (e.message || '')) || '');
    return !!e && (e.code === 'PGRST202' || e.code === '42883' || e.code === '42703' || e.code === 'PGRST204' || /could not find the function|schema cache|does not exist/i.test(m));
  }
  cloud.rpc = function (name, args) {
    if (!cloud.client || !cloud.user) return Promise.reject(new Error('로그인이 필요해요.'));
    return cloud.client.rpc(name, args || {}).then(function (r) {
      if (r.error) { var err = new Error(friendly(r.error)); err.unavailable = isMissing(r.error); err.code = r.error.code; throw err; }
      return r.data;
    }, function (e) { var err = new Error(friendly(e)); err.network = true; throw err; });
  };
  cloud.setBoardOptIn = function (on) {
    return cloud.client.from('profiles').update({ show_on_board: !!on }).eq('id', cloud.user.id).select('show_on_board').maybeSingle().then(function (r) {
      if (r.error) {
        var err = new Error(isMissing(r.error) ? '랭킹 기능이 아직 서버에 준비되지 않았어요.' : friendly(r.error)); err.unavailable = isMissing(r.error); throw err;
      }
      if (!r.data) throw new Error('설정을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      cloud.showOnBoard = !!r.data.show_on_board; emit();
      return cloud.showOnBoard;
    });
  };

  function clearLocal() {
    LEVELS.forEach(function (lv) { DZ.store.set('done:' + lv, []); });
    DZ.store.set('notebook', []); DZ.store.set('quiz', {}); DZ.store.set('doneAt', {});
  }

  function rerender() {
    if (DZ.nb) DZ.nb.badge();
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  function friendly(e) {
    var m = String((e && (e.message || e.error_description)) || e || '');
    if (/already registered|already exists/i.test(m)) return '이미 가입된 이름·생년월일이에요. “로그인”으로 들어와 주세요.';
    if (/invalid login credentials/i.test(m)) return '가입 기록을 찾지 못했어요. 이름·생년월일을 확인하거나 먼저 가입해 주세요.';
    if (/rate limit|too many/i.test(m)) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
    if (/fetch|network|load/i.test(m)) return '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.';
    return '문제가 생겼어요: ' + m.slice(0, 120);
  }
  cloud.friendly = friendly;

  // ───────── 공개 함수 ─────────
  cloud.init = async function () {
    if (!cloud.enabled) { cloud.ready = true; emit(); return; }
    try {
      await loadSdk();
      cloud.client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, storageKey: 'dailyzh-auth' } });
      var s = await cloud.client.auth.getSession();
      if (s.data && s.data.session) {
        cloud.user = s.data.session.user;
        cloud.name = (cloud.user.user_metadata || {}).display_name || '';
        await pullAndMerge(); rerender();
      }
    } catch (e) { console.warn('[cloud]', e); }
    cloud.ready = true; emit();
  };

  async function enter(name, birth, isSignup, nick) {
    if (!cloud.client) throw new Error('로그인 모듈이 아직 준비되지 않았어요');
    var cred = await derive(name, birth);
    var r = isSignup
      ? await cloud.client.auth.signUp({ email: cred.email, password: cred.password, options: { data: { display_name: String(name).trim().slice(0, 40), nickname: String(nick || '').trim().slice(0, 12) } } })
      : await cloud.client.auth.signInWithPassword(cred);
    if (r.error) throw r.error;
    if (isSignup && r.data && r.data.user && r.data.user.identities && !r.data.user.identities.length) throw new Error('already registered');
    if (!r.data.session) { // 혹시 이메일 확인이 켜져 있는 경우
      var r2 = await cloud.client.auth.signInWithPassword(cred);
      if (r2.error) throw r2.error;
      r = r2;
    }
    cloud.user = r.data.session.user;
    cloud.name = String(name).trim();
    await pullAndMerge();
    emit(); rerender();
  }
  cloud.signup = function (n, b, nick) { return enter(n, b, true, nick); };

  // 닉네임 규칙(D-26): 2~12자, 중복 불가, 실명 비권장, 간단한 비속어 필터. 변경 횟수 제한 없음
  cloud.NICK = { min: 2, max: 12, blocked: ['씨발', '시발', '병신', '개새', '지랄', 'fuck', 'shit', '운영자', '관리자', 'admin'] };
  cloud.checkNickname = function (n) {
    n = String(n || '').trim();
    if (n.length < cloud.NICK.min || n.length > cloud.NICK.max) return '닉네임은 ' + cloud.NICK.min + '~' + cloud.NICK.max + '자로 입력해 주세요.';
    var low = n.toLowerCase();
    if (cloud.NICK.blocked.some(function (w) { return low.indexOf(w) >= 0; })) return '사용할 수 없는 말이 들어 있어요. 다른 닉네임을 써 주세요.';
    return '';
  };
  cloud.setNickname = async function (n) {
    n = String(n || '').trim();
    var bad = cloud.checkNickname(n); if (bad) throw new Error(bad);
    if (n === cloud.nickname) return n;
    var r = await cloud.client.from('profiles').update({ nickname: n }).eq('id', cloud.user.id).select('nickname,nickname_changed_at').maybeSingle();
    if (r.error) {
      var m = String(r.error.message || '');
      if (r.error.code === '23505' || /duplicate|unique/i.test(m)) throw new Error('이미 쓰고 있는 닉네임이에요. 다른 이름을 써 주세요.');
      if (/column|schema cache/i.test(m)) throw new Error('닉네임 기능이 아직 서버에 준비되지 않았어요.');
      throw new Error(friendly(r.error));
    }
    if (!r.data) throw new Error('닉네임을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    cloud.nickname = r.data.nickname; cloud.nicknameChangedAt = r.data.nickname_changed_at;
    emit();
    return cloud.nickname;
  };
  cloud.login = function (n, b) { return enter(n, b, false); };
  cloud.logout = async function () {
    if (cloud.client) await cloud.client.auth.signOut();
    cloud.user = null; cloud.name = ''; cloud.nickname = ''; cloud.nicknameChangedAt = null; cloud.showOnBoard = null;
    clearLocal(); emit(); rerender();
  };

  // 변경 사항 저장 (로그인 상태일 때만, 실패해도 화면은 그대로)
  function save(p) { if (!cloud.user) return; p.then(function (r) { if (r && r.error) console.warn('[cloud]', r.error.message); }, function (e) { console.warn('[cloud]', e); }); }
  cloud.setDone = function (level, day, done) {
    save(cloud.client && cloud.client.from('progress').upsert({ user_id: cloud.user && cloud.user.id, level: level, day: day, done: done, done_at: done ? new Date().toISOString() : null, updated_at: new Date().toISOString() }, { onConflict: 'user_id,level,day' }));
  };
  cloud.setQuiz = function (level, day, correct, total) {
    var q = localQuiz(); q[level + ':' + day] = [correct, total]; DZ.store.set('quiz', q);
    save(cloud.client && cloud.client.from('progress').upsert({ user_id: cloud.user && cloud.user.id, level: level, day: day, quiz_correct: correct, quiz_total: total, updated_at: new Date().toISOString() }, { onConflict: 'user_id,level,day' }));
  };
  cloud.saveNote = function (w) {
    save(cloud.client && cloud.client.from('notebook').upsert({ user_id: cloud.user && cloud.user.id, zh: w.zh, py: w.py || '', ko: w.ko || '', src: w.src || '', known: !!w.known, updated_at: new Date().toISOString() }, { onConflict: 'user_id,zh' }));
  };
  cloud.deleteNote = function (zh) {
    save(cloud.client && cloud.client.from('notebook').delete().eq('zh', zh));
  };
})();
