/* 내 단어장 — 저장소 + 단어 탭 팝오버 */
(function () {
  'use strict';
  var DZ = window.DZ, S = window.DailyShared, esc = DZ.esc;

  var nb = DZ.nb = {
    all: function () { return DZ.store.get('notebook', []); },
    save: function (list) { DZ.store.set('notebook', list); nb.badge(); },
    has: function (zh) { return nb.all().some(function (w) { return w.zh === zh; }); },
    add: function (w) {
      var list = nb.all();
      if (list.some(function (x) { return x.zh === w.zh; })) return false;
      var entry = { zh: w.zh, py: w.py || '', ko: w.ko || '', src: w.src || '', at: Date.now(), known: false };
      list.unshift(entry);
      nb.save(list);
      if (DZ.cloud) DZ.cloud.saveNote(entry); // 로그인 상태면 서버에도 저장
      return true;
    },
    remove: function (zh) {
      nb.save(nb.all().filter(function (w) { return w.zh !== zh; }));
      if (DZ.cloud) DZ.cloud.deleteNote(zh);
    },
    update: function (zh, patch) {
      var hit = null;
      nb.save(nb.all().map(function (w) { if (w.zh !== zh) return w; hit = Object.assign({}, w, patch); return hit; }));
      if (hit && DZ.cloud) DZ.cloud.saveNote(hit);
    },
    toggle: function (w) { if (nb.has(w.zh)) { nb.remove(w.zh); return false; } nb.add(w); return true; },
    badge: function () {
      var el = document.getElementById('nbCount');
      if (el) { var n = nb.all().length; el.textContent = n || ''; el.dataset.n = n; }
    },
    csv: function () {
      var rows = [['한자', '병음', '뜻', '출처', '외움']].concat(nb.all().map(function (w) { return [w.zh, w.py, w.ko, w.src, w.known ? 'O' : '']; }));
      return '﻿' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
    },
  };

  // ───────── 팝오버 ─────────
  var pop = null, anchor = null;
  function close() {
    if (pop) pop.remove();
    if (anchor) anchor.classList.remove('open');
    pop = anchor = null;
  }
  DZ.closePop = close;

  function place(el, a) {
    var r = a.getBoundingClientRect(), pw = el.offsetWidth, ph = el.offsetHeight;
    var left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 12);
    var top = r.bottom + 10;
    if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 10);
    el.style.left = left + 'px'; el.style.top = top + 'px';
  }

  function open(a) {
    var zh = a.dataset.tok, src = a.dataset.src;
    if (anchor === a) { close(); return; }
    close();
    anchor = a; a.classList.add('open');
    var w = DZ.dict.lookup(zh);
    var saved = nb.has(zh);
    pop = document.createElement('div');
    pop.className = 'pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', zh + ' 뜻');
    pop.innerHTML = '<button class="x" type="button" aria-label="닫기">×</button>' +
      '<div class="zh">' + esc(zh) + '</div>' +
      (w ? DZ.py(w.py) + '<div class="ko">' + esc(w.ko) + '</div><div class="src">' + esc(w.src) + '</div>'
         : '<div class="src">학습지 사전에 없는 글자예요. 뜻을 적어 단어장에 담아 두세요.</div>' +
           '<label class="field">병음 (선택)<input id="popPy" placeholder="예: jīnglǐ"></label>' +
           '<label class="field">뜻<input id="popKo" placeholder="예: 매니저"></label>') +
      '<div class="row">' +
        '<button class="btn sm ' + (saved ? 'ink' : 'primary') + '" type="button" data-act="save">' + (saved ? '✓ 단어장에 있음' : '+ 단어장에 담기') + '</button>' +
        '<a class="btn sm" href="#/write/' + encodeURIComponent(zh) + '">✍ 써 보기</a>' +
        '<button class="btn sm" type="button" data-act="say">🔊 듣기</button>' +
      '</div>';
    document.body.appendChild(pop);
    if (DZ.voiceOn()) pop.classList.add('voice');
    place(pop, a);
    pop.querySelector('.x').onclick = close;
    var sayBtn = pop.querySelector('[data-act="say"]');
    sayBtn.onclick = function () { DZ.tts.speak(zh, sayBtn); };
    if (DZ.tapSpeak()) DZ.tts.speak(zh, sayBtn); // 단어를 누르면 바로 발음
    pop.querySelector('[data-act="save"]').onclick = function () {
      var entry = w ? { zh: zh, py: w.py, ko: w.ko, src: src || w.src }
                    : { zh: zh, py: (pop.querySelector('#popPy').value || '').trim(), ko: (pop.querySelector('#popKo').value || '').trim(), src: src };
      var on = nb.toggle(entry);
      document.querySelectorAll('[data-tok="' + CSS.escape(zh) + '"]').forEach(function (t) { t.classList.toggle('saved', on); });
      document.querySelectorAll('.vc[data-zh="' + CSS.escape(zh) + '"] .add').forEach(function (b) { b.classList.toggle('on', on); b.textContent = on ? '✓' : '+'; });
      DZ.toast(on ? '“' + zh + '” 단어장에 담았어요' : '단어장에서 뺐어요');
      close();
    };
    var first = pop.querySelector('input'); if (first) first.focus();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('.tok');
    if (t) { e.preventDefault(); open(t); return; }
    if (pop && !pop.contains(e.target)) close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('scroll', function () { if (pop && anchor) place(pop, anchor); }, { passive: true });
  window.addEventListener('hashchange', close);
})();
