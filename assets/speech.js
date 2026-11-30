/*
 * 발음 챌린지 (선택 기능) — 브라우저 음성 인식으로 말한 내용을 받아 정확도(%) 채점
 *  · 글자가 같거나, 사전상 같은 음절+성조면 정답 처리 (동음이의 한자 오인식 보정)
 *  · 3개의 하트, 관문(gate)을 통과하는 게임 방식
 */
(function () {
  'use strict';
  var DZ = window.DZ, esc = DZ.esc, S = window.DailyShared;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var PASS = 75;
  var DIGIT = '零一二三四五六七八九';

  function numToZh(n) {
    n = +n; if (!(n >= 0) || n > 9999) return String(n);
    if (n < 10) return DIGIT[n];
    var out = '', units = [[1000, '千'], [100, '百'], [10, '十']], zero = false;
    units.forEach(function (u) {
      var d = Math.floor(n / u[0]); n %= u[0];
      if (d) { if (zero) out += '零'; out += (d === 1 && u[0] === 10 && !out ? '' : (d === 2 && u[0] >= 100 ? '两' : DIGIT[d])) + u[1]; zero = false; }
      else if (out) zero = true;
    });
    if (n) out += (zero ? '零' : '') + DIGIT[n];
    return out;
  }
  function norm(s, target) {
    // 목표에 숫자(666 등)가 있으면 숫자를 그대로 비교, 아니면 숫자를 한자로
    var keepDigits = /\d/.test(target);
    s = String(s || '');
    // 목표가 “一三九”처럼 한 자리씩 읽는 숫자면 자릿수별로, “一百二十”처럼 단위가 있으면 수로 변환
    var digitwise = !/[十百千]/.test(target);
    if (!keepDigits) s = s.replace(/\d+/g, function (d) {
      return digitwise ? d.split('').map(function (x) { return /一|幺/.test(target) && x === '1' && target.indexOf('幺') >= 0 ? '幺' : DIGIT[+x]; }).join('') : numToZh(d);
    });
    return Array.from(s.replace(/[\s，。！？、,.!?~…·'"“”‘’：:；;（）()\-]/g, '').toLowerCase());
  }
  function same(a, b) {
    if (a === b) return true;
    if (/[一幺]/.test(a) && /[一幺]/.test(b)) return true;
    var pa = DZ.dict.charPy[a], pb = DZ.dict.charPy[b];
    return !!(pa && pb && pa === pb);
  }
  /** LCS 정렬 → {pct, marks} */
  function score(target, heard) {
    var T = norm(target, target), H = norm(heard, target);
    if (!T.length) return { pct: 0, marks: [] };
    var dp = [];
    for (var i = 0; i <= T.length; i++) { dp.push(new Array(H.length + 1).fill(0)); }
    for (i = 1; i <= T.length; i++) for (var j = 1; j <= H.length; j++)
      dp[i][j] = same(T[i - 1], H[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    var marks = new Array(T.length).fill(false);
    i = T.length; j = H.length;
    while (i > 0 && j > 0) {
      if (same(T[i - 1], H[j - 1])) { marks[i - 1] = true; i--; j--; }
      else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
    }
    var l = dp[T.length][H.length];
    return { pct: Math.round(2 * l / (T.length + H.length) * 100), marks: marks, chars: T };
  }
  DZ.speechScore = score;

  function listen(onDone, onErr) {
    var rec = new SR();
    rec.lang = 'zh-CN'; rec.interimResults = false; rec.maxAlternatives = 5; rec.continuous = false;
    var got = false;
    rec.onresult = function (e) {
      got = true;
      var alts = []; for (var k = 0; k < e.results[0].length; k++) alts.push(e.results[0][k].transcript);
      onDone(alts);
    };
    rec.onerror = function (e) { onErr(e.error || 'error'); };
    rec.onend = function () { if (!got) onErr('no-speech'); };
    rec.start();
    return rec;
  }

  /**
   * mount(host, {items:[{zh,py,ko}], title})
   */
  DZ.speakGame = function (host, opt) {
    var items = opt.items.filter(function (x) { return x && x.zh && /[㐀-鿿]/.test(x.zh); }).slice(0, 10);
    var st = { i: 0, hearts: 3, pts: 0, combo: 0, best: 0, res: [], tries: 0 };
    var rec = null;

    function gates() {
      return '<div class="gates" aria-label="진행">' + items.map(function (_, k) {
        var r = st.res[k]; return '<i class="' + (r === true ? 'pass' : r === false ? 'fail' : k === st.i ? 'cur' : '') + '"></i>';
      }).join('') + '</div>';
    }
    function top() {
      return '<div class="game-top">' + gates() +
        '<div style="display:flex;gap:18px;align-items:center"><span class="hearts" aria-label="남은 기회 ' + st.hearts + '">' + '❤️'.repeat(st.hearts) + '<span style="opacity:.25">' + '❤️'.repeat(3 - st.hearts) + '</span></span>' +
        '<b style="font-size:18px">' + st.pts + '점</b>' + (st.combo > 1 ? '<span class="chip gold">콤보 ×' + st.combo + '</span>' : '') + '</div></div>';
    }
    function stage(extra) {
      var it = items[st.i];
      host.innerHTML = top() +
        '<div class="card stage">' +
          '<div class="kicker">관문 ' + (st.i + 1) + ' / ' + items.length + '</div>' +
          '<div class="zh" id="gZh" style="margin-top:14px">' + esc(it.zh) + '</div>' +
          (it.py ? DZ.py(it.py) : '') + (it.ko ? '<div class="ko">' + esc(it.ko) + '</div>' : '') +
          '<button class="mic" type="button" id="gMic" aria-label="말하기 시작">🎙</button>' +
          '<div class="small muted" id="gState">버튼을 누르고 또박또박 말해 보세요 · 통과 기준 ' + PASS + '%</div>' +
          '<div class="verdict" id="gVerdict">' + (extra || '') + '</div>' +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px">' +
            '<button class="btn sm" type="button" id="gListen">🔊 정답 발음 듣기</button>' +
            '<button class="btn sm quiet" type="button" id="gSkip">건너뛰기</button>' +
          '</div>' +
        '</div>';
      host.querySelector('#gListen').onclick = function () { DZ.tts.speak(it.zh); };
      host.querySelector('#gSkip').onclick = function () { st.res[st.i] = false; st.combo = 0; next(); };
      host.querySelector('#gMic').onclick = go;
    }
    function go() {
      var mic = host.querySelector('#gMic'), state = host.querySelector('#gState');
      if (rec) { try { rec.stop(); } catch (e) { /* noop */ } return; }
      mic.classList.add('live'); state.textContent = '듣고 있어요… 말을 마치면 잠시 기다려 주세요';
      rec = listen(function (alts) {
        rec = null; mic.classList.remove('live');
        var it = items[st.i], best = null, heard = '';
        alts.forEach(function (a) { var r = score(it.zh, a); if (!best || r.pct > best.pct) { best = r; heard = a; } });
        judge(best, heard);
      }, function (err) {
        rec = null; mic.classList.remove('live');
        state.textContent = err === 'not-allowed' ? '마이크 권한이 필요해요. 주소창의 🔒 아이콘에서 마이크를 허용해 주세요.'
          : err === 'network' ? '음성 인식 서버에 연결하지 못했어요(사내망에서 막혀 있을 수 있어요).'
          : '소리가 잘 안 들렸어요. 다시 눌러서 말해 보세요.';
      });
    }
    function judge(r, heard) {
      var it = items[st.i];
      host.querySelector('#gZh').innerHTML = r.chars.map(function (c, k) { return '<span class="' + (r.marks[k] ? 'ok' : 'ng') + '">' + esc(c) + '</span>'; }).join('');
      var pass = r.pct >= PASS;
      var v = host.querySelector('#gVerdict');
      if (pass) {
        st.combo++; st.best = Math.max(st.best, st.combo);
        var gain = r.pct + (st.combo > 1 ? st.combo * 10 : 0);
        st.pts += gain; st.res[st.i] = true; st.scores = (st.scores || []).concat(r.pct);
        v.innerHTML = '<div class="pct pass">' + r.pct + '%</div><b>통과! +' + gain + '점</b><div class="heard">인식: ' + esc(heard) + '</div>';
        host.querySelector('#gState').textContent = '';
        setTimeout(next, 1400);
      } else {
        st.combo = 0; st.hearts--; st.tries++;
        v.innerHTML = '<div class="pct fail">' + r.pct + '%</div><b>' + (st.hearts > 0 ? '아깝다! 빨간 글자를 다시 말해 보세요' : '기회를 모두 썼어요') + '</b><div class="heard">인식: ' + esc(heard || '—') + '</div>';
        host.querySelector('.game-top').outerHTML = top();
        if (st.hearts <= 0) { st.res[st.i] = false; st.scores = (st.scores || []).concat(r.pct); setTimeout(end, 1500); }
        else if (st.tries >= 2) { st.res[st.i] = false; st.scores = (st.scores || []).concat(r.pct); setTimeout(next, 1500); }
      }
    }
    function next() {
      st.tries = 0;
      if (st.i + 1 >= items.length) return end();
      st.i++; stage();
    }
    function end() {
      var passed = st.res.filter(Boolean).length;
      var avg = st.scores && st.scores.length ? Math.round(st.scores.reduce(function (a, b) { return a + b; }, 0) / st.scores.length) : 0;
      var key = 'speakBest:' + (opt.key || 'all');
      var prev = DZ.store.get(key, 0), record = st.pts > prev;
      if (record) DZ.store.set(key, st.pts);
      host.innerHTML = top() +
        '<div class="card stage">' +
          '<div class="kicker">' + (st.hearts > 0 ? '챌린지 완료' : '게임 오버') + '</div>' +
          '<h2 style="margin:12px 0 6px">' + passed + ' / ' + items.length + ' 관문 통과</h2>' +
          '<p class="muted">평균 정확도 ' + avg + '% · 최고 콤보 ' + st.best + ' · ' + st.pts + '점' + (record ? ' · 🏆 개인 최고 기록!' : ' · 최고 ' + prev + '점') + '</p>' +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:24px">' +
            '<button class="btn primary" type="button" id="gAgain">다시 도전</button>' +
            '<a class="btn" href="#/speak">다른 세트 고르기</a>' +
          '</div>' +
        '</div>';
      host.querySelector('#gAgain').onclick = function () { st = { i: 0, hearts: 3, pts: 0, combo: 0, best: 0, res: [], tries: 0 }; stage(); };
    }

    if (!items.length) { host.innerHTML = '<div class="empty"><div class="zh">空</div><p>연습할 단어가 없어요.</p></div>'; return; }
    if (!SR) {
      // 음성 인식이 없는 브라우저: 듣고 따라 말한 뒤 스스로 체크
      var k = 0;
      (function self() {
        var it = items[k];
        host.innerHTML = '<p class="notice">이 브라우저는 음성 인식을 지원하지 않아 <b>듣고 따라 말하기(자가 체크)</b>로 진행해요. 정확도 채점은 최신 Chrome·Edge에서 쓸 수 있어요.</p>' +
          '<div class="card stage" style="margin-top:16px"><div class="kicker">' + (k + 1) + ' / ' + items.length + '</div>' +
          '<div class="zh" style="margin-top:14px">' + esc(it.zh) + '</div>' + (it.py ? DZ.py(it.py) : '') + '<div class="ko">' + esc(it.ko || '') + '</div>' +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:24px"><button class="btn" id="sL">🔊 듣기</button><button class="btn primary" id="sN">따라 했어요 →</button></div></div>';
        host.querySelector('#sL').onclick = function () { DZ.tts.speak(it.zh); };
        host.querySelector('#sN').onclick = function () { k = (k + 1) % items.length; self(); };
      })();
      return;
    }
    stage();
  };
  DZ.speechSupported = !!SR;
})();
