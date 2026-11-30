/* 공통: 저장소, 토스트, 사전, 듣기(TTS), 렌더링 조각 */
(function () {
  'use strict';
  var C = window.DAILY_ZH, S = window.DailyShared;
  var DZ = window.DZ = {};

  // 브라우저별 개인 저장 (서버로 보내지 않음)
  DZ.store = {
    get: function (k, d) { try { var v = localStorage.getItem('dailyzh:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('dailyzh:' + k, JSON.stringify(v)); } catch (e) { /* 저장 불가 */ } },
  };

  DZ.toast = function (msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(DZ.toast._t); DZ.toast._t = setTimeout(function () { t.classList.remove('show'); }, 2000);
  };

  DZ.dict = window.DailyDict.build(C);

  // 듣기 — 선택 기능(발음 모드)
  var tts = DZ.tts = { ok: 'speechSynthesis' in window, voice: null, rate: DZ.store.get('rate', 0.85) };
  function pick() {
    var vs = speechSynthesis.getVoices();
    tts.voice = vs.filter(function (v) { return /^zh[-_]CN/i.test(v.lang); })[0] || vs.filter(function (v) { return /^zh/i.test(v.lang); })[0] || null;
  }
  if (tts.ok) { pick(); speechSynthesis.onvoiceschanged = pick; }
  tts.speak = function (text, btn, onend) {
    if (!tts.ok) { DZ.toast('이 브라우저는 음성 재생을 지원하지 않아요'); return; }
    speechSynthesis.cancel();
    document.querySelectorAll('.say.playing').forEach(function (b) { b.classList.remove('playing'); });
    var u = new SpeechSynthesisUtterance(String(text).replace(/[○/]+/g, ' '));
    u.lang = 'zh-CN'; u.rate = tts.rate; if (tts.voice) u.voice = tts.voice;
    if (btn) btn.classList.add('playing');
    u.onend = u.onerror = function () { if (btn) btn.classList.remove('playing'); if (onend) onend(); };
    speechSynthesis.speak(u);
    if (!tts.voice && !tts.warned) { tts.warned = true; DZ.toast('이 PC에 중국어 음성이 없어 발음이 부정확할 수 있어요 (Edge·Chrome 권장)'); }
  };
  tts.sequence = function (items) {
    var i = 0;
    (function next() { if (i >= items.length) return; var it = items[i++]; tts.speak(it.text, it.btn, function () { setTimeout(next, 450); }); })();
  };

  DZ.voiceOn = function () { return DZ.store.get('voice', false); };       // 말하기 챌린지 안내 표시
  DZ.tapSpeak = function () { return DZ.store.get('tapSpeak', true); };   // 단어 누르면 발음 재생

  // ───────── 렌더 조각 ─────────
  var esc = S.esc;
  DZ.esc = esc;
  DZ.py = function (p) { return '<div class="py">' + S.tonePinyin(p, 'class') + '</div>'; };
  DZ.say = function (zh) { return '<button class="say" type="button" data-say="' + esc(zh) + '" aria-label="듣기: ' + esc(zh) + '">🔊</button>'; };

  /** 중국어 문장을 탭할 수 있는 단어 단위로 */
  DZ.tokens = function (text, src) {
    return DZ.dict.segment(text).map(function (s) {
      if (!s.han) return esc(s.t);
      var saved = DZ.nb && DZ.nb.has(s.t) ? ' saved' : '';
      return '<button type="button" class="tok' + (s.w ? '' : ' unk') + saved + '" data-tok="' + esc(s.t) + '" data-src="' + esc(src || '') + '">' + esc(s.t) + '</button>';
    }).join('');
  };

  DZ.level = function (id) { return C.levels.filter(function (l) { return l.id === id; })[0]; };
  DZ.lessons = function (id) { return C.lessons[id] || []; };
  DZ.dates = function (id) { return S.sendDates(C.schedule, DZ.lessons(id).length); };
  DZ.todayDay = function (id) { return S.dayForDate(C.schedule, DZ.lessons(id).length, new Date()); };
  // 레벨별 코너 데이터 (level 표시가 없으면 초급)
  DZ.extras = function (kind, level) {
    level = level || 'beginner';
    return ((C.daily || {})[kind] || []).filter(function (x) { return (x.level || 'beginner') === level; })
      .sort(function (a, b) { return a.day - b.day; });
  };
  DZ.extra = function (kind, day, level) { return DZ.extras(kind, level).filter(function (x) { return x.day === day; })[0] || null; };
  DZ.openLevels = function () { return C.levels.filter(function (l) { return (C.lessons[l.id] || []).length; }); };
  DZ.officeLabel = { ok: '회사에서도 무난', casual: '친한 동료끼리', caution: '공식 자리에선 피하기' };
})();
