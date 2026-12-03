/* 랭킹 보드(D-30)와 별 소비형 열람(D-31) 화면
 *  · 순위·별 잔액은 모두 서버 함수(my_reward_state · board_all · spend_stars)가 progress 로 직접 계산한 값만 쓴다.
 *    화면의 홈 카드(rewards.js)는 이 브라우저 값이라 서버와 조금 다를 수 있다.
 *  · 서버 SQL 이 아직 적용되지 않았으면 "준비 중" 안내만 보이고, 로그인·기록 동기화에는 영향이 없다.
 *  · 글귀·산문 목록과 가격은 assets/library-config.js 한 곳.
 */
(function () {
  'use strict';
  var DZ = window.DZ, esc = DZ.esc;
  var LIB = (window.DZ_LIBRARY && window.DZ_LIBRARY.items) || [];

  function titleOf(stars) {
    var ts = DZ.rewards.config.titles, t = ts[0];
    ts.forEach(function (x) { if (stars >= x.min) t = x; });
    return t;
  }
  function notReady(what) {
    return '<div class="card sec bd-empty"><div class="kicker">준비 중</div><p style="margin-top:8px">' + esc(what) + ' 기능을 열 준비를 하고 있어요. 곧 만나요. 학습 기록과 별은 그대로 쌓이고 있어요.</p></div>';
  }
  function failBox(err) {
    return '<div class="card sec bd-empty"><p>' + esc(err && err.message ? err.message : '불러오지 못했어요.') + ' 잠시 후 다시 열어 주세요.</p></div>';
  }
  function head(kicker, h1, lede) {
    return '<div data-enter><div class="kicker">' + esc(kicker) + '</div><h1 style="margin-top:12px">' + esc(h1) + '</h1><p class="lede" style="margin:12px 0 22px">' + esc(lede) + '</p></div>';
  }

  // ───────── 마이페이지: 순위판 공개 설정 카드 ─────────
  function optCard(cl) {
    var on = cl.showOnBoard === true, unknown = cl.showOnBoard == null;
    return '<form class="card nick-card opt-card" id="boardOptForm" novalidate>' +
      '<div class="kicker">랭킹 공개</div>' +
      '<p class="small muted" style="margin:6px 0 10px">켜면 랭킹에 <b>닉네임·칭호·별</b>만 보여요. 이름·생년월일은 보이지 않아요. 꺼 두어도 내 별과 기록은 그대로 쌓이고, 언제든 바꿀 수 있어요.</p>' +
      '<label class="opt-row"><input type="checkbox" id="boardOpt" ' + (on ? 'checked ' : '') + (unknown ? 'disabled ' : '') + '><span>' + (unknown ? '랭킹 기능을 준비하고 있어요' : '랭킹에 내 닉네임을 보여 주기') + '</span></label>' +
      '<div class="small muted" style="margin-top:8px" id="boardOptState">' + (unknown ? '' : on ? '지금 공개 중이에요. 보이는 이름: 「' + esc(cl.nickname || '') + '」' : '지금은 비공개예요. 내 위치는 나에게만 보여요.') + '</div>' +
      '<div class="err" id="eBoardOpt" role="alert"></div></form>';
  }
  function bindOpt(cl) {
    var cb = document.getElementById('boardOpt'); if (!cb) return;
    cb.onchange = function () {
      var want = cb.checked, msg = document.getElementById('eBoardOpt'); msg.textContent = ''; cb.disabled = true;
      cl.setBoardOptIn(want).then(function (v) {
        cb.disabled = false; cb.checked = v;
        document.getElementById('boardOptState').textContent = v ? '지금 공개 중이에요. 보이는 이름: 「' + (cl.nickname || '') + '」' : '지금은 비공개예요. 내 위치는 나에게만 보여요.';
        DZ.toast(v ? '랭킹에 닉네임을 공개했어요' : '랭킹 공개를 껐어요');
      }, function (err) { cb.disabled = false; cb.checked = !want; msg.textContent = err.message; });
    };
  }

  // ───────── 홈 화면: 랭킹 요약(최다 1위만) ─────────
  function dash() {
    return '<aside class="card rw-board" id="rwBoard" aria-labelledby="rwbTitle"><div class="kicker">함께 하는 랭킹</div>' +
      '<h2 id="rwbTitle" style="margin-top:6px;font-size:22px">최다 기록</h2>' +
      '<div id="rwbBody" role="status"><p class="small muted">불러오는 중…</p></div></aside>';
  }
  function fillDash() {
    var body = document.getElementById('rwbBody'); if (!body) return;
    DZ.cloud.rpc('board_all').then(function (b) {
      var el = document.getElementById('rwbBody'); if (!el) return;
      var me = b.me || {};
      function lead(label, rows, unit) {
        var r = (rows || [])[0];
        if (!r) return '<li><b>' + esc(label) + '</b><span class="small muted">아직 없어요</span></li>';
        var t = titleOf(r.stars || 0);
        return '<li><b>' + esc(label) + '</b><span class="rwb-nick">' + esc(r.nick) + (r.me ? ' <em class="chip jade">나</em>' : '') + '<small>' + esc(t.mark + ' ' + t.name) + '</small></span><strong>' + r.value + '<small>' + esc(unit) + '</small></strong></li>';
      }
      var wk = (b.week || []).length;
      el.removeAttribute('role');
      el.innerHTML = '<ul class="rwb-list">' + lead('최다 연속 학습', b.streak, '일') + lead('최다 출석', b.attend, '일') + lead('별 최다', b.stars, '개') +
        '<li><b>이번 주 개근</b><span class="small muted">지난 평일을 모두 마친 사람</span><strong>' + wk + '<small>명</small></strong></li></ul>' +
        '<p class="small muted rwb-me">' + (me.rank_streak ? '내 연속 학습은 ' + me.rank_streak + '위쯤이에요.' : '첫 Day를 마치면 내 자리가 생겨요.') +
        (me.on_board ? '' : ' 지금은 비공개라 이름은 나오지 않아요.') + '</p>' +
        '<p class="small rwb-link"><a href="#/board">랭킹 전체 보기</a> · <a href="#/library">별 서재</a></p>';
    }, function (err) {
      var el = document.getElementById('rwbBody'); if (!el) return;
      el.removeAttribute('role');
      el.innerHTML = '<p class="small muted">' + (err.unavailable ? '랭킹을 준비하고 있어요. 곧 만나요.' : '지금은 랭킹을 불러오지 못했어요. 잠시 후 다시 열어 주세요.') + '</p>';
    });
  }

  // ───────── 랭킹 화면 ─────────
  function boardList(rows, unit) {
    if (!rows.length) return '<p class="small muted bd-none">아직 올라온 사람이 없어요. 공개를 켜고 첫 Day를 마치면 가장 먼저 이름을 올릴 수 있어요.</p>';
    return '<ol class="bd-list">' + rows.map(function (r) {
      var t = titleOf(r.stars || 0);
      return '<li class="' + (r.me ? 'me' : '') + '"><span class="bd-rank" aria-label="' + r.rank + '위">' + r.rank + '</span>' +
        '<span class="bd-nick">' + esc(r.nick) + (r.me ? ' <em class="chip jade">나</em>' : '') + '</span>' +
        '<span class="bd-title">' + esc(t.mark) + ' ' + esc(t.name) + ' · ★ ' + (r.stars || 0) + '</span>' +
        '<b class="bd-val">' + r.value + '<small>' + esc(unit) + '</small></b></li>';
    }).join('') + '</ol>';
  }
  function weekList(rows) {
    if (!rows.length) return '<p class="small muted bd-none">이번 주 개근은 아직 없어요. 평일마다 Day를 마치면 이름이 올라가요.</p>';
    return '<ul class="bd-week">' + rows.map(function (r) { return '<li class="' + (r.me ? 'me' : '') + '"><span>' + esc(r.nick) + '</span>' + (r.me ? ' <em class="chip jade">나</em>' : '') + '</li>'; }).join('') + '</ul>';
  }
  function posLine(label, rank, total, unit, val) {
    if (!rank) return '<li><b>' + esc(label) + '</b><span>아직 기록이 없어요. 오늘 Day 하나로 시작해요.</span></li>';
    return '<li><b>' + esc(label) + '</b><span>' + rank + '위쯤 · ' + val + unit + '</span></li>';
  }
  function showBoard(app, wrap) {
    var cl = DZ.cloud;
    var base = head('Community', '랭킹', '꾸준함을 응원하는 순위예요. 연속 학습·출석·별만 보고, 퀴즈 점수 순위는 없어요. 공개를 켠 사람만 닉네임으로 나와요.');
    app.innerHTML = wrap(base + '<p class="muted" role="status">불러오는 중…</p>');
    cl.rpc('board_all').then(function (b) {
      var me = b.me || {};
      var pos = '<div class="card bd-me"><div class="kicker">내 위치 <span class="small muted">(나에게만 보여요)</span></div>' +
        '<ul class="bd-pos">' + posLine('연속 학습', me.rank_streak, b.participants, '일', me.streak) + posLine('출석', me.rank_attend, b.participants, '일', me.attend) + posLine('별', me.rank_stars, b.participants, '개', me.stars) + '</ul>' +
        '<p class="small muted" style="margin-top:10px">' + (me.on_board ? '지금 랭킹에 닉네임이 보이고 있어요.' : '지금은 비공개라 랭킹에 나오지 않아요. 순위는 공개한 ' + (b.participants || 0) + '명 기준으로 계산한 내 자리예요. ') +
        (me.on_board ? '' : '<a href="#/account">내 학습 기록에서 공개 켜기</a>') + '</p></div>';
      var grid = '<div class="bd-grid">' +
        '<section class="card bd-card"><h2>최다 연속 학습</h2><p class="small muted">지금 이어지고 있는 연속일 · 주말·휴일은 쉬어도 이어져요</p>' + boardList(b.streak || [], '일') + '</section>' +
        '<section class="card bd-card"><h2>이번 주 개근</h2><p class="small muted">이번 주 지난 평일을 모두 마친 사람들 · 순위 없음</p>' + weekList(b.week || []) + '</section>' +
        '<section class="card bd-card"><h2>최다 출석</h2><p class="small muted">Day를 마친 날의 누적 수</p>' + boardList(b.attend || [], '일') + '</section>' +
        '<section class="card bd-card"><h2>별 합계</h2><p class="small muted">누적 별 · 글귀를 열어도 줄지 않아요</p>' + boardList(b.stars || [], '개') + '</section></div>';
      app.innerHTML = wrap(base + pos + grid + '<p class="small muted" style="margin-top:22px">랭킹은 이 화면을 열 때 서버가 완료 기록으로 새로 계산해요. 공개 여부는 <a href="#/account">내 학습 기록</a>에서 바꿀 수 있어요.</p>');
    }, function (err) {
      app.innerHTML = wrap(base + (err.unavailable ? notReady('랭킹') : failBox(err)));
    });
  }

  // ───────── 별 열람 화면 ─────────
  function itemCard(it, st, busyId, armedId) {
    var opened = st.opened.indexOf(it.id) >= 0, kind = catName(it.kind);
    if (opened) {
      var more = function (label, html) { return html ? '<details class="lib-more"><summary>' + label + '</summary>' + html + '</details>' : ''; };
      var wordsHtml = (it.words || []).length ? '<ul class="lib-words">' + it.words.map(function (w) {
        return '<li><b class="zh" lang="zh-Hans">' + esc(w[0]) + '</b><span>' + esc(w[1]) + '</span><span>' + esc(w[2]) + '</span></li>'; }).join('') + '</ul>' : '';
      return '<article class="card lib-item open lib-wide"><div class="lib-top"><span class="chip jade">' + kind + ' · 열었어요</span><h3>' + esc(it.title) + '</h3>' +
        (it.meta ? '<p class="small muted">' + esc(it.meta) + '</p>' : '') + '</div>' +
        '<div class="lib-body lib-zh zh" lang="zh-Hans">' + (it.zh || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
          (it.py || []).map(function (p) { return '<p class="lib-py">' + esc(p) + '</p>'; }).join('') + '</div>' +
        more('한국어 풀이', (it.ko || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('')) +
        more('핵심 단어', wordsHtml) +
        more('읽는 포인트', (it.points || []).length ? '<ul class="lib-list">' + it.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
        more('출처', (it.source || []).length ? '<ul class="lib-list small muted">' + it.source.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
        '</article>';
    }
    var short = it.cost - st.available;
    var btn;
    if (short > 0) btn = '<button class="btn" type="button" disabled>별이 ' + short + '개 더 필요해요</button>';
    else if (armedId === it.id) btn = '<button class="btn primary" type="button" data-spend="' + esc(it.id) + '"' + (busyId ? ' disabled' : '') + '>별 ' + it.cost + '개 쓰고 열기 (확인)</button> <button class="btn quiet" type="button" data-cancel>취소</button>';
    else btn = '<button class="btn" type="button" data-arm="' + esc(it.id) + '">★ ' + it.cost + ' 로 열기</button>';
    return '<article class="card lib-item"><div class="lib-top"><span class="chip gold">' + kind + ' · ★ ' + it.cost + '</span><h3>' + esc(it.title) + '</h3>' + (it.meta ? '<p class="small muted">' + esc(it.meta) + '</p>' : '') + '</div>' +
      '<p class="small muted">잠겨 있어요. 별을 쓰면 열려요(한 번 열면 다시 열어도 별이 더 쓰이지 않아요).</p><div class="lib-act">' + btn + '</div></article>';
  }
  var CATS = (window.DZ_LIBRARY && window.DZ_LIBRARY.categories) || [];
  function catName(id) { var c = CATS.filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }
  function dateKo(s) {
    var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '월 ' + (+p[2]) + '일(' + '일월화수목금토'.charAt(d.getDay()) + ')';
  }
  function showLibrary(app, wrap) {
    var cl = DZ.cloud, armed = null, msg = '', cat = 'all';
    var base = head('Stars', '별 서재', '모은 별로 글귀와 산문을 열어 볼 수 있어요. 열어도 칭호와 랭킹의 누적 별은 줄지 않아요.');
    app.innerHTML = wrap(base + '<p class="muted" role="status">불러오는 중…</p>');
    var st = null;
    // 서버가 준 공개 목록(released)이 없으면(옛 서버) 모두 공개로 본다. 이미 연 글은 공개일과 상관없이 보인다.
    function isOpen(it) { return st.opened.indexOf(it.id) >= 0 || !st.released || st.released.indexOf(it.id) >= 0; }
    function shown() {
      return LIB.filter(function (it) { return isOpen(it) && (cat === 'all' || it.kind === cat); })
        .sort(function (a, b) { return a.release < b.release ? 1 : a.release > b.release ? -1 : 0; });
    }
    function catTabs() {
      if (CATS.length < 2) return '';
      return '<div class="seg lib-cats" role="group" aria-label="카테고리">' + [{ id: 'all', name: '전체' }].concat(CATS).map(function (c) {
        return '<button type="button" data-cat="' + esc(c.id) + '" aria-pressed="' + (cat === c.id) + '">' + esc(c.name) + '</button>';
      }).join('') + '</div>';
    }
    function teaser() {
      var next = LIB.filter(function (it) { return !isOpen(it); }).sort(function (a, b) { return a.release < b.release ? -1 : 1; })[0];
      var empty = !shown().length ? '<p class="small muted">이 카테고리에는 아직 열 수 있는 글이 없어요.</p>' : '';
      return empty + (next ? '<p class="small muted lib-next">다음 글은 ' + esc(dateKo(next.release)) + '에 열려요. 지난 글은 언제든 다시 열 수 있어요.</p>' : '');
    }
    function paint(busy) {
      var t = titleOf(st.stars);
      app.innerHTML = wrap(base +
        '<div class="card lib-wallet"><div><span class="kicker">사용 가능한 별</span><b class="lib-big">★ ' + st.available + '</b></div>' +
        '<div><span class="kicker">누적 별 (칭호·랭킹)</span><b>★ ' + st.stars + ' <small>' + esc(t.name) + '</small></b></div>' +
        '<div><span class="kicker">사용한 별</span><b>★ ' + st.spent + '</b></div></div>' +
        '<p class="small muted lib-note">별은 Day를 마칠 때마다 쌓여요(완료 +1, 퀴즈 만점 +1, 7일 연속 +3). 사용 가능 별 = 누적 별 − 사용한 별이에요.</p>' +
        '<div class="lib-msg" role="status" aria-live="polite">' + esc(msg) + '</div>' +
        catTabs() +
        '<div class="lib-grid">' + shown().map(function (it) { return itemCard(it, st, busy, armed); }).join('') + '</div>' + teaser());
      app.querySelectorAll('[data-cat]').forEach(function (b) { b.onclick = function () { cat = b.dataset.cat; armed = null; paint(); }; });
      app.querySelectorAll('[data-arm]').forEach(function (b) { b.onclick = function () { armed = b.dataset.arm; msg = ''; paint(); }; });
      app.querySelectorAll('[data-cancel]').forEach(function (b) { b.onclick = function () { armed = null; paint(); }; });
      app.querySelectorAll('[data-spend]').forEach(function (b) { b.onclick = function () { spend(b.dataset.spend); }; });
    }
    function spend(id) {
      paint(id);
      cl.rpc('spend_stars', { p_item: id }).then(function (r) {
        armed = null;
        st.stars = r.earned != null ? r.earned : st.stars; st.spent = r.spent != null ? r.spent : st.spent; st.available = r.available != null ? r.available : st.available;
        if (r.status === 'opened') { st.opened.push(id); msg = '열었어요! 별 ' + r.cost + '개를 썼어요.'; }
        else if (r.status === 'already') { if (st.opened.indexOf(id) < 0) st.opened.push(id); msg = '이미 열어 둔 글이에요. 별은 더 쓰이지 않았어요.'; }
        else if (r.status === 'not_yet') msg = '아직 공개 전인 글이에요. 공개일이 되면 열 수 있어요.';
        else if (r.status === 'insufficient') msg = '별이 조금 모자라요. 오늘 Day를 마치면 별이 쌓여요.';
        else msg = '지금은 열 수 없는 글이에요.';
        paint();
      }, function (err) { armed = null; msg = err.unavailable ? '별 열람이 아직 서버에 준비되지 않았어요.' : err.message; paint(); });
    }
    cl.rpc('my_reward_state').then(function (s) {
      st = { stars: s.stars, spent: s.spent, available: s.available, opened: s.opened || [], released: s.released || null };
      paint();
    }, function (err) { app.innerHTML = wrap(base + (err.unavailable ? notReady('별 열람') : failBox(err))); });
  }

  DZ.board = {
    optCard: optCard, bindOpt: bindOpt, dash: dash, fillDash: fillDash,
    show: function (kind, app, wrap) { (kind === 'library' ? showLibrary : showBoard)(app, wrap); },
    library: LIB,
  };
})();
