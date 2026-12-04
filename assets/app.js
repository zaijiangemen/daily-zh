/* Daily 中文 — 화면 구성과 라우팅 */
(function () {
  'use strict';
  var C = window.DAILY_ZH, S = window.DailyShared, DZ = window.DZ, esc = DZ.esc;
  var app = document.getElementById('app');
  // 지금 보고 있는 레벨 (초급/중급…) — 콘텐츠가 있는 레벨만
  var LV = DZ.store.get('level', 'beginner');
  if (!DZ.lessons(LV).length) LV = 'beginner';
  function setLevel(id) {
    if (!DZ.lessons(id).length || id === LV) return;
    LV = id; DZ.store.set('level', id); syncNav();
  }
  function syncNav() {
    document.querySelector('#nav a[data-nav="course"]').href = '#/' + LV;
    document.querySelector('#nav a[data-nav="corners"]').href = LV === 'beginner' ? '#/buzz' : '#/lines';
    var sw = document.getElementById('lvSwitch');
    if (sw) sw.innerHTML = DZ.openLevels().map(function (l) {
      return '<button type="button" data-lv="' + l.id + '" aria-pressed="' + (l.id === LV) + '">' + esc(l.name) + '</button>';
    }).join('');
  }
  function lvName(id) { var l = DZ.level(id || LV); return l ? l.name : ''; }
  function lvCount(id) { return DZ.lessons(id || LV).length; }

  function doneSet(level) { return DZ.store.get('done:' + level, []); }
  function isDone(level, day) { return doneSet(level).indexOf(day) >= 0; }
  function toggleDone(level, day) {
    var s = doneSet(level), i = s.indexOf(day);
    if (i >= 0) s.splice(i, 1); else s.push(day);
    DZ.store.set('done:' + level, s);
    DZ.doneAt.mark(level, day, i < 0);
    if (DZ.cloud) DZ.cloud.setDone(level, day, i < 0);
    return i < 0;
  }
  // 발송 일정이 정해지기 전이라 '오늘의 Day'는 날짜가 아니라 내 진행 기준: 아직 마치지 않은 가장 앞의 Day(다 마쳤으면 마지막 Day).
  function nextDay(level) {
    var n = DZ.lessons(level).length, set = doneSet(level);
    for (var i = 1; i <= n; i++) { if (!set.some(function (x) { return +x === i; })) return i; }
    return Math.max(1, n);
  }
  function currentDay() { return nextDay(LV); }

  function setNav(key) {
    document.querySelectorAll('#nav a').forEach(function (a) {
      if (a.dataset.nav === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.getElementById('nav').classList.remove('open');
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
  }
  function wrapPage(html) { return '<div class="page"><div class="wrap">' + html + '</div></div>'; }

  // ═════════════════ 홈 ═════════════════
  function viewHome() {
    setNav('home');
    var lessons = DZ.lessons(LV), doneN = doneSet(LV).length;
    var day = nextDay(LV), L = lessons[day - 1], mid = LV !== 'beginner';
    var allDone = doneN >= lessons.length;
    var goLabel = !doneN ? 'Day 1 시작하기' : allDone ? 'Day ' + day + ' 다시 보기' : 'Day ' + day + ' 이어서 학습';
    var story = DZ.extra('stories', day, LV), hz = DZ.extra('hanzi', day, LV), bz = DZ.extra('buzz', day, LV);
    var ln = DZ.extra('lines', day, LV), idm = DZ.extra('idioms', day, LV);
    // 발송 방식이 정해지기 전이라 카드에는 학습 일정 날짜가 아니라 '오늘 날짜'를 보여 준다.
    var now = new Date(), tp = function (n) { return (n < 10 ? '0' : '') + n; };
    var todayStr = now.getFullYear() + '-' + tp(now.getMonth() + 1) + '-' + tp(now.getDate());
    var d = S.prettyDate(todayStr);
    var dm = todayStr.split('-');
    var big = mid ? (idm ? Array.from(idm.zh)[0] : '文') : (hz ? Array.from(hz.radical)[0] : '学');

    var hero =
      '<section class="home-hero" data-enter>' +
        '<div>' +
          '<div class="kicker">사내 중국어 학습지</div>' +
          (LV === 'advanced' ? '<h1>토론하고, 쓰고,<br>깊이 읽는 <em>중국어</em></h1>' : mid ? '<h1>명대사로 읽는<br>요즘 <em>중국어</em></h1>' : '<h1>하루 15분,<br>읽으면서 시작하는 <em>중국어</em></h1>') +
          '<p class="lede">' + (LV === 'advanced'
            ? '고급은 90일. 사회 이슈 찬반 토론, 서면어와 비즈니스 문서, 현대 문학과 고전 명구, 사설·리포트 읽기까지 — HSK 5~6급 수준의 중국어를 매일 한 편씩.'
            : mid
            ? '중급은 90일. 드라마·영화 명대사와 커뮤니티 유행 대사, 성어 이야기, 짧은 읽기와 회의·출장 회화까지 — 실제로 쓰이는 중국어를 텍스트로 매일 조금씩.'
            : '이야기 한 편으로 흥미를 열고, 단어·대화·한자 풀이·요즘 유행어까지. 소리 내지 않아도 자리에서 텍스트로 공부할 수 있게 짰어요. 단어를 누르면 발음도 들을 수 있어요.') + '</p>' +
          '<div class="seg lv-switch" id="lvSwitch" role="group" aria-label="레벨 선택" style="margin-top:22px"></div>' +
          '<div class="actions"><a class="btn primary" href="#/' + LV + '/' + day + '">' + goLabel + '</a><a class="btn" href="#/' + LV + '">' + esc(lvName()) + ' ' + lvCount() + '일 과정 보기</a></div>' +
        '</div>' +
        '<div class="card today-card">' +
          '<div class="bigzh" aria-hidden="true">' + esc(big) + '</div>' +
          '<div class="date"><span class="seal">' + (+dm[1]) + '月<br>' + (+dm[2]) + '日</span><div><b>' + esc(lvName()) + ' · DAY ' + day + (allDone ? ' · 모두 완료' : doneN ? ' · 이어서' : '') + '</b><div class="small" style="color:#CFC6B8">' + esc(d) + ' · 약 ' + L.minutes + '분</div></div></div>' +
          '<h2>' + esc(L.title) + '</h2><div class="sub">' + esc(L.subtitle) + '</div>' +
          '<ul class="today-list">' +
            '<li><span>이야기</span>' + esc(story ? story.title : '') + '</li>' +
            (mid
              ? '<li><span>명대사</span>' + esc(ln ? '“' + ln.zh + '” — ' + ln.source.ko : '') + '</li><li><span>성어</span>' + esc(idm ? idm.zh + ' · ' + idm.ko : '') + '</li>'
              : '<li><span>한자 풀이</span>' + esc(hz ? hz.radical + ' · ' + hz.name : '') + '</li>') +
            '<li><span>오늘의 중단어</span>' + esc(bz ? bz.zh + ' — ' + bz.ko : '') + '</li>' +
          '</ul>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn primary" href="#/' + LV + '/' + day + '">학습 시작</a><a class="btn quiet" href="#/' + LV + '/' + day + '/email">메일 버전</a></div>' +
        '</div>' +
      '</section>';

    var cards = mid ? [
      ['#/' + LV + '/' + day + '#sec-lines', '映', LV === 'advanced' ? '오늘의 명문장·명대사' : '오늘의 명대사', LV === 'advanced' ? '소설·수필·고전 명문과 드라마·영화 명대사. 배경과 쓰임, 일상에서 쓰는 법까지.' : '드라마·영화 명대사와 커뮤니티 유행 대사. 장면과 유행한 이유, 일상에서 쓰는 법까지.', ln ? '<span class="zh">' + esc(ln.zh) + '</span>' : ''],
      ['#/' + LV + '/' + day + '#sec-idioms', '成', '오늘의 성어·관용어', '고사 유래와 함께 외우는 네 글자. 회의·메일에서 쓰는 법도 알려 드려요.', idm ? '<span class="zh">' + esc(idm.zh) + '</span> ' + esc(idm.ko) : ''],
      ['#/' + LV + '/' + day + '#sec-reading', '读', LV === 'advanced' ? '깊이 읽기' : '짧은 읽기', LV === 'advanced' ? '사설·리포트·문학 해설 등 180~300자 글. 모르는 단어는 눌러서 바로 확인.' : '칼럼·메일·뉴스 스타일의 100~180자 단락. 모르는 단어는 눌러서 바로 확인.', esc(L.reading ? L.reading.title : '')],
      ['#/buzz', '潮', '오늘의 중단어', '요즘 중국에서 많이 쓰는 유행어와, 회사에서 써도 되는지까지.', bz ? '<span class="zh">' + esc(bz.zh) + '</span> ' + esc(bz.ko) : ''],
    ] : [
      ['#/' + LV + '/' + day + '#sec-story', '史', '오늘의 中国 이야기', '언어·역사·문화 이야기 한 편으로 오늘 공부의 문을 엽니다.', esc(story ? story.title : '')],
      ['#/' + LV + '/' + day + '#sec-talk', '话', '단어 8개와 대화', '모르는 단어는 눌러서 뜻과 발음을 보고 바로 내 단어장에 담아요.', '<span class="zh">' + esc(L.dialogue.lines[0].zh) + '</span>'],
      ['#/hanzi', hz ? Array.from(hz.radical)[0] : '字', '오늘의 한자 풀이', '물수변·쇠금변처럼 부수의 뜻과, 부수가 바뀌면 달라지는 글자를 풀어 봅니다.', esc(hz ? hz.contrast.title : '')],
      ['#/buzz', '潮', '오늘의 중단어', '요즘 중국에서 많이 쓰는 유행어와, 회사에서 써도 되는지까지.', bz ? '<span class="zh">' + esc(bz.zh) + '</span> ' + esc(bz.ko) : ''],
    ];
    var features =
      '<section class="band"><div class="band-head"><div><div class="kicker">' + esc(lvName()) + ' · 매일 받는 코너</div><h2 style="margin-top:10px">' + (mid ? '명대사부터 뉴스 읽기까지, 한 장에' : '읽을거리부터 유행어까지, 한 장에') + '</h2></div>' +
        '<p class="muted">레슨 본문 앞뒤로 흥미를 붙이는 코너를 배치했어요. 아래는 오늘 실제 내용입니다.</p></div>' +
        '<div class="four">' + cards.map(function (c) {
          return '<a class="card feature" href="' + c[0] + '"><div class="glyph">' + esc(c[1]) + '</div><h3>' + esc(c[2]) + '</h3><p>' + esc(c[3]) + '</p><div class="peek">' + c[4] + '</div></a>';
        }).join('') + '</div></section>';

    var flowItems = mid
      ? [['이야기·명대사', '문화 이야기와 오늘의 대사 (4분)'], ['문법·표현', '핵심 포인트와 예문 (6분)'], ['단어 10개·대화', '탭해서 뜻·발음 확인 (5분)'], ['짧은 읽기', '100~180자 단락 (4분)'], ['성어·퀴즈', '성어·중단어, 4문제 (4분)']]
      : [['이야기로 시작', '배경지식·역사 한 편 (2분)'], ['읽고 이해하기', '핵심 포인트와 예문 (5분)'], ['단어·대화', '탭해서 뜻 확인, 단어장에 담기 (4분)'], ['한자·중단어', '부수 풀이와 유행어 (3분)'], ['써 보기·퀴즈', '터치펜으로 쓰고 3문제 확인 (3분)']];
    var flow =
      '<section class="band" style="padding-top:0"><div class="band-head"><div><div class="kicker">하루 흐름</div><h2 style="margin-top:10px">' + (LV === 'advanced' ? '읽고 생각하는 25분' : mid ? '텍스트로 20분, 말하기는 선택' : '텍스트로 15분, 발음은 선택') + '</h2></div></div>' +
        '<div class="flow">' + flowItems.map(function (f, i) { return '<div><b>0' + (i + 1) + '</b><h4>' + esc(f[0]) + '</h4><p>' + esc(f[1]) + '</p></div>'; }).join('') + '</div></section>';

    var steps =
      '<section class="band" style="padding-top:0"><div class="band-head"><div><div class="kicker">단계별 과정</div><h2 style="margin-top:10px">초급에서 비즈니스까지</h2></div></div>' +
        '<div class="steps">' + C.levels.map(function (l, i) {
          var n = lvCount(l.id);
          return '<a class="card step' + (l.id === LV ? ' open' : '') + '" href="#/' + l.id + '"><span class="no">STEP 0' + (i + 1) + '</span><h3>' + esc(l.name) + '</h3><span class="hsk">' + esc(l.hsk) + '</span><p>' + esc(l.desc) + '</p><span><span class="chip">' + (n ? (doneSet(l.id).length ? doneSet(l.id).length + ' / ' + n + '일 완료' : n + '일 과정') : '준비 중') + '</span></span></a>';
        }).join('') + '</div></section>';

    app.innerHTML = wrapPage(hero + DZ.rewards.band() + features + flow + steps);
    syncNav();
    if (DZ.board && DZ.board.fillDash) DZ.board.fillDash();
    document.getElementById('lvSwitch').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      setLevel(b.dataset.lv); viewHome();
    };
  }

  // ═════════════════ 과정 지도 ═════════════════
  function viewLevel(id) {
    var lv = DZ.level(id); if (!lv) return viewHome();
    setNav('course'); setLevel(id);
    var lessons = DZ.lessons(id), dates = DZ.dates(id), td = doneSet(id).length >= lessons.length ? 0 : nextDay(id), done = doneSet(id).length;
    var mods = lv.modules.map(function (m) {
      var head = '<div class="module-head"><h2>' + esc(m.name) + '</h2><span class="chip ' + (m.status === 'open' ? 'red' : '') + '">Day ' + esc(m.days) + (m.status === 'open' ? '' : ' · 준비 중') + '</span></div>';
      if (m.status !== 'open' || !lessons.length) {
        return '<section class="module">' + head + '<div class="card planned"><h4>다룰 내용</h4><ul>' + m.topics.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div></section>';
      }
      var weeks = {};
      var rng = m.days.split(/[–-]/).map(Number); lessons.filter(function (L) { return L.day >= rng[0] && L.day <= rng[1]; }).forEach(function (L) { (weeks[L.week] = weeks[L.week] || []).push(L); });
      return '<section class="module">' + head + Object.keys(weeks).map(function (w) {
        return '<div class="week-label">' + w + '주차 · ' + esc(weeks[w][0].weekTitle) + '</div><div class="days">' + weeks[w].map(function (L) {
          var cls = 'card day' + (isDone(id, L.day) ? ' done' : '') + (L.day === td ? ' is-today' : '');
          return '<a class="' + cls + '" href="#/' + id + '/' + L.day + '"><span class="d">DAY ' + L.day + (L.day === td ? ' · 이어서' : '') + '</span><b>' + esc(L.title) + '</b><span class="s">' + esc(L.subtitle) + '</span><span class="when">' + S.prettyDate(dates[L.day - 1]) + '</span></a>';
        }).join('') + '</div>';
      }).join('') + '</section>';
    }).join('');
    var meter = lessons.length
      ? '<div class="meter"><div class="small muted">내 진도 <b style="color:var(--ink);font-size:18px">' + done + '</b> / ' + lessons.length + '일</div><div class="bar"><i style="width:' + Math.round(done / lessons.length * 100) + '%"></i></div>' + DZ.rewards.mini() + '</div>'
      : '<span class="chip">준비 중인 과정</span>';
    app.innerHTML = wrapPage('<div class="course-head" data-enter><div><div class="kicker">' + esc(lv.hsk) + '</div><h1 style="margin-top:12px">' + esc(lv.name) + ' 중국어</h1><p class="lede" style="margin-top:12px">' + esc(lv.desc) + '</p></div>' + meter + '</div>' + mods);
  }

  // ═════════════════ 레슨 ═════════════════
  function viewLesson(id, day) {
    var lessons = DZ.lessons(id), L = lessons[day - 1];
    if (!L) return viewLevel(id);
    setNav(day === currentDay() ? 'today' : 'course');
    var lv = DZ.level(id), date = DZ.dates(id)[day - 1];
    setLevel(id);
    var story = DZ.extra('stories', day, id), hz = DZ.extra('hanzi', day, id), bz = DZ.extra('buzz', day, id);
    var ln = DZ.extra('lines', day, id), idm = DZ.extra('idioms', day, id);
    var showPy = DZ.store.get('showPy', true), showKo = DZ.store.get('showKo', true), voice = DZ.voiceOn();
    var src = 'Day ' + day;

    function zhLine(zh, s) { return '<div class="zh zhline" lang="zh-CN">' + DZ.tokens(zh, s) + '</div>'; }
    function exRow(ex, s) {
      return '<div class="ex"><div class="ex-body">' + zhLine(ex.zh, s) + DZ.py(ex.py) + (ex.ko ? '<div class="ko">' + esc(ex.ko) + '</div>' : '') + '</div>' + DZ.say(ex.zh) + '</div>';
    }
    var secs = [];
    var toc = [];
    function sec(key, _no, title, inner, tools, extraCls) {
      var no = String(toc.length + 1).padStart(2, '0'); // 레벨마다 코너 수가 달라 번호는 자동
      toc.push([key, no, title]);
      secs.push('<section class="card sec ' + (extraCls || '') + '" id="sec-' + key + '" aria-labelledby="h-' + key + '"><div class="sec-head"><span class="no">' + no + '</span><h2 id="h-' + key + '">' + esc(title) + '</h2>' + (tools ? '<div class="tools">' + tools + '</div>' : '') + '</div>' + inner + '</section>');
    }

    // 01 이야기
    if (story) {
      sec('story', '01', '오늘의 中国 이야기',
        '<div class="story"><div><span class="chip gold">' + esc(story.tag) + '</span><h3>' + esc(story.title) + '</h3><p class="lead">' + esc(story.lead) + '</p><div class="body">' + story.body.map(function (p) { return '<p>' + S.rich(p) + '</p>'; }).join('') + '</div></div>' +
        '<div class="fact"><div class="num">' + esc(story.fact.num) + '</div><div class="lbl">' + esc(story.fact.label) + '</div></div></div>');
    }
    // 02 공부
    sec('study', '02', '오늘의 공부',
      '<div class="bg-list">' + L.background.map(function (b) { return '<div><h4>' + esc(b.h) + '</h4><p>' + S.rich(b.p) + '</p></div>'; }).join('') + '</div>' +
      L.points.map(function (p) {
        return '<div class="point"><div class="point-head"><h4>' + esc(p.title) + '</h4><p>' + esc(p.desc) + '</p></div>' + (p.examples || []).map(function (ex) { return exRow(ex, src + ' 예문'); }).join('') + '</div>';
      }).join(''));
    // 03 단어
    sec('vocab', '03', '오늘의 단어 ' + L.vocab.length + '개',
      '<p class="hint">＋를 누르면 내 단어장에 담겨요. “가리고 외우기”로 뜻을 가린 채 복습할 수 있어요.</p>' +
      '<div class="vocab" id="vocab">' + L.vocab.map(function (v) {
        var on = DZ.nb.has(v.zh);
        return '<div class="vc" data-zh="' + esc(v.zh) + '"><button class="add' + (on ? ' on' : '') + '" type="button" aria-label="' + esc(v.zh) + ' 단어장에 담기">' + (on ? '✓' : '+') + '</button><span class="zh" lang="zh-CN">' + esc(v.zh) + '</span>' + DZ.py(v.py) + '<span class="ko">' + esc(v.ko) + '</span>' + DZ.say(v.zh) + '</div>';
      }).join('') + '</div>',
      '<button class="btn sm" type="button" id="vCover" aria-pressed="false">가리고 외우기</button><button class="btn sm" type="button" id="vAll">🔊 전체 듣기</button><button class="btn sm" type="button" id="vAddAll">전체 담기</button>');
    // 04 대화
    sec('talk', '04', '오늘의 대화',
      '<div class="scene">상황 · ' + esc(L.dialogue.scene) + '</div><p class="hint" style="margin-top:0">점선 밑줄 단어를 누르면 뜻을 보고 단어장에 담을 수 있어요.</p>' +
      L.dialogue.lines.map(function (l) {
        var a = l.s === 'A' || l.s === '나';
        return '<div class="line"><span class="who' + (a ? ' a' : '') + '">' + esc(l.s) + '</span><div>' + zhLine(l.zh, src + ' 대화') + DZ.py(l.py) + '<div class="ko">' + esc(l.ko) + '</div></div>' + DZ.say(l.zh) + '</div>';
      }).join(''),
      '<button class="btn sm" type="button" id="dAll">🔊 전체 듣기</button>');
    // (중급) 짧은 읽기
    if (L.reading) {
      sec('reading', '', '짧은 읽기',
        '<div class="reading"><h3 class="read-title">' + esc(L.reading.title) + '</h3>' +
        '<div class="read-zh zh" lang="zh-CN">' + DZ.tokens(L.reading.zh, src + ' 읽기') + '</div>' +
        '<details class="read-more"><summary>병음 보기</summary><p class="read-py">' + S.tonePinyin(L.reading.py, 'class') + '</p></details>' +
        '<details class="read-more"><summary>해석 보기</summary><p class="read-ko">' + esc(L.reading.ko) + '</p></details></div>',
        '<button class="btn sm" type="button" id="rSay">🔊 읽어 주기</button>');
    }
    // (중급) 오늘의 명대사
    if (ln) {
      var lnSaved = DZ.nb.has(ln.zh);
      sec('lines', '', id === 'advanced' ? '오늘의 명문장·명대사' : '오늘의 명대사',
        '<div class="quote">' +
          '<div class="quote-src"><span class="chip red">' + esc(ln.source.type) + '</span><b>' + esc(ln.source.ko) + '</b>' + (ln.source.year ? '<span class="muted small">' + esc(ln.source.year) + '</span>' : '') + '</div>' +
          '<blockquote class="quote-zh" lang="zh-CN">' + DZ.tokens(ln.zh, src + ' 명대사') + '</blockquote>' +
          DZ.py(ln.py) + '<div class="quote-ko">' + esc(ln.ko) + '</div>' +
          '<div class="quote-who">— ' + esc(ln.who) + '</div>' +
        '</div>' +
        '<div class="quote-grid">' +
          '<div><h4>어떤 장면?</h4><p>' + esc(ln.context) + '</p></div>' +
          '<div><h4>왜 유행했나</h4><p>' + esc(ln.why) + '</p></div>' +
        '</div>' +
        '<div class="quote-words">' + (ln.words || []).map(function (w) { return '<span><b lang="zh-CN">' + esc(w.zh) + '</b><i style="font-style:normal">' + S.tonePinyin(w.py, 'class') + ' · ' + esc(w.ko) + '</i></span>'; }).join('') + '</div>' +
        '<div class="usage-box"><div class="kicker">이렇게 써 보세요</div><div class="zh zhline" lang="zh-CN">' + DZ.tokens(ln.use.zh, src + ' 명대사') + '</div>' + DZ.py(ln.use.py) + '<div class="ko">' + esc(ln.use.ko) + '</div></div>',
        '<button class="btn sm" type="button" data-say="' + esc(ln.zh) + '" id="lnSay">🔊 듣기</button><button class="btn sm' + (lnSaved ? ' ink' : '') + '" type="button" id="lnSave">' + (lnSaved ? '✓ 단어장에 있음' : '+ 대사 담기') + '</button>');
    }
    // (중급) 오늘의 성어·관용어
    if (idm) {
      sec('idioms', '', '오늘의 성어·관용어',
        '<div class="idiom">' +
          '<div class="tiles" lang="zh-CN">' + Array.from(idm.zh).map(function (c) { return '<button type="button" class="tile tok" data-tok="' + esc(c) + '" data-src="' + esc(src + ' 성어') + '">' + esc(c) + '</button>'; }).join('') + '</div>' +
          '<div class="idiom-body">' + DZ.py(idm.py) + '<div class="idiom-ko">' + esc(idm.ko) + '</div>' +
            '<p class="muted small" style="margin-top:6px">글자 그대로: ' + esc(idm.literal) + (idm.similar ? ' · 비슷한 우리말: ' + esc(idm.similar) : '') + '</p></div>' +
        '</div>' +
        '<div class="quote-grid"><div><h4>유래</h4><p>' + esc(idm.origin) + '</p></div><div><h4>언제 쓰나</h4><p>' + esc(idm.usage) + '</p></div></div>' +
        '<div class="usage-box"><div class="kicker">예문</div><div class="zh zhline" lang="zh-CN">' + DZ.tokens(idm.ex.zh, src + ' 성어') + '</div>' + DZ.py(idm.ex.py) + '<div class="ko">' + esc(idm.ex.ko) + '</div></div>',
        '<button class="btn sm" type="button" id="idSave">' + (DZ.nb.has(idm.zh) ? '✓ 단어장에 있음' : '+ 단어장에 담기') + '</button>');
    }
    // 05 한자 풀이
    if (hz) {
      sec('hanzi', '05', '오늘의 한자 풀이',
        '<div class="hz"><div class="rad-col"><div class="rad"><span class="g" lang="zh-CN">' + esc(hz.radical) + '</span></div><div><div class="rad-name">' + esc(hz.name) + '</div><div class="rad-mean">' + esc(hz.meaning) + '</div></div></div>' +
        '<div><p class="hz-intro">' + esc(hz.intro) + '</p><div class="hz-words">' + hz.words.map(function (w) {
          return '<div class="hw"><span class="zh" lang="zh-CN">' + DZ.tokens(w.zh, src + ' 한자 풀이') + '</span>' + DZ.py(w.py) + '<span class="ko">' + esc(w.ko) + '</span><span class="why">' + esc(w.why) + '</span></div>';
        }).join('') + '</div></div></div>' +
        '<div class="family"><h4>' + esc(hz.contrast.title) + '</h4><div class="family-row"><div class="base" lang="zh-CN">' + esc(hz.contrast.base) + '</div><div class="branches">' + hz.contrast.items.map(function (it) {
          return '<div class="br"><span class="zh" lang="zh-CN">' + DZ.tokens(it.zh, src + ' 한자 풀이') + '</span><div><span class="part">' + esc(it.part) + '</span>' + DZ.py(it.py) + '<div class="ko">' + esc(it.ko) + '</div></div></div>';
        }).join('') + '</div></div></div>');
    }
    // 06 중단어
    if (bz) {
      var saved = DZ.nb.has(bz.zh);
      sec('buzz', '06', '오늘의 중단어',
        '<div class="buzz-grid"><div><div class="kicker">' + esc(bz.tag) + '</div><div class="word" lang="zh-CN">' + esc(bz.zh) + '</div><div class="wpy">' + S.tonePinyin(bz.py, 'class').replace(/class="t(\d)"/g, 'style="color:#fff;font-weight:700"') + '</div><div class="wko">' + esc(bz.ko) + '</div>' +
          '<div class="badges"><span class="chip ' + bz.office + '">' + esc(DZ.officeLabel[bz.office]) + '</span></div>' +
          '<div style="margin-top:22px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm' + (saved ? ' on' : '') + '" type="button" id="bzSave">' + (saved ? '✓ 단어장에 있음' : '+ 단어장에 담기') + '</button><a class="btn sm" href="#/buzz">지난 중단어 모두 보기</a></div></div>' +
        '<div><div class="parts">' + bz.parts.map(function (p) { return '<span><b lang="zh-CN">' + esc(p.c) + '</b><i>' + esc(p.py) + ' · ' + esc(p.ko) + '</i></span>'; }).join('') + '</div>' +
          '<p class="story-t">' + esc(bz.story) + '</p>' +
          '<div class="usage"><div class="zh">' + DZ.tokens(bz.ex.zh, src + ' 중단어') + '</div><div class="py">' + esc(bz.ex.py) + '</div><div class="ko">' + esc(bz.ex.ko) + '</div></div></div></div>',
        '', 'buzz');
    }
    // 07 써 보기
    sec('write', '07', '써 보기', '<p class="hint">태블릿 펜이나 손가락으로 직접 써 보세요. 마우스로도 됩니다.</p><div id="writeHost"></div>');
    // 08 퀴즈
    sec('quiz', '08', '확인 퀴즈',
      L.quiz.map(function (q, qi) {
        return '<div class="q" data-q="' + qi + '"><div class="q-t"><span>Q' + (qi + 1) + '</span>' + esc(q.q) + '</div><div class="opts">' + q.options.map(function (o, oi) { return '<button class="opt" type="button" data-opt="' + oi + '">' + esc(o) + '</button>'; }).join('') + '</div><div class="explain" hidden></div></div>';
      }).join(''), '<span class="score-pill" id="qScore"></span>');
    // 09 팁·미션
    sec('mission', '09', '팁 · 오늘의 미션',
      '<div class="tipbox"><div class="tip"><h4>💡 ' + esc(L.tip.title) + '</h4><p>' + esc(L.tip.body) + '</p></div><div class="mission"><h4>오늘의 미션</h4><p>' + esc(L.mission) + '</p></div></div>' +
      '<div class="notice voice-only" style="margin-top:14px;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><span>🎙 오늘 단어로 <b>발음 챌린지</b>에 도전해 보세요. 말한 내용을 정확도(%)로 채점해요.</span><a class="btn sm primary" href="#/speak/day/' + day + '">챌린지 시작</a></div>');

    var done = isDone(id, day);
    var tocHtml = '<nav class="toc" aria-label="이 학습지 목차"><a class="back" href="#/' + id + '">← ' + esc(lv.name) + ' 전체 과정</a>' +
      '<div class="toc-links">' + toc.map(function (t) { return '<a href="#sec-' + t[0] + '" data-sec="' + t[0] + '"><span class="n">' + t[1] + '</span>' + esc(t[2].replace(/ \d+개$/, '')) + '</a>'; }).join('') + '</div>' +
      '<div class="opts">' +
        '<label class="toggle">병음 보기<input type="checkbox" id="tPy"' + (showPy ? ' checked' : '') + '></label>' +
        '<label class="toggle">해석 보기<input type="checkbox" id="tKo"' + (showKo ? ' checked' : '') + '></label>' +
        '<label class="toggle"><span>누르면 발음 듣기<small>단어·카드를 누르면 바로 재생</small></span><input type="checkbox" id="tTap"' + (DZ.tapSpeak() ? ' checked' : '') + '></label>' +
        '<label class="toggle"><span>말하기 챌린지<small>내 발음 정확도 채점 안내 표시</small></span><input type="checkbox" id="tVoice"' + (voice ? ' checked' : '') + '></label>' +
      '</div></nav>';

    app.innerHTML = wrapPage(
      '<div class="lesson' + (showPy ? '' : ' no-py') + (showKo ? '' : ' no-ko') + (voice ? ' voice' : '') + '" id="lesson">' + tocHtml +
      '<div class="lesson-main">' +
        '<header class="card lhero" data-enter><div class="meta"><span class="chip red">' + esc(lv.name) + ' · DAY ' + L.day + '</span><span class="chip">' + L.week + '주차 ' + esc(L.weekTitle) + '</span><span class="chip">약 ' + L.minutes + '분</span>' + (date ? '<span class="chip">' + S.prettyDate(date) + '</span>' : '') + '</div>' +
          '<h1>' + esc(L.title) + '</h1><p class="sub">' + esc(L.subtitle) + '</p>' +
          '<ol class="goals">' + L.goals.map(function (g, i) { return '<li data-n="목표 ' + (i + 1) + '">' + esc(g) + '</li>'; }).join('') + '</ol></header>' +
        secs.join('') +
        '<div class="pager">' +
          '<a class="btn" href="#/' + id + '/' + (day - 1) + '"' + (day > 1 ? '' : ' aria-disabled="true"') + '>← 이전 Day</a>' +
          '<span style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><a class="btn quiet" href="#/' + id + '/' + day + '/email">✉ 메일 버전</a><button class="btn done-btn' + (done ? ' is-done' : '') + '" type="button" id="doneBtn">' + (done ? '✓ 학습 완료' : '학습 완료 표시') + '</button></span>' +
          '<a class="btn primary" href="#/' + id + '/' + (day + 1) + '"' + (day < lessons.length ? '' : ' aria-disabled="true"') + '>다음 Day →</a>' +
        '</div>' +
      '</div></div>');

    var root = document.getElementById('lesson');
    // 옵션
    document.getElementById('tPy').onchange = function (e) { root.classList.toggle('no-py', !e.target.checked); DZ.store.set('showPy', e.target.checked); };
    document.getElementById('tKo').onchange = function (e) { root.classList.toggle('no-ko', !e.target.checked); DZ.store.set('showKo', e.target.checked); };
    document.getElementById('tVoice').onchange = function (e) {
      root.classList.toggle('voice', e.target.checked); DZ.store.set('voice', e.target.checked);
      DZ.toast(e.target.checked ? '말하기 챌린지 안내를 켰어요' : '말하기 챌린지 안내를 껐어요');
    };
    document.getElementById('tTap').onchange = function (e) {
      DZ.store.set('tapSpeak', e.target.checked);
      DZ.toast(e.target.checked ? '단어를 누르면 발음이 나와요' : '단어를 눌러도 소리는 나지 않아요 (🔊 버튼으로 듣기)');
    };
    // 목차 하이라이트
    var links = root.querySelectorAll('.toc a[data-sec]');
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) links.forEach(function (a) { a.classList.toggle('on', a.dataset.sec === en.target.id.slice(4)); }); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    root.querySelectorAll('.sec').forEach(function (s) { io.observe(s); });
    links.forEach(function (a) { a.onclick = function (e) { e.preventDefault(); document.getElementById('sec-' + a.dataset.sec).scrollIntoView({ behavior: 'smooth' }); }; });

    // 단어 카드
    var vocab = document.getElementById('vocab');
    vocab.addEventListener('click', function (e) {
      var card = e.target.closest('.vc'); if (!card) return;
      var v = L.vocab.filter(function (x) { return x.zh === card.dataset.zh; })[0];
      if (e.target.closest('.add')) {
        var on = DZ.nb.toggle({ zh: v.zh, py: v.py, ko: v.ko, src: src + ' 단어' });
        var b = e.target.closest('.add'); b.classList.toggle('on', on); b.textContent = on ? '✓' : '+';
        DZ.toast(on ? '“' + v.zh + '” 단어장에 담았어요' : '단어장에서 뺐어요'); return;
      }
      if (e.target.closest('.say')) return;
      if (vocab.classList.contains('cover')) card.classList.toggle('peek');
      if (DZ.tapSpeak()) DZ.tts.speak(v.zh, card.querySelector('.say'));
    });
    document.getElementById('vCover').onclick = function () {
      var on = vocab.classList.toggle('cover');
      vocab.querySelectorAll('.vc').forEach(function (c) { c.classList.remove('peek'); });
      this.setAttribute('aria-pressed', String(on)); this.textContent = on ? '모두 보기' : '가리고 외우기';
      if (on) DZ.toast('카드를 누르면 뜻이 보여요');
    };
    document.getElementById('vAddAll').onclick = function () {
      var n = 0; L.vocab.forEach(function (v) { if (DZ.nb.add({ zh: v.zh, py: v.py, ko: v.ko, src: src + ' 단어' })) n++; });
      vocab.querySelectorAll('.add').forEach(function (b) { b.classList.add('on'); b.textContent = '✓'; });
      DZ.toast(n ? n + '개 단어를 담았어요' : '이미 모두 담겨 있어요');
    };
    document.getElementById('vAll').onclick = function () { DZ.tts.sequence(L.vocab.map(function (v) { return { text: v.zh }; })); };
    document.getElementById('dAll').onclick = function () {
      var btns = root.querySelectorAll('#sec-talk .say');
      DZ.tts.sequence(L.dialogue.lines.map(function (l, i) { return { text: l.zh, btn: btns[i] }; }));
    };
    root.addEventListener('click', function (e) { var b = e.target.closest('.say'); if (b) DZ.tts.speak(b.dataset.say, b); });
    // 중단어 저장
    // 중급 코너 버튼
    function saveBtn(btnId, entry, onLabel, offLabel) {
      var b = document.getElementById(btnId); if (!b) return;
      b.onclick = function () {
        var on = DZ.nb.toggle(entry);
        b.classList.toggle('ink', on); b.textContent = on ? '✓ 단어장에 있음' : offLabel;
        DZ.toast(on ? onLabel : '단어장에서 뺐어요');
      };
    }
    if (ln) saveBtn('lnSave', { zh: ln.zh, py: ln.py, ko: ln.ko + ' — ' + ln.source.ko, src: src + ' 명대사' }, '명대사를 단어장에 담았어요', '+ 대사 담기');
    if (idm) saveBtn('idSave', { zh: idm.zh, py: idm.py, ko: idm.ko, src: src + ' 성어' }, '“' + idm.zh + '” 단어장에 담았어요', '+ 단어장에 담기');
    var rSay = document.getElementById('rSay');
    if (rSay) rSay.onclick = function () { DZ.tts.speak(L.reading.zh, rSay); };
    var lnSay = document.getElementById('lnSay');
    if (lnSay) lnSay.onclick = function (e) { e.stopPropagation(); DZ.tts.speak(ln.zh, lnSay); };
    var bzBtn = document.getElementById('bzSave');
    if (bzBtn) bzBtn.onclick = function () {
      var on = DZ.nb.toggle({ zh: bz.zh, py: bz.py, ko: bz.ko, src: src + ' 중단어' });
      this.classList.toggle('on', on); this.textContent = on ? '✓ 단어장에 있음' : '+ 단어장에 담기';
    };
    // 써 보기 — 오늘 단어의 글자 + 한자 풀이 글자
    var chars = [];
    function pushChars(zh, py, ko) {
      var cs = Array.from(zh).filter(function (c) { return DailyDict.HAN.test(c); });
      var syl = DailyDict.syllables(py);
      cs.forEach(function (c, i) { chars.push({ zh: c, py: cs.length === syl.length ? syl[i] : (DZ.dict.charPy[c] || ''), ko: cs.length === 1 ? ko : zh + ' (' + ko + ')의 한 글자' }); });
    }
    L.vocab.forEach(function (v) { pushChars(v.zh, v.py, v.ko); });
    if (hz) hz.words.forEach(function (w) { pushChars(w.zh, w.py, w.ko); });
    DZ.writepad(document.getElementById('writeHost'), { chars: chars.slice(0, 18) });
    // 퀴즈
    var correct = 0, answered = 0;
    root.querySelectorAll('.q').forEach(function (qel) {
      var q = L.quiz[+qel.dataset.q];
      qel.querySelectorAll('.opt').forEach(function (o) {
        o.onclick = function () {
          if (qel.dataset.done) return; qel.dataset.done = '1';
          var pick = +o.dataset.opt;
          qel.querySelectorAll('.opt')[q.answer].classList.add('right');
          if (pick !== q.answer) o.classList.add('wrong'); else correct++;
          answered++;
          var ex = qel.querySelector('.explain'); ex.hidden = false; ex.textContent = (pick === q.answer ? '정답! ' : '아쉬워요. ') + q.explain;
          document.getElementById('qScore').textContent = correct + ' / ' + L.quiz.length + ' 정답';
          if (answered === L.quiz.length) {
            if (DZ.cloud) DZ.cloud.setQuiz(id, day, correct, L.quiz.length);
            if (correct === L.quiz.length) DZ.toast('🎉 퀴즈 만점!');
          }
        };
      });
    });
    document.getElementById('doneBtn').onclick = function () {
      var now = toggleDone(id, day);
      this.classList.toggle('is-done', now); this.textContent = now ? '✓ 학습 완료' : '학습 완료 표시';
      if (now) { var rw = DZ.rewards.compute(); DZ.toast('Day ' + day + ' 완료! 加油！ ★ ' + rw.stars + ' · 연속 ' + rw.streak + '일'); }
    };
  }

  // ═════════════════ 메일 미리보기 ═════════════════
  function emailHtml(id, day) {
    var L = DZ.lessons(id)[day - 1], lv = DZ.level(id), base = location.href.split('#')[0];
    return S.renderEmail(L, {
      program: C.program, levelName: lv.name, date: DZ.dates(id)[day - 1], webUrl: base + '#/' + id + '/' + day,
      story: DZ.extra('stories', day, id), hanzi: DZ.extra('hanzi', day, id), buzz: DZ.extra('buzz', day, id),
      lines: DZ.extra('lines', day, id), idioms: DZ.extra('idioms', day, id),
    });
  }
  function viewEmail(id, day) {
    if (!DZ.lessons(id)[day - 1]) return viewLevel(id);
    setNav('course');
    var html = emailHtml(id, day), n = DZ.lessons(id).length;
    app.innerHTML = wrapPage(
      '<a class="link small" href="#/' + id + '/' + day + '">← Day ' + day + ' 웹 학습지로</a>' +
      '<h1 style="margin:14px 0 8px;font-size:clamp(28px,3.4vw,40px)">메일 버전 미리보기</h1>' +
      '<p class="muted" style="max-width:70ch">표와 인라인 스타일로만 만든 메일용 HTML이라 Outlook에서도 레이아웃이 유지돼요. 전체 발송분은 <code>node tools/build-emails.js --base-url=사내주소</code>로 한 번에 만듭니다.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:20px 0"><button class="btn primary" type="button" id="copyHtml">HTML 복사</button><button class="btn" type="button" id="dlHtml">.html 내려받기</button>' +
      '<a class="btn quiet" href="#/' + id + '/' + (day - 1) + '/email"' + (day > 1 ? '' : ' aria-disabled="true"') + '>← Day ' + (day - 1) + '</a><a class="btn quiet" href="#/' + id + '/' + (day + 1) + '/email"' + (day < n ? '' : ' aria-disabled="true"') + '>Day ' + (day + 1) + ' →</a></div>' +
      '<iframe class="mail-frame" id="mailFrame" title="메일 미리보기"></iframe>');
    document.getElementById('mailFrame').srcdoc = html;
    document.getElementById('copyHtml').onclick = function () {
      (navigator.clipboard ? navigator.clipboard.writeText(html) : Promise.reject()).then(function () { DZ.toast('메일 HTML을 복사했어요'); }, function () { DZ.toast('복사 권한이 없어요 — 내려받기를 이용하세요'); });
    };
    document.getElementById('dlHtml').onclick = function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      a.download = id + '-day-' + String(day).padStart(2, '0') + '.html'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
  }

  // ═════════════════ 내 단어장 ═════════════════
  function viewNotebook(filter) {
    setNav('notebook');
    var all = DZ.nb.all(), known = all.filter(function (w) { return w.known; }).length;
    filter = filter || DZ.store.get('nbFilter', 'all');
    var q = (viewNotebook.q || '').trim();
    var list = all.filter(function (w) {
      if (filter === 'learning' && w.known) return false;
      if (filter === 'known' && !w.known) return false;
      return !q || (w.zh + w.py + w.ko).toLowerCase().indexOf(q.toLowerCase()) >= 0;
    });
    var rows = list.length ? list.map(function (w) {
      return '<div class="card nb-row' + (w.known ? ' known' : '') + '" data-zh="' + esc(w.zh) + '"><span class="zh" lang="zh-CN">' + esc(w.zh) + '</span>' +
        '<div>' + (w.py ? DZ.py(w.py) : '') + '<div class="ko">' + esc(w.ko || '(뜻 미입력)') + '</div><div class="src">' + esc(w.src || '') + '</div></div>' +
        '<div class="acts"><button class="btn sm" type="button" data-act="say" aria-label="' + esc(w.zh) + ' 듣기">🔊 듣기</button><a class="btn sm" href="#/write/' + encodeURIComponent(w.zh) + '">✍ 써 보기</a><button class="btn sm" type="button" data-act="known">' + (w.known ? '다시 외우기' : '외웠어요') + '</button><button class="btn sm quiet" type="button" data-act="del" aria-label="' + esc(w.zh) + ' 삭제">삭제</button></div></div>';
    }).join('') : '<div class="empty"><div class="zh">词</div><p style="margin-top:8px">' + (all.length ? '조건에 맞는 단어가 없어요.' : '아직 담은 단어가 없어요. 학습지의 단어·대화에서 모르는 단어를 눌러 담아 보세요.') + '</p>' + (all.length ? '' : '<a class="btn primary" style="margin-top:18px" href="#/' + LV + '/' + currentDay() + '#sec-talk">오늘 대화 보러 가기</a>') + '</div>';

    app.innerHTML = wrapPage(
      '<div class="nb-head" data-enter><div><div class="kicker">My Vocabulary</div><h1 style="margin-top:12px">내 단어장</h1><p class="lede" style="margin-top:10px">학습지에서 담은 단어가 모여요. ' + (DZ.cloud && DZ.cloud.user ? '계정에 저장돼 다른 기기에서도 볼 수 있어요.' : (DZ.cloud && DZ.cloud.enabled ? '지금은 이 브라우저에만 저장돼요. <a class="link" href="#/account">로그인</a>하면 어느 기기에서든 이어서 볼 수 있어요.' : '이 브라우저에만 저장돼요.')) + '</p></div>' +
        '<div class="stats"><div><b>' + all.length + '</b><span>담은 단어</span></div><div><b>' + (all.length - known) + '</b><span>외우는 중</span></div><div><b>' + known + '</b><span>외웠어요</span></div></div></div>' +
      '<form class="card add-form" id="addForm"><label class="field">한자<input name="zh" required placeholder="예: 经理" lang="zh-CN"></label><label class="field">병음<input name="py" placeholder="예: jīnglǐ"></label><label class="field">뜻<input name="ko" placeholder="예: 매니저"></label><button class="btn ink" type="submit">직접 추가</button></form>' +
      '<div class="nb-bar"><div class="seg" role="group" aria-label="보기">' + [['all', '전체'], ['learning', '외우는 중'], ['known', '외웠어요']].map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (filter === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
        '<input class="search" id="nbSearch" type="search" placeholder="한자·병음·뜻으로 찾기" value="' + esc(q) + '" aria-label="단어 찾기">' +
        '<a class="btn primary" href="#/notebook/review"' + (all.length ? '' : ' aria-disabled="true"') + '>카드로 복습</a>' +
        '<a class="btn" href="#/speak/notebook"' + (all.length ? '' : ' aria-disabled="true"') + '>🎙 발음 챌린지</a>' +
        '<button class="btn quiet" type="button" id="nbCsv"' + (all.length ? '' : ' disabled') + '>CSV 내보내기</button></div>' +
      '<div class="nb-list" id="nbList">' + rows + '</div>');

    document.getElementById('addForm').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, zh = f.zh.value.trim(); if (!zh) return;
      var w = DZ.dict.lookup(zh);
      var ok = DZ.nb.add({ zh: zh, py: f.py.value.trim() || (w && w.py) || '', ko: f.ko.value.trim() || (w && w.ko) || '', src: '직접 추가' });
      DZ.toast(ok ? '“' + zh + '”을(를) 추가했어요' : '이미 있는 단어예요'); viewNotebook(filter);
    };
    document.querySelectorAll('.nb-bar .seg button').forEach(function (b) { b.onclick = function () { DZ.store.set('nbFilter', b.dataset.f); viewNotebook(b.dataset.f); }; });
    var sIn = document.getElementById('nbSearch');
    sIn.oninput = function () { viewNotebook.q = sIn.value; var pos = sIn.selectionStart; viewNotebook(filter); var n = document.getElementById('nbSearch'); n.focus(); n.setSelectionRange(pos, pos); };
    document.getElementById('nbList').onclick = function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var zh = b.closest('.nb-row').dataset.zh;
      if (b.dataset.act === 'say') { DZ.tts.speak(zh); return; }
      if (b.dataset.act === 'del') { DZ.nb.remove(zh); DZ.toast('삭제했어요'); }
      else { var w = DZ.nb.all().filter(function (x) { return x.zh === zh; })[0]; DZ.nb.update(zh, { known: !w.known }); }
      viewNotebook(filter);
    };
    document.getElementById('nbCsv').onclick = function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([DZ.nb.csv()], { type: 'text/csv' }));
      a.download = '내단어장.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
  }

  function viewReview() {
    setNav('notebook');
    var list = DZ.nb.all().filter(function (w) { return !w.known; });
    if (!list.length) list = DZ.nb.all();
    if (!list.length) { location.hash = '#/notebook'; return; }
    list = list.slice().sort(function () { return Math.random() - 0.5; });
    var i = 0, shown = false;
    function draw() {
      var w = list[i];
      app.innerHTML = wrapPage('<a class="link small" href="#/notebook">← 내 단어장</a>' +
        '<div class="card flash" style="margin-top:20px" data-enter><div class="kicker">' + (i + 1) + ' / ' + list.length + '</div>' +
        '<div class="zh" lang="zh-CN" style="margin-top:16px">' + esc(w.zh) + '</div>' +
        '<div class="reveal">' + (shown ? (w.py ? DZ.py(w.py) : '') + '<div class="ko">' + esc(w.ko || '(뜻 미입력)') + '</div>' : '<p class="muted">뜻을 떠올려 본 뒤 확인하세요</p>') + '</div>' +
        (shown
          ? '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" type="button" id="fAgain">아직 헷갈려요</button><button class="btn primary" type="button" id="fKnow">외웠어요</button></div>'
          : '<button class="btn ink" type="button" id="fShow">뜻 확인하기</button>') +
        '<div style="margin-top:14px"><button class="btn sm quiet" type="button" id="fSay">🔊 발음 듣기</button></div>' +
        '</div>');
      document.getElementById('fSay').onclick = function () { DZ.tts.speak(w.zh); };
      if (shown && DZ.tapSpeak()) DZ.tts.speak(w.zh);
      if (shown) {
        document.getElementById('fAgain').onclick = function () { nextCard(); };
        document.getElementById('fKnow').onclick = function () { DZ.nb.update(w.zh, { known: true }); nextCard(); };
      } else document.getElementById('fShow').onclick = function () { shown = true; draw(); };
    }
    function nextCard() {
      shown = false; i++;
      if (i >= list.length) { DZ.toast('복습 완료!'); location.hash = '#/notebook'; return; }
      draw();
    }
    draw();
  }

  // ═════════════════ 코너 모음 ═════════════════
  // 코너 모음 — 레벨에 따라 중단어·한자 풀이 / 명대사·성어·중단어
  var CORNERS = {
    buzz: { name: '중단어', kicker: 'Trending Chinese', title: '오늘의 중단어 모음', lede: '요즘 중국 SNS와 직장에서 많이 쓰는 말들. 회사에서 써도 되는지도 함께 표시했어요.' },
    hanzi: { name: '한자 풀이', kicker: 'Radicals', title: '한자 풀이 모음', lede: '부수 하나를 알면 처음 보는 글자도 뜻을 짐작할 수 있어요. 같은 소리 부분에 부수만 바뀌면 뜻이 어떻게 달라지는지도 비교해 보세요.' },
    lines: { name: '명대사·명문장', kicker: 'Famous Lines', title: '명대사·명문장 모음', lede: '중국 드라마·영화·예능의 명대사와 커뮤니티 유행 대사, 소설·수필·고전의 명문장까지. 배경과 쓰임, 일상에서 쓰는 법을 함께 담았어요.' },
    idioms: { name: '성어·관용어', kicker: 'Idioms', title: '성어·관용어 모음', lede: '네 글자에 담긴 옛이야기와 생활 속 관용 표현. 회의·메일에서 쓰는 법까지.' },
  };
  function viewCorner(kind) {
    setNav('corners');
    var kinds = (LV === 'beginner' ? ['buzz', 'hanzi'] : ['lines', 'idioms', 'buzz']).filter(function (k) { return DZ.extras(k, LV).length; });
    if (kinds.indexOf(kind) < 0) kind = kinds[0];
    var meta = CORNERS[kind], td = currentDay();
    var items = DZ.extras(kind, LV).filter(function (x) { return x.day <= lvCount(); });
    function card(x) {
      var href = '#/' + LV + '/' + x.day + '#sec-' + kind, today = x.day === td;
      var head = '<span class="d">DAY ' + x.day + (today ? ' · 오늘' : '') + '</span>';
      var body;
      if (kind === 'buzz') body = '<span class="w" lang="zh-CN">' + esc(x.zh) + '</span><span class="small muted">' + esc(x.py) + '</span><p><b style="color:var(--ink)">' + esc(x.ko) + '</b></p><span style="margin-top:auto"><span class="chip ' + (x.office === 'ok' ? 'jade' : x.office === 'caution' ? 'red' : 'gold') + '">' + esc(DZ.officeLabel[x.office]) + '</span></span>';
      else if (kind === 'hanzi') body = '<span class="w serif" lang="zh-CN">' + esc(x.radical) + '</span><b style="font-family:var(--serif)">' + esc(x.name) + '</b><p>' + esc(x.meaning) + '</p><p class="zh" lang="zh-CN" style="margin-top:auto;font-size:20px;color:var(--red)">' + esc(x.contrast.items.map(function (i) { return i.zh; }).join(' · ')) + '</p>';
      else if (kind === 'lines') body = '<span class="chip red" style="align-self:flex-start">' + esc(x.source.type) + ' · ' + esc(x.source.ko) + '</span><span class="w" lang="zh-CN" style="font-family:var(--zh);font-size:28px;margin-top:8px">“' + esc(x.zh) + '”</span><p><b style="color:var(--ink)">' + esc(x.ko) + '</b></p>';
      else body = '<span class="w serif" lang="zh-CN" style="font-size:40px">' + esc(x.zh) + '</span><span class="small muted">' + esc(x.py) + '</span><p><b style="color:var(--ink)">' + esc(x.ko) + '</b></p><p class="small" style="margin-top:auto">' + esc(x.literal || '') + '</p>';
      return '<a class="card arc' + (today ? ' is-today' : '') + '" href="' + href + '">' + head + body + '</a>';
    }
    app.innerHTML = wrapPage('<div data-enter><div class="kicker">' + esc(lvName()) + ' · ' + esc(meta.kicker) + '</div><h1 style="margin-top:12px">' + esc(meta.title) + '</h1><p class="lede" style="margin:12px 0 22px">' + esc(meta.lede) + '</p></div>' +
      '<div class="seg" role="tablist" aria-label="코너" style="margin-bottom:24px">' + kinds.map(function (k) { return '<a class="seg-a" role="tab" href="#/' + k + '" aria-selected="' + (k === kind) + '">' + esc(CORNERS[k].name) + '</a>'; }).join('') +
      '</div><div class="grid-3">' + items.map(card).join('') + '</div>');
  }

  // ═════════════════ 써 보기 단독 ═════════════════
  function viewWrite(arg) {
    setNav('notebook');
    var src = decodeURIComponent(arg || '');
    var chars = [];
    function push(zh) {
      var w = DZ.dict.lookup(zh) || DZ.nb.all().filter(function (x) { return x.zh === zh; })[0];
      Array.from(zh).filter(function (c) { return DailyDict.HAN.test(c); }).forEach(function (c) {
        var cw = DZ.dict.lookup(c);
        chars.push({ zh: c, py: (cw && cw.py) || DZ.dict.charPy[c] || '', ko: (cw && cw.ko) || (w ? zh + ' (' + w.ko + ')' : ''), word: zh });
      });
    }
    if (src) push(src);
    DZ.nb.all().slice(0, 12).forEach(function (w) { push(w.zh); });
    if (!chars.length) DZ.lessons(LV)[currentDay() - 1].vocab.forEach(function (v) { push(v.zh); });
    app.innerHTML = wrapPage('<a class="link small" href="javascript:history.back()">← 돌아가기</a><div data-enter><h1 style="margin:14px 0 8px;font-size:clamp(28px,3.4vw,40px)">써 보기</h1><p class="muted" style="margin-bottom:24px">선택한 단어와 내 단어장의 글자로 연습해요.</p></div><div class="card sec" id="writeHost"></div>');
    DZ.writepad(document.getElementById('writeHost'), { chars: chars.slice(0, 24), start: chars.length ? chars[0].zh : null });
  }

  // ═════════════════ 발음 챌린지 ═════════════════
  function viewSpeak(kind, arg) {
    setNav('speak');
    var td = currentDay();
    var head = '<div data-enter><div class="kicker">Optional · Pronunciation</div><h1 style="margin-top:12px">발음 챌린지</h1><p class="lede" style="margin:12px 0 0">말한 내용을 음성 인식으로 받아 정확도(%)로 채점해요. ' + 75 + '% 이상이면 관문 통과, 하트 3개가 다 떨어지면 게임 오버!</p></div>';
    var notice = '<p class="notice" style="margin-top:22px">🔒 음성 인식은 브라우저(Chrome·Edge)가 제공하는 클라우드 음성 인식을 사용해서, 말한 소리가 <b>브라우저 제공사 서버</b>로 전송돼요. 업무 내용 말고 학습 단어만 말해 주세요. 사내 보안 정책상 막혀 있으면 “듣고 따라 하기” 모드로 바뀝니다.</p>';
    if (!kind) {
      var nbn = DZ.nb.all().length, L = DZ.lessons(LV)[td - 1];
      app.innerHTML = wrapPage('<div class="game">' + head + notice +
        '<div class="set-pick">' +
          '<a class="card" href="#/speak/day/' + td + '"><b>오늘의 단어</b><span>Day ' + td + ' · ' + esc(L.title) + ' — ' + L.vocab.length + '개</span></a>' +
          '<a class="card" href="#/speak/talk/' + td + '"><b>오늘의 대화 문장</b><span>문장 단위로 도전 — 난이도 ↑</span></a>' +
          '<a class="card" href="#/speak/notebook"' + (nbn ? '' : ' aria-disabled="true" style="opacity:.5;pointer-events:none"') + '><b>내 단어장</b><span>' + (nbn ? '담은 단어 ' + nbn + '개 중 최대 10개' : '먼저 단어를 담아 주세요') + '</span></a>' +
        '</div>' +
        '<p class="small muted">팁: 조용한 곳에서 마이크에 가까이 대고, 한 단어씩 또박또박 말하세요. 성조가 틀리면 다른 한자로 인식되어 빨간 글자로 표시돼요.</p></div>');
      return;
    }
    var items = [], key = kind;
    if (kind === 'day') { var Ld = DZ.lessons(LV)[(+arg || td) - 1]; items = Ld.vocab; key = 'day' + Ld.day; }
    else if (kind === 'talk') { var Lt = DZ.lessons(LV)[(+arg || td) - 1]; items = Lt.dialogue.lines.map(function (l) { return { zh: l.zh, py: l.py, ko: l.ko }; }); key = 'talk' + Lt.day; }
    else if (kind === 'notebook') { items = DZ.nb.all().filter(function (w) { return !w.known; }).concat(DZ.nb.all().filter(function (w) { return w.known; })); }
    app.innerHTML = wrapPage('<div class="game"><a class="link small" href="#/speak">← 세트 고르기</a><div id="game" style="margin-top:18px"></div>' + notice + '</div>');
    DZ.speakGame(document.getElementById('game'), { items: items, key: key });
  }

  // ═════════════════ 로그인 · 내 학습 기록 ═════════════════
  function viewAccount() {
    setNav('account');
    var cl = DZ.cloud;
    if (!cl || !cl.enabled) {
      app.innerHTML = wrapPage('<div class="card sec" style="max-width:620px"><h1 style="font-size:32px">로그인</h1><p class="muted" style="margin-top:12px">아직 로그인 서버가 연결되지 않았어요. 지금은 학습 기록이 이 브라우저에만 저장됩니다.</p></div>');
      return;
    }
    if (!cl.ready) { app.innerHTML = wrapPage('<p class="muted">로그인 상태를 확인하는 중…</p>'); return; }
    if (!cl.user) return viewLogin();

    var stats = DZ.openLevels().map(function (l) {
      var done = DZ.store.get('done:' + l.id, []).length, n = DZ.lessons(l.id).length;
      return '<div class="card acct-stat"><span class="kicker">' + esc(l.name) + '</span><b>' + done + '<small> / ' + n + '일</small></b><div class="bar"><i style="width:' + Math.round(done / n * 100) + '%"></i></div></div>';
    }).join('');
    var quiz = DZ.store.get('quiz', {}), qc = 0, qt = 0, qn = 0;
    Object.keys(quiz).forEach(function (k) { qc += quiz[k][0]; qt += quiz[k][1]; qn++; });
    var words = DZ.nb.all(), known = words.filter(function (w) { return w.known; }).length;
    var recent = Object.keys(quiz).map(function (k) { var p = k.split(':'); return { lv: p[0], day: +p[1], c: quiz[k][0], t: quiz[k][1] }; })
      .sort(function (a, b) { return a.lv === b.lv ? b.day - a.day : (a.lv > b.lv ? 1 : -1); }).slice(0, 12);

    app.innerHTML = wrapPage(
      '<div class="nb-head" data-enter><div><div class="kicker">My Learning</div><h1 style="margin-top:12px">' + esc(cl.name || '학습자') + '님의 학습 기록</h1>' +
        '<p class="lede" style="margin-top:10px">완료한 Day·퀴즈 결과·단어장이 계정에 저장돼서, 다른 PC나 휴대폰에서 로그인해도 이어서 공부할 수 있어요.</p></div>' +
        '<button class="btn" type="button" id="logoutBtn">로그아웃</button></div>' +
      '<div class="acct-pair">' + nickCard(cl) + DZ.board.optCard(cl) + '</div>' +
      '<div class="acct-grid">' + stats +
        '<div class="card acct-stat"><span class="kicker">퀴즈 정답률</span><b>' + (qt ? Math.round(qc / qt * 100) + '<small>%</small>' : '–') + '</b><span class="small muted">' + qn + '개 Day 퀴즈 · ' + qc + ' / ' + qt + ' 정답</span></div>' +
        '<div class="card acct-stat"><span class="kicker">내 단어장</span><b>' + words.length + '<small> 단어</small></b><span class="small muted">외웠어요 ' + known + '개</span></div>' +
      '</div>' +
      (recent.length ? '<h2 style="margin:36px 0 14px;font-size:22px">최근 퀴즈 결과</h2><div class="nb-list">' + recent.map(function (r) {
        return '<a class="card nb-row" href="#/' + r.lv + '/' + r.day + '" style="text-decoration:none"><b>' + esc(lvName(r.lv)) + ' Day ' + r.day + '</b><span>' + esc((DZ.lessons(r.lv)[r.day - 1] || {}).title || '') + '</span><span class="chip ' + (r.c === r.t ? 'jade' : 'gold') + '">' + r.c + ' / ' + r.t + '</span></a>';
      }).join('') + '</div>' : '') +
      '<p class="small muted" style="margin-top:28px">공용 PC에서는 공부가 끝나면 꼭 로그아웃해 주세요. 로그아웃하면 이 브라우저에 남은 기록도 지워집니다(계정에는 그대로 남아요).</p>');
    DZ.board.bindOpt(cl);
    var nf = document.getElementById('nickForm');
    if (nf) nf.onsubmit = function (e) {
      e.preventDefault();
      var msg = document.getElementById('eNickSave'), btn = document.getElementById('nickBtn');
      msg.textContent = ''; btn.disabled = true;
      cl.setNickname(nf.nick.value).then(function () { DZ.toast('닉네임을 바꿨어요'); viewAccount(); },
        function (err) { btn.disabled = false; msg.textContent = err.message; });
    };
    document.getElementById('logoutBtn').onclick = function () {
      cl.logout().then(function () { DZ.toast('로그아웃했어요'); location.hash = '#/'; });
    };
  }

  // 마이페이지 닉네임 카드 (D-26): 표시용 이름, 변경 횟수 제한 없음
  function nickCard(cl) {
    return '<form class="card nick-card" id="nickForm" novalidate>' +
      '<div class="kicker">닉네임</div>' +
      '<p class="small muted" style="margin:6px 0 10px">화면에 보이는 이름이에요. 로그인은 지금처럼 이름과 생년월일로 하고, 닉네임은 로그인에 쓰이지 않아요. 실명은 쓰지 않는 걸 권해요.</p>' +
      '<div class="nick-row"><label class="sr" for="nickInput">닉네임</label><input id="nickInput" name="nick" maxlength="12" value="' + esc(cl.nickname || '') + '" placeholder="2~12자">' +
      '<button class="btn" type="submit" id="nickBtn">저장</button></div>' +
      '<div class="small muted" style="margin-top:8px">2~12자 · 다른 사람과 겹치지 않게 · 언제든 바꿀 수 있어요</div>' +
      '<div class="err" id="eNickSave" role="alert"></div></form>';
  }

  function viewLogin() {
    var cl = DZ.cloud, mode = viewLogin.mode || 'login';
    app.innerHTML = wrapPage(
      '<div class="login-wrap" data-enter>' +
        '<div><div class="kicker">Daily 中文 · 사내 중국어 학습지</div><h1 style="margin-top:12px">' + (mode === 'login' ? '로그인하고<br>오늘의 학습지 펼치기' : '처음 오셨나요?<br>이름만 있으면 돼요') + '</h1>' +
          '<p class="lede" style="margin-top:12px">이름과 생년월일만으로 ' + (mode === 'login' ? '로그인' : '가입') + '해요. 완료한 Day, 퀴즈 결과, 내 단어장이 계정에 저장돼 어느 기기에서든 이어서 공부할 수 있어요.</p>' +
          '<ul class="login-notes"><li>생년월일은 서버에 저장되지 않아요. 로그인 확인용 암호로만 바뀌어 쓰여요.</li><li>로그인은 이름과 생년월일로 해요. 닉네임은 화면에 보이는 이름일 뿐 로그인에는 쓰이지 않아요.</li><li>이 브라우저에 쌓아 둔 기록은 로그인하면 계정으로 옮겨져요.</li><li>이름·생년월일을 아는 사람은 로그인할 수 있으니 공용 PC에서는 꼭 로그아웃하세요.</li></ul></div>' +
        '<form class="card login-card" id="loginForm" novalidate>' +
          '<div class="seg" role="tablist" aria-label="로그인 또는 가입"><button type="button" role="tab" data-m="login" aria-pressed="' + (mode === 'login') + '">로그인</button><button type="button" role="tab" data-m="signup" aria-pressed="' + (mode === 'signup') + '">처음이에요 (가입)</button></div>' +
          '<label class="field">이름<input name="name" autocomplete="name" maxlength="20" required placeholder="예: 김민수"></label>' +
          '<div class="err" id="eName" role="alert"></div>' +
          '<label class="field">생년월일 8자리<input name="birth" inputmode="numeric" autocomplete="bday" maxlength="10" required placeholder="예: 19900115"></label>' +
          '<div class="err" id="eBirth" role="alert"></div>' +
          (mode === 'signup' ? '<label class="field">닉네임 <span class="small muted">(선택 · 2~12자)</span><input name="nick" maxlength="12" autocomplete="nickname" placeholder="비우면 자동으로 정해져요"></label><div class="small muted" style="margin-top:6px">실명 대신 쓸 이름을 권해요. 나중에 내 학습 기록에서 바꿀 수 있어요.</div><div class="err" id="eNick" role="alert"></div>' : '') +
          '<button class="btn primary" type="submit" id="loginBtn" style="width:100%;margin-top:18px">' + (mode === 'login' ? '로그인' : '가입하고 시작하기') + '</button>' +
          '<div class="err" id="eForm" role="alert" style="margin-top:10px"></div>' +
        '</form>' +
      '</div>');
    document.querySelectorAll('#loginForm [data-m]').forEach(function (b) {
      b.onclick = function () { viewLogin.mode = b.dataset.m; viewLogin(); };
    });
    document.getElementById('loginForm').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, name = f.name.value.trim(), birth = cl.checkBirth(f.birth.value);
      ['eName', 'eBirth', 'eForm', 'eNick'].forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = ''; });
      var bad = false, nick = f.nick ? f.nick.value.trim() : '';
      if (mode === 'signup' && nick) { var ne = cl.checkNickname(nick); if (ne) { document.getElementById('eNick').textContent = ne; bad = true; } }
      if (!name || name.length < 2) { document.getElementById('eName').textContent = '이름을 2자 이상 입력해 주세요.'; bad = true; }
      if (!birth) { document.getElementById('eBirth').textContent = '생년월일을 19900115처럼 8자리 숫자로 입력해 주세요.'; bad = true; }
      if (bad) return;
      var btn = document.getElementById('loginBtn'); btn.disabled = true; btn.textContent = '확인하는 중…';
      (mode === 'login' ? cl.login(name, birth) : cl.signup(name, birth, nick)).then(function () {
        DZ.toast(mode === 'login' ? '환영해요, ' + name + '님!' : '가입 완료! 오늘부터 기록이 저장돼요');
        var next = null; try { next = sessionStorage.getItem('dailyzh:next'); sessionStorage.removeItem('dailyzh:next'); } catch (e) { /* noop */ }
        if (location.hash === (next || '#/')) route(); else location.hash = next || '#/';
      }, function (err) {
        btn.disabled = false; btn.textContent = mode === 'login' ? '로그인' : '가입하고 시작하기';
        document.getElementById('eForm').textContent = cl.friendly(err);
      });
    };
  }

  // ═════════════════ 라우터 ═════════════════
  // 뒤로 가기 때 보던 위치로 돌아오기: 기록(history) 칸마다 번호를 붙여 두고, 떠날 때 스크롤 위치를 번호별로 기억한다.
  // 새로 이동(링크 클릭)한 칸은 state 가 비어 있으니 새 번호를 주고 맨 위에서 시작, 뒤로/앞으로 가기로 돌아온 칸은 번호가 있으니 위치를 복원한다.
  var navSeq = Date.now(), navIdx = null, scrollPos = {};
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* noop */ }
  function route() {
    if (DZ.tts.ok) speechSynthesis.cancel();
    var raw = location.hash.replace(/^#\/?/, '');
    if (/^sec-/.test(raw)) return; // 같은 페이지 내 이동
    if (navIdx != null) scrollPos[navIdx] = window.scrollY;
    var hs = history.state, revisit = !!(hs && typeof hs.dzi === 'number');
    if (revisit) { navIdx = hs.dzi; if (navIdx > navSeq) navSeq = navIdx; }
    else { navIdx = ++navSeq; try { history.replaceState({ dzi: navIdx }, ''); } catch (e) { /* noop */ } }
    var restoreY = revisit && scrollPos[navIdx] != null ? scrollPos[navIdx] : null;
    var parts = raw.split('#')[0].split('/').filter(Boolean);
    var anchor = raw.split('#')[1];
    var p0 = parts[0];
    // 로그인 서버가 연결돼 있으면, 로그인 전에는 어느 주소로 와도 로그인 화면부터 (메일 링크 등 원래 가려던 곳은 기억)
    var cl = DZ.cloud, gated = cl && cl.enabled && !cl.user;
    document.body.classList.toggle('locked', !!gated);
    if (gated) {
      if (p0 && p0 !== 'account' && p0 !== 'login') { try { sessionStorage.setItem('dailyzh:next', '#/' + raw); } catch (e) { /* noop */ } }
      if (!cl.ready) { app.innerHTML = wrapPage('<p class="muted" style="padding:40px 0">로그인 상태를 확인하는 중…</p>'); return; }
      setNav('account'); viewLogin(); window.scrollTo(0, 0); return;
    }
    if (!p0) viewHome();
    else if (p0 === 'today') { location.replace('#/' + LV + '/' + currentDay()); return; }
    else if (p0 === 'account' || p0 === 'login') viewAccount();
    else if (p0 === 'board' || p0 === 'library') { setNav(p0); DZ.board.show(p0, app, wrapPage); }
    else if (p0 === 'notebook') parts[1] === 'review' ? viewReview() : viewNotebook();
    else if (CORNERS[p0]) viewCorner(p0);
    else if (p0 === 'write') viewWrite(parts[1]);
    else if (p0 === 'speak') viewSpeak(parts[1], parts[2]);
    else if (parts.length === 1) viewLevel(p0);
    else if (parts[2] === 'email') viewEmail(p0, +parts[1]);
    else viewLesson(p0, +parts[1]);
    if (restoreY != null) { // 뒤로 가기: 보던 위치로(내용이 늦게 자리 잡는 경우를 위해 한 번 더)
      window.scrollTo(0, restoreY); setTimeout(function () { window.scrollTo(0, restoreY); }, 80);
      app.focus({ preventScroll: true }); return;
    }
    if (anchor) { var el = document.getElementById(anchor); if (el) { setTimeout(function () { el.scrollIntoView(); }, 30); return; } }
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  document.getElementById('menuBtn').onclick = function () {
    var nav = document.getElementById('nav'), open = nav.classList.toggle('open');
    this.setAttribute('aria-expanded', String(open));
  };
  syncNav();
  function syncAccount() {
    var el = document.getElementById('acctLink'); if (!el) return;
    var cl = DZ.cloud;
    el.hidden = !(cl && cl.enabled);
    el.textContent = cl && cl.user ? (cl.name || '내 계정') + ' 님' : '로그인';
  }
  if (DZ.cloud) {
    var wasIn = null;
    DZ.cloud.onChange(function () {
      syncAccount();
      var nowIn = !!DZ.cloud.user;
      // 처음 준비됐을 때, 로그인·로그아웃으로 상태가 바뀌었을 때 화면을 다시 그림
      if (wasIn === null || wasIn !== nowIn || /^#\/(account|login)/.test(location.hash)) route();
      wasIn = nowIn;
    });
    DZ.cloud.init();
  }
  syncAccount();
  window.addEventListener('hashchange', route);
  DZ.nb.badge();
  route();
})();
