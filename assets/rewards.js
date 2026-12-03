/* 리워드(1단계 · 개인 화면): 출석·연속 학습일·별·칭호·배지
 * 서버 저장 없이 progress(done·done_at·quiz)에서 화면 계산 (D-25). 순위·닉네임·보드는 이후 단계.
 * 칭호 이름·별 규칙·배지는 모두 아래 CONFIG 한 곳에서 바꾼다(초안 — 최종 이름은 확정 전).
 */
(function () {
  'use strict';
  var C = window.DAILY_ZH, S = window.DailyShared, DZ = window.DZ, esc = DZ.esc;

  var CONFIG = {
    stars: { day: 1, quizPerfect: 1, streakBonus: 3, streakEvery: 7 },
    // min = 필요한 별 누적. mark = 인장에 새기는 한 글자.
    titles: [
      { min: 0, name: '씨앗', mark: '种' },
      { min: 10, name: '새싹', mark: '芽' },
      { min: 30, name: '잎', mark: '叶' },
      { min: 100, name: '나무', mark: '树' },
      { min: 300, name: '숲', mark: '林' },
    ],
    // kind: days(완료 Day 수) · streak(최장 연속 학습일) · perfect(퀴즈 만점 횟수)
    badges: [
      { id: 'first', kind: 'days', n: 1, name: '첫걸음', desc: '첫 Day 완료' },
      { id: 'd10', kind: 'days', n: 10, name: '열 걸음', desc: 'Day 10개 완료' },
      { id: 'd30', kind: 'days', n: 30, name: '서른 걸음', desc: 'Day 30개 완료' },
      { id: 'd60', kind: 'days', n: 60, name: '예순 걸음', desc: 'Day 60개 완료' },
      { id: 'd100', kind: 'days', n: 100, name: '백 걸음', desc: 'Day 100개 완료' },
      { id: 's3', kind: 'streak', n: 3, name: '사흘 이어서', desc: '3일 연속 학습' },
      { id: 's7', kind: 'streak', n: 7, name: '한 주 이어서', desc: '7일 연속 학습' },
      { id: 's14', kind: 'streak', n: 14, name: '두 주 이어서', desc: '14일 연속 학습' },
      { id: 's30', kind: 'streak', n: 30, name: '한 달 이어서', desc: '30일 연속 학습' },
      { id: 'q5', kind: 'perfect', n: 5, name: '퀴즈 5회 만점', desc: '퀴즈 만점 5회' },
      { id: 'q20', kind: 'perfect', n: 20, name: '퀴즈 20회 만점', desc: '퀴즈 만점 20회' },
    ],
  };

  // ───── 날짜 도구 (로컬 날짜 'YYYY-MM-DD') ─────
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
  var HOL = {};
  ((C.schedule && C.schedule.holidays) || []).forEach(function (h) { HOL[h] = 1; });
  function isSchoolDay(s) { var w = parse(s).getDay(); return w !== 0 && w !== 6 && !HOL[s]; }

  /** 학습지를 완료한 날짜 기록(레벨:Day → 날짜). 완료를 해제하면 지운다. */
  var rec = DZ.doneAt = {
    all: function () { return DZ.store.get('doneAt', {}); },
    mark: function (lv, day, on) {
      var m = rec.all(), k = lv + ':' + day;
      if (on) { m[k] = ymd(new Date()); } else { delete m[k]; }
      DZ.store.set('doneAt', m);
    },
    /** 서버 done_at(ISO) → 로컬 날짜. 이미 기록이 있으면 그대로 둔다. */
    merge: function (rows) {
      var m = rec.all();
      (rows || []).forEach(function (r) { if (r.done && r.done_at && !m[r.level + ':' + r.day]) m[r.level + ':' + r.day] = ymd(new Date(r.done_at)); });
      DZ.store.set('doneAt', m);
    },
  };

  function compute(todayStr) {
    var today = todayStr || ymd(new Date());
    var doneAt = rec.all(), quiz = DZ.store.get('quiz', {});
    var days = 0, perfect = 0, attended = {}, first = null;
    DZ.openLevels().forEach(function (l) {
      var set = DZ.store.get('done:' + l.id, []);
      set.forEach(function (d) {
        days++;
        var at = doneAt[l.id + ':' + d];
        if (at) { attended[at] = 1; if (!first || at < first) first = at; }
        var q = quiz[l.id + ':' + d];
        if (q && q[1] > 0 && q[0] === q[1]) perfect++;
      });
    });
    var attendDays = Object.keys(attended).length;

    // 연속 학습일: 평일(휴일 제외) 출석이 이어진 수. 주말·휴일은 끊지 않음. 오늘 아직 안 했으면 어제까지 센다.
    var pending = isSchoolDay(today) && !attended[today];
    var cur = 0, c = pending ? addDays(today, -1) : today, guard = 0;
    while (first && c >= first && guard++ < 1000) {
      if (attended[c]) cur++; else if (isSchoolDay(c)) break;
      c = addDays(c, -1);
    }
    // 최장 연속·7일 보너스: 처음 출석한 날부터 오늘까지 앞으로 훑는다
    var run = 0, best = 0, bonus = 0;
    if (first) {
      for (var d = first, g = 0; d <= today && g++ < 2000; d = addDays(d, 1)) {
        if (attended[d]) { run++; if (run > best) best = run; if (run % CONFIG.stars.streakEvery === 0) bonus++; }
        else if (isSchoolDay(d) && d < today) run = 0;
      }
    }
    var st = CONFIG.stars;
    var stars = days * st.day + perfect * st.quizPerfect + bonus * st.streakBonus;
    var ti = 0;
    CONFIG.titles.forEach(function (t, i) { if (stars >= t.min) ti = i; });
    var next = CONFIG.titles[ti + 1] || null;

    // 이번 주(월~금) 출석
    var wd = parse(today).getDay(), mon = addDays(today, wd === 0 ? -6 : 1 - wd), week = [];
    for (var i = 0; i < 5; i++) { var ds = addDays(mon, i); week.push({ date: ds, on: !!attended[ds], off: !isSchoolDay(ds), future: ds > today }); }

    var badges = CONFIG.badges.map(function (b) {
      var v = b.kind === 'days' ? days : b.kind === 'streak' ? best : perfect;
      return { id: b.id, name: b.name, desc: b.desc, earned: v >= b.n, have: Math.min(v, b.n), need: b.n };
    });
    var state = cur > 0 ? (pending ? 'pending' : 'active') : (attendDays > 0 || days > 0 ? 'rest' : 'none');
    if (!isSchoolDay(today) && cur > 0 && !attended[today]) state = 'off';
    return {
      stars: stars, parts: { days: days * st.day, quiz: perfect * st.quizPerfect, bonus: bonus * st.streakBonus },
      title: CONFIG.titles[ti], next: next, toNext: next ? next.min - stars : 0,
      pct: next ? Math.round((stars - CONFIG.titles[ti].min) / (next.min - CONFIG.titles[ti].min) * 100) : 100,
      attendDays: attendDays, doneDays: days, streak: cur, best: best, state: state, week: week, badges: badges,
    };
  }

  function message(r) {
    switch (r.state) {
      case 'pending': return '연속 ' + r.streak + '일째예요. 오늘 Day를 마치면 ' + (r.streak + 1) + '일이 돼요.';
      case 'off': return '연속 ' + r.streak + '일째예요. 주말·휴일에는 쉬어도 이어져요.';
      case 'active': return '오늘도 도장 완료! 연속 ' + r.streak + '일째예요.';
      case 'rest': return '잠시 쉬어 갔네요. 오늘 Day 하나만 마치면 다시 연속이 시작돼요. 별은 그대로 남아 있어요.';
      default: return '첫 Day를 마치면 첫 별이 떠요.';
    }
  }

  var WD = ['월', '화', '수', '목', '금'];
  function weekHtml(r) {
    return '<ol class="rw-week" aria-label="이번 주 출석">' + r.week.map(function (w, i) {
      var cls = w.on ? 'on' : (w.off ? 'off' : (w.future ? 'fut' : 'miss'));
      var label = WD[i] + ' ' + (w.on ? '출석' : w.off ? '휴일' : w.future ? '예정' : '쉼');
      return '<li class="' + cls + '" aria-label="' + label + '"><span>' + WD[i] + '</span><i aria-hidden="true">' + (w.on ? '★' : (w.off ? '·' : '')) + '</i></li>';
    }).join('') + '</ol>';
  }

  /** 홈 화면용 큰 카드 */
  function band() {
    var r = compute();
    var badges = r.badges.map(function (b) {
      return '<li class="rw-badge ' + (b.earned ? 'got' : 'lock') + '"><b>' + esc(b.name) + '</b><span>' + (b.earned ? esc(b.desc) : esc(b.desc) + ' · ' + b.have + '/' + b.need) + '</span><em class="sr">' + (b.earned ? '획득' : '아직') + '</em></li>';
    }).join('');
    var dash = (DZ.cloud && DZ.cloud.user && DZ.board && DZ.board.dash) ? DZ.board.dash() : '';
    return '<section class="band rewards" aria-labelledby="rwTitle" style="padding-bottom:0"><div class="rw-grid' + (dash ? '' : ' solo') + '"><div class="card rw-card">' +
      '<div class="rw-head"><div class="seal rw-seal" aria-hidden="true">' + esc(r.title.mark) + '</div>' +
        '<div><div class="kicker">나의 학습 도장</div><h2 id="rwTitle" style="margin-top:6px">' + esc(r.title.name) + ' <span class="rw-stars">★ ' + r.stars + '</span></h2>' +
        '<p class="muted small" style="margin-top:4px">' + (r.next ? '다음 칭호 「' + esc(r.next.name) + '」까지 별 ' + r.toNext + '개' : '가장 높은 칭호예요. 꾸준함이 숲을 이뤘어요') + '</p></div></div>' +
      '<div class="meter rw-meter"><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + r.pct + '" aria-label="다음 칭호까지"><i style="width:' + r.pct + '%"></i></div></div>' +
      '<div class="rw-stats"><div><b>' + r.streak + '</b><span>연속 학습일</span></div><div><b>' + r.attendDays + '</b><span>출석한 날</span></div><div><b>' + r.doneDays + '</b><span>완료한 Day</span></div></div>' +
      weekHtml(r) +
      '<p class="rw-msg">' + esc(message(r)) + '</p>' +
      (!dash && DZ.cloud && DZ.cloud.user ? '<p class="small rw-links"><a href="#/board">랭킹 보기</a> · <a href="#/library">별 서재에서 글귀 열기</a></p>' : '') +
      '<details class="rw-more"><summary>별 계산과 배지 보기</summary>' +
        '<p class="small muted">별 ' + r.stars + ' = Day 완료 ' + r.parts.days + ' + 퀴즈 만점 ' + r.parts.quiz + ' + 7일 연속 보너스 ' + r.parts.bonus + '. 평일에 Day를 마치면 출석이고, 주말·휴일은 쉬어도 연속이 끊기지 않아요. 지난 Day를 나중에 완료해도 별은 한 번만 쌓여요.</p>' +
        '<ul class="rw-badges">' + badges + '</ul></details>' +
      '</div>' + dash + '</div></section>';
  }

  /** 진도 화면용 한 줄 요약 */
  function mini() {
    var r = compute();
    return '<div class="rw-mini small muted"><span class="chip gold">★ ' + r.stars + ' · ' + esc(r.title.name) + '</span> 연속 ' + r.streak + '일 · 출석 ' + r.attendDays + '일</div>';
  }

  DZ.rewards = { config: CONFIG, compute: compute, band: band, mini: mini, message: message };
})();
