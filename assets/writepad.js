/*
 * 써 보기 패드 — 터치펜·손가락·마우스로 田字格에 한자 쓰기
 *  · 자유 쓰기: 오프라인 동작. 가이드 글자와 겹친 정도로 “모양 일치도 %” 채점
 *  · 획순 따라 쓰기: HanziWriter(인터넷 필요)로 한 획씩 채점
 */
(function () {
  'use strict';
  var DZ = window.DZ, esc = DZ.esc;
  var KAI = '"KaiTi","STKaiti","Kaiti SC","Noto Serif SC","SimSun",serif';
  var HW_SRC = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3.5.0/dist/hanzi-writer.min.js';

  function loadHW() {
    if (window.HanziWriter) return Promise.resolve(window.HanziWriter);
    if (loadHW.p) return loadHW.p;
    loadHW.p = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = HW_SRC; s.async = true;
      s.onload = function () { res(window.HanziWriter); };
      s.onerror = function () { loadHW.p = null; rej(new Error('load')); };
      document.head.appendChild(s);
    });
    return loadHW.p;
  }

  function glyph(ctx, ch, size, color) {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = color;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = Math.round(size * 0.78) + 'px ' + KAI;
    ctx.fillText(ch, size / 2, size * 0.53);
  }

  function mask(canvas, n) {
    var c = document.createElement('canvas'); c.width = c.height = n;
    var x = c.getContext('2d'); x.drawImage(canvas, 0, 0, n, n);
    var d = x.getImageData(0, 0, n, n).data, m = new Uint8Array(n * n);
    for (var i = 0; i < n * n; i++) m[i] = d[i * 4 + 3] > 60 ? 1 : 0;
    return m;
  }
  function dilate(m, n, r) {
    var o = new Uint8Array(n * n);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (!m[y * n + x]) continue;
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        var yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < n && xx >= 0 && xx < n) o[yy * n + xx] = 1;
      }
    }
    return o;
  }
  /** 쓴 획이 글자 위에 있는 비율(정확도)과 글자를 덮은 비율(완성도)의 조화평균 */
  function similarity(drawCanvas, ch) {
    // 48×48 격자에서 비교 — 다른 글자를 써도 점수가 높게 나오지 않도록 허용 오차를 좁게
    var n = 48;
    var g = document.createElement('canvas'); g.width = g.height = 300;
    glyph(g.getContext('2d'), ch, 300, '#000');
    var gm = mask(g, n), dm = mask(drawCanvas, n);
    var gmD = dilate(gm, n, 1), dmD = dilate(dm, n, 2);
    var dTot = 0, dIn = 0, gTot = 0, gCov = 0;
    for (var i = 0; i < n * n; i++) {
      if (dm[i]) { dTot++; if (gmD[i]) dIn++; }
      if (gm[i]) { gTot++; if (dmD[i]) gCov++; }
    }
    if (!dTot || !gTot) return { pct: 0, p: 0, r: 0 };
    var p = dIn / dTot, r = gCov / gTot, f = p + r ? 2 * p * r / (p + r) : 0;
    return { pct: Math.max(0, Math.min(100, Math.round((f - 0.5) / 0.42 * 100))), p: p, r: r };
  }

  /**
   * mount(host, {chars:[{zh,py,ko}], start})
   */
  DZ.writepad = function (host, opt) {
    var chars = opt.chars.filter(function (c, i, a) { return a.findIndex(function (x) { return x.zh === c.zh; }) === i; });
    var cur = Math.max(0, chars.findIndex(function (c) { return c.zh === opt.start; }));
    var guide = DZ.store.get('wpGuide', true);
    var mode = 'free';
    host.innerHTML =
      '<div class="write">' +
        '<div class="pad-wrap">' +
          '<div class="pad" id="pad"><canvas id="padGuide" aria-hidden="true"></canvas><canvas id="padInk" aria-label="쓰기 칸 — 펜이나 손가락으로 쓰세요"></canvas><div class="hw-host" id="hwHost"></div></div>' +
          '<div class="pad-tools">' +
            '<button class="btn sm" type="button" id="wUndo">↶ 되돌리기</button>' +
            '<button class="btn sm" type="button" id="wClear">지우기</button>' +
            '<button class="btn sm" type="button" id="wGuide" aria-pressed="' + guide + '">' + (guide ? '가이드 숨기기' : '가이드 보기') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="write-info">' +
          '<div class="seg" role="group" aria-label="쓰기 방식"><button type="button" data-mode="free" aria-pressed="true">자유 쓰기</button><button type="button" data-mode="stroke" aria-pressed="false">획순 따라 쓰기</button></div>' +
          '<div class="char-pick" id="wPick" role="group" aria-label="글자 고르기" style="margin-top:16px">' +
            chars.map(function (c, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i === cur) + '">' + esc(c.zh) + '</button>'; }).join('') +
          '</div>' +
          '<div class="now" id="wNow"></div>' +
          '<div class="say-row" id="wSay"></div>' +
          '<p class="small muted" id="wHelp"></p>' +
          '<div class="score-box" id="wScore"><div class="ring" style="--p:0"><span>–</span></div><div><b>다 쓰면 채점해 보세요</b><div class="small muted">가이드를 숨기고 쓰면 실력 확인이 더 정확해요.</div></div></div>' +
          '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" id="wCheck">채점하기</button><button class="btn" type="button" id="wNext">다음 글자 →</button></div>' +
        '</div>' +
      '</div>';

    var pad = host.querySelector('#pad'), gC = host.querySelector('#padGuide'), iC = host.querySelector('#padInk');
    var g = gC.getContext('2d'), ink = iC.getContext('2d');
    var strokes = [], drawing = null, size = 0, dpr = 1, writer = null;

    function resize() {
      size = pad.clientWidth; dpr = window.devicePixelRatio || 1;
      [gC, iC].forEach(function (c) { c.width = c.height = Math.round(size * dpr); });
      drawGuide(); redraw();
    }
    function drawGuide() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      glyph(g, chars[cur].zh, gC.width, guide ? 'rgba(163,32,27,.16)' : 'rgba(0,0,0,0)');
    }
    function redraw() {
      ink.setTransform(dpr, 0, 0, dpr, 0, 0);
      ink.clearRect(0, 0, size, size);
      ink.lineCap = 'round'; ink.lineJoin = 'round'; ink.strokeStyle = '#17140F';
      strokes.forEach(function (s) {
        for (var i = 1; i < s.length; i++) {
          ink.lineWidth = s[i].w; ink.beginPath(); ink.moveTo(s[i - 1].x, s[i - 1].y); ink.lineTo(s[i].x, s[i].y); ink.stroke();
        }
        if (s.length === 1) { ink.beginPath(); ink.arc(s[0].x, s[0].y, s[0].w / 2, 0, 7); ink.fillStyle = '#17140F'; ink.fill(); }
      });
    }
    function pt(e) {
      var r = iC.getBoundingClientRect();
      var pr = e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5;
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: Math.max(3, size * (0.022 + pr * 0.03)) };
    }
    iC.addEventListener('pointerdown', function (e) { e.preventDefault(); iC.setPointerCapture(e.pointerId); drawing = [pt(e)]; strokes.push(drawing); redraw(); });
    iC.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      evs.forEach(function (ev) { drawing.push(pt(ev)); });
      redraw();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { iC.addEventListener(t, function () { drawing = null; }); });

    function setScore(pct, title, sub) {
      var box = host.querySelector('#wScore');
      var col = pct >= 75 ? 'var(--jade)' : pct >= 50 ? 'var(--gold)' : 'var(--t4)';
      box.innerHTML = '<div class="ring" style="--p:' + pct + ';--c:' + col + '"><span>' + pct + '%</span></div><div><b>' + esc(title) + '</b><div class="small muted">' + esc(sub) + '</div></div>';
    }
    function select(i) {
      cur = i; strokes = [];
      host.querySelectorAll('#wPick button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.i === i)); });
      var c = chars[i];
      host.querySelector('#wNow').innerHTML = '<span class="zh">' + esc(c.zh) + '</span>' + (c.py ? '<span>' + window.DailyShared.tonePinyin(c.py, 'class') + '</span>' : '') + (c.ko ? '<span class="muted">' + esc(c.ko) + '</span>' : '');
      // 듣기: 이 글자, 그리고 이 글자가 들어 있는 단어(다르면)
      var sayBox = host.querySelector('#wSay'), hasWord = c.word && c.word !== c.zh;
      sayBox.innerHTML = '<button class="btn sm" type="button" id="wSayCh" aria-label="' + esc(c.zh) + ' 듣기">🔊 ' + (hasWord ? '글자 듣기' : '듣기') + '</button>' +
        (hasWord ? '<button class="btn sm" type="button" id="wSayWord" aria-label="' + esc(c.word) + ' 단어 듣기">🔊 단어 듣기 · ' + esc(c.word) + '</button>' : '');
      sayBox.querySelector('#wSayCh').onclick = function () { DZ.tts.speak(c.zh, this); };
      var sw = sayBox.querySelector('#wSayWord'); if (sw) sw.onclick = function () { DZ.tts.speak(c.word, this); };
      host.querySelector('#wScore').innerHTML = '<div class="ring" style="--p:0"><span>–</span></div><div><b>다 쓰면 채점해 보세요</b><div class="small muted">가이드를 숨기고 쓰면 실력 확인이 더 정확해요.</div></div>';
      drawGuide(); redraw();
      if (mode === 'stroke') startStroke();
    }
    // 획순 모드: 이미 맞게 쓴 획 수(strokeDone)를 기억해 두었다가, 되돌리기 때 그 앞 획까지 보여 주고 거기서부터 다시 채점한다.
    var strokeDone = 0, nStrokes = 1;
    function runQuiz(from) {
      if (!writer) return;
      strokeDone = from;
      writer.quiz({
        quizStartStrokeNum: from,
        onCorrectStroke: function (d) { strokeDone = d.strokeNum + 1; nStrokes = d.strokeNum + d.strokesRemaining + 1; },
        onComplete: function (s) {
          var pct = Math.max(0, Math.round(100 - (s.totalMistakes / Math.max(1, nStrokes)) * 60));
          setScore(pct, pct >= 75 ? '획순까지 정확해요!' : '조금만 더 연습해요', '틀린 획 ' + s.totalMistakes + '번');
        },
      });
    }
    function undoStroke() {
      if (!writer || strokeDone < 1) { DZ.toast('되돌릴 획이 없어요'); return; }
      runQuiz(strokeDone - 1);
      host.querySelector('#wScore').innerHTML = '<div class="ring" style="--p:0"><span>–</span></div><div><b>다 쓰면 채점해 보세요</b><div class="small muted">가이드를 숨기고 쓰면 실력 확인이 더 정확해요.</div></div>';
    }
    function startStroke() {
      strokeDone = 0; writer = null;
      var hostEl = host.querySelector('#hwHost');
      hostEl.innerHTML = '';
      host.querySelector('#wHelp').textContent = '획순 데이터를 불러오는 중…';
      loadHW().then(function (HW) {
        var ch = Array.from(chars[cur].zh)[0];
        writer = HW.create(hostEl, ch, { width: size, height: size, padding: size * 0.08, showOutline: guide, showCharacter: false, strokeColor: '#17140F', outlineColor: 'rgba(163,32,27,.18)', drawingColor: '#17140F', drawingWidth: Math.max(8, size * 0.04), highlightColor: '#A3201B', radicalColor: '#A3201B' });
        nStrokes = 1;
        host.querySelector('#wHelp').textContent = '한 획씩 바른 순서로 써 보세요. 세 번 틀리면 정답 획이 깜빡여요.';
        runQuiz(0);
      }).catch(function () {
        host.querySelector('#wHelp').textContent = '획순 데이터를 불러오지 못했어요(인터넷 연결 필요). 자유 쓰기로 연습해 주세요.';
      });
    }

    host.querySelector('#wPick').onclick = function (e) { var b = e.target.closest('button'); if (b) select(+b.dataset.i); };
    host.querySelector('#wUndo').onclick = function () { if (mode === 'stroke') undoStroke(); else { strokes.pop(); redraw(); } };
    host.querySelector('#wClear').onclick = function () { strokes = []; redraw(); if (mode === 'stroke') startStroke(); };
    host.querySelector('#wGuide').onclick = function () {
      guide = !guide; DZ.store.set('wpGuide', guide);
      this.setAttribute('aria-pressed', String(guide)); this.textContent = guide ? '가이드 숨기기' : '가이드 보기';
      drawGuide(); if (mode === 'stroke') startStroke();
    };
    host.querySelector('#wNext').onclick = function () { select((cur + 1) % chars.length); };
    host.querySelector('#wCheck').onclick = function () {
      if (mode === 'stroke') { DZ.toast('획순 모드는 다 쓰면 자동으로 채점돼요'); return; }
      if (!strokes.length) { DZ.toast('먼저 칸 안에 글자를 써 주세요'); return; }
      var r = similarity(iC, chars[cur].zh);
      var msg = r.pct >= 80 ? '아주 정확해요!' : r.pct >= 60 ? '모양이 잘 잡혔어요' : r.pct >= 40 ? '조금만 더 가이드에 맞춰 보세요' : '가이드를 켜고 따라 써 보세요';
      var sub = r.r < 0.6 ? '빠진 획이 있는지 확인해 보세요.' : r.p < 0.6 ? '획이 칸 밖이나 엉뚱한 곳으로 나갔어요.' : (guide ? '이번엔 가이드를 숨기고 써 볼까요?' : '가이드 없이도 잘 썼어요.');
      setScore(r.pct, msg, sub);
    };
    host.querySelectorAll('.seg button').forEach(function (b) {
      b.onclick = function () {
        mode = b.dataset.mode;
        host.querySelectorAll('.seg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        pad.classList.toggle('stroke-mode', mode === 'stroke');
        host.querySelector('#wHelp').textContent = mode === 'free' ? '펜·손가락·마우스로 칸 안에 써 보세요.' : '';
        if (mode === 'stroke') startStroke();
      };
    });

    var ro = new ResizeObserver(function () { if (pad.clientWidth && pad.clientWidth !== size) resize(); });
    ro.observe(pad);
    host.querySelector('#wHelp').textContent = '펜·손가락·마우스로 칸 안에 써 보세요.';
    resize(); select(cur);
  };
  DZ.writeSimilarity = similarity;
})();
