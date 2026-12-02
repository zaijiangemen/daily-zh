/*
 * 웹 뷰어(assets/app.js)와 메일 생성 스크립트(tools/build-emails.js)가 함께 쓰는 함수들
 *  - 발송 일정 계산, 병음 성조 색칠, 메일용 HTML 렌더링
 */
(function (root) {
  var TONE = {
    1: '#2563EB', // 1성 파랑
    2: '#15803D', // 2성 초록
    3: '#C2410C', // 3성 주황
    4: '#DC2626', // 4성 빨강
  };
  var TONE_CHARS = {
    'ā': 1, 'á': 2, 'ǎ': 3, 'à': 4, 'ē': 1, 'é': 2, 'ě': 3, 'è': 4,
    'ī': 1, 'í': 2, 'ǐ': 3, 'ì': 4, 'ō': 1, 'ó': 2, 'ǒ': 3, 'ò': 4,
    'ū': 1, 'ú': 2, 'ǔ': 3, 'ù': 4, 'ǖ': 1, 'ǘ': 2, 'ǚ': 3, 'ǜ': 4,
    'Ā': 1, 'Á': 2, 'Ǎ': 3, 'À': 4, 'Ē': 1, 'É': 2, 'Ě': 3, 'È': 4, 'Ō': 1, 'Ó': 2, 'Ǒ': 3, 'Ò': 4,
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** **굵게** 만 지원하는 아주 작은 마크업 */
  function rich(s, boldStyle) {
    var open = boldStyle ? '<b style="' + boldStyle + '">' : '<b>';
    return esc(s).replace(/\*\*(.+?)\*\*/g, open + '$1</b>');
  }

  /** 성조 표시가 있는 모음만 색칠. mode: 'class' (웹) | 'inline' (메일) */
  function tonePinyin(py, mode) {
    var out = '';
    var s = String(py || '');
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      var t = TONE_CHARS[ch];
      if (t) {
        out += mode === 'inline'
          ? '<span style="color:' + TONE[t] + ';font-weight:700">' + esc(ch) + '</span>'
          : '<span class="t' + t + '">' + esc(ch) + '</span>';
      } else {
        out += esc(ch);
      }
    }
    return out;
  }

  // ───────── 발송 일정 ─────────
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

  /** Day 1..count 각각의 발송일(YYYY-MM-DD) 배열 */
  function sendDates(schedule, count) {
    var holidays = {};
    (schedule.holidays || []).forEach(function (h) { holidays[h] = true; });
    var d = parseYmd(schedule.startDate);
    var out = [];
    var guard = 0;
    while (out.length < count && guard++ < 5000) {
      var dow = d.getDay();
      var weekend = dow === 0 || dow === 6;
      if (!(schedule.skipWeekends && weekend) && !holidays[ymd(d)]) out.push(ymd(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  /** 오늘 기준으로 받아야 할 Day 번호 (시작 전이면 0) */
  function dayForDate(schedule, count, date) {
    var today = ymd(date || new Date());
    var dates = sendDates(schedule, count);
    var day = 0;
    for (var i = 0; i < dates.length; i++) if (dates[i] <= today) day = i + 1;
    return day;
  }

  var WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  function prettyDate(s) {
    if (!s) return '';
    var d = parseYmd(s);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAY[d.getDay()] + ')';
  }

  // ───────── 메일 HTML ─────────
  /**
   * 메일 클라이언트(Outlook 포함)에서 깨지지 않도록 table + inline style 로만 구성.
   * JS·외부 CSS 없음. 발음 듣기·인터랙티브 퀴즈는 웹 링크로 유도.
   */
  function renderEmail(lesson, opt) {
    opt = opt || {};
    var program = opt.program || {};
    var levelName = opt.levelName || '초급';
    var webUrl = opt.webUrl || '#';
    var dateLabel = opt.date ? prettyDate(opt.date) : '';
    var RED = '#A3201B', INK = '#1F2937', SUB = '#5B6472', LINE = '#E5E7EB', SOFT = '#FBF7F2';
    var ZH = "'Microsoft YaHei','PingFang SC','Noto Sans SC',sans-serif";
    var KO = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif";
    var circled = ['①', '②', '③', '④', '⑤'];

    var secNo = 0;
    function section(_num, title, inner) {
      var num = String(++secNo).padStart(2, '0');
      return '<tr><td style="padding:24px 32px 0 32px">' +
        '<div style="font:700 13px ' + KO + ';color:' + RED + ';letter-spacing:.5px;margin-bottom:10px">' + num + ' ' + esc(title) + '</div>' +
        inner + '</td></tr>';
    }
    function zhLine(ex, size) {
      return '<div style="font:' + (size || 18) + 'px ' + ZH + ';color:' + INK + ';line-height:1.5">' + esc(ex.zh) + '</div>' +
        '<div style="font:14px ' + KO + ';color:' + SUB + ';line-height:1.5">' + tonePinyin(ex.py, 'inline') + '</div>' +
        (ex.ko ? '<div style="font:14px ' + KO + ';color:' + INK + ';line-height:1.5">' + esc(ex.ko) + '</div>' : '');
    }

    var goals = lesson.goals.map(function (g) {
      return '<li style="margin:0 0 4px 0">' + esc(g) + '</li>';
    }).join('');

    var bg = lesson.background.map(function (b) {
      return '<p style="margin:0 0 12px 0;font:15px/1.7 ' + KO + ';color:' + INK + '"><b style="color:' + INK + '">' + esc(b.h) + '</b><br>' + rich(b.p) + '</p>';
    }).join('');

    var points = lesson.points.map(function (p) {
      var exs = (p.examples || []).map(function (ex) {
        return '<tr><td style="padding:8px 12px;border-top:1px solid ' + LINE + '">' + zhLine(ex, 17) + '</td></tr>';
      }).join('');
      return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ' + LINE + ';border-radius:8px;margin:0 0 12px 0;border-collapse:separate">' +
        '<tr><td style="padding:12px 12px 8px 12px;background:' + SOFT + ';border-radius:8px 8px 0 0">' +
        '<div style="font:700 15px ' + KO + ';color:' + INK + '">' + esc(p.title) + '</div>' +
        '<div style="font:14px/1.6 ' + KO + ';color:' + SUB + ';margin-top:4px">' + esc(p.desc) + '</div></td></tr>' + exs + '</table>';
    }).join('');

    var vocabRows = lesson.vocab.map(function (v, i) {
      return '<tr style="background:' + (i % 2 ? '#FFFFFF' : SOFT) + '">' +
        '<td style="padding:8px 10px;font:20px ' + ZH + ';color:' + INK + ';white-space:nowrap">' + esc(v.zh) + '</td>' +
        '<td style="padding:8px 10px;font:15px ' + KO + ';color:' + SUB + ';white-space:nowrap">' + tonePinyin(v.py, 'inline') + '</td>' +
        '<td style="padding:8px 10px;font:14px ' + KO + ';color:' + INK + '">' + esc(v.ko) + '</td></tr>';
    }).join('');
    var vocab = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ' + LINE + ';border-collapse:collapse">' + vocabRows + '</table>';

    var dlg = '<div style="font:13px ' + KO + ';color:' + SUB + ';margin-bottom:8px">상황: ' + esc(lesson.dialogue.scene) + '</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
      lesson.dialogue.lines.map(function (l) {
        var isA = l.s === 'A' || l.s === '나';
        return '<tr><td width="36" valign="top" style="padding:6px 0">' +
          '<div style="width:28px;height:28px;line-height:28px;border-radius:14px;text-align:center;font:700 12px ' + KO + ';color:#fff;background:' + (isA ? RED : '#374151') + '">' + esc(l.s) + '</div></td>' +
          '<td style="padding:6px 0 10px 8px">' + zhLine(l, 18) + '</td></tr>';
      }).join('') + '</table>';

    var quiz = lesson.quiz.map(function (q, i) {
      return '<div style="margin:0 0 12px 0;font:15px/1.6 ' + KO + ';color:' + INK + '"><b>Q' + (i + 1) + '.</b> ' + esc(q.q) +
        '<div style="color:' + SUB + ';font-size:14px">' + q.options.map(function (o, j) { return circled[j] + ' ' + esc(o); }).join('&nbsp;&nbsp;&nbsp;') + '</div></div>';
    }).join('');
    var answers = lesson.quiz.map(function (q, i) { return 'Q' + (i + 1) + ' ' + circled[q.answer]; }).join(' · ');

    var SERIF = "'Noto Serif KR','Batang',serif", GOLD = '#8E6418', GOLDW = '#F6EEDC', NIGHT = '#1C1915';
    var st = opt.story, hz = opt.hanzi, bz = opt.buzz;
    var storyHtml = st ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
      '<td valign="top" style="padding-right:16px">' +
        '<div style="font:700 21px/1.4 ' + SERIF + ';color:' + INK + '">' + esc(st.title) + '</div>' +
        '<div style="font:600 15px/1.6 ' + SERIF + ';color:' + RED + ';margin:6px 0 10px">' + esc(st.lead) + '</div>' +
        st.body.map(function (p) { return '<p style="margin:0 0 10px 0;font:15px/1.7 ' + KO + ';color:#374151">' + rich(p) + '</p>'; }).join('') + '</td>' +
      '<td valign="bottom" width="150" style="width:150px;background:' + GOLDW + ';border-radius:8px;padding:16px">' +
        '<div style="font:700 26px/1.1 ' + SERIF + ';color:' + GOLD + '">' + esc(st.fact.num) + '</div>' +
        '<div style="font:600 12px/1.5 ' + KO + ';color:' + SUB + ';margin-top:6px">' + esc(st.fact.label) + '</div></td></tr></table>' : '';
    var hanziHtml = hz ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
      '<td width="96" valign="top" style="width:96px"><div style="width:88px;height:88px;line-height:88px;text-align:center;background:' + RED + ';color:#FFF8F2;border-radius:10px;font:700 54px ' + ZH + '">' + esc(hz.radical) + '</div></td>' +
      '<td valign="top" style="padding-left:12px"><div style="font:700 17px ' + SERIF + ';color:' + INK + '">' + esc(hz.name) + '</div>' +
        '<div style="font:13px ' + KO + ';color:' + SUB + '">' + esc(hz.meaning) + '</div>' +
        '<p style="margin:8px 0 0 0;font:14px/1.7 ' + KO + ';color:#374151">' + esc(hz.intro) + '</p></td></tr></table>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;border-collapse:collapse">' +
      hz.words.map(function (w) {
        return '<tr><td style="padding:6px 10px;border-top:1px solid ' + LINE + ';font:24px ' + ZH + ';color:' + INK + ';width:44px">' + esc(w.zh) + '</td>' +
          '<td style="padding:6px 10px;border-top:1px solid ' + LINE + ';font:14px/1.5 ' + KO + ';color:' + INK + '">' + tonePinyin(w.py, 'inline') + ' · ' + esc(w.ko) + '<br><span style="color:' + SUB + ';font-size:13px">' + esc(w.why) + '</span></td></tr>';
      }).join('') + '</table>' +
      '<div style="margin-top:14px;padding:14px;border:1px solid ' + LINE + ';border-radius:8px"><div style="font:700 14px ' + KO + ';color:' + INK + ';margin-bottom:8px">' + esc(hz.contrast.title) + '</div>' +
      hz.contrast.items.map(function (it) {
        return '<div style="font:14px/1.7 ' + KO + ';color:' + INK + '"><span style="font:700 22px ' + ZH + ';color:' + RED + '">' + esc(it.zh) + '</span> <span style="background:' + GOLDW + ';color:' + GOLD + ';font-weight:700;font-size:12px;padding:1px 6px;border-radius:9px">' + esc(it.part) + '</span> ' + tonePinyin(it.py, 'inline') + ' — ' + esc(it.ko) + '</div>';
      }).join('') + '</div>' : '';
    var OFFICE = { ok: '회사에서도 무난', casual: '친한 동료끼리', caution: '공식 자리에선 피하기' };
    var buzzHtml = bz ? '<div style="background:' + NIGHT + ';border-radius:10px;padding:22px">' +
      '<div style="font:700 12px ' + KO + ';color:#E7C27A;letter-spacing:1px">' + esc(bz.tag) + ' · ' + esc(OFFICE[bz.office] || '') + '</div>' +
      '<div style="font:700 36px/1.2 ' + ZH + ';color:#ffffff;margin-top:8px">' + esc(bz.zh) + '</div>' +
      '<div style="font:15px ' + KO + ';color:#D9CFC0">' + esc(bz.py) + '</div>' +
      '<div style="font:700 17px/1.5 ' + SERIF + ';color:#ffffff;margin-top:8px">' + esc(bz.ko) + '</div>' +
      '<div style="font:13px/1.6 ' + KO + ';color:#B8AE9F;margin-top:10px">' + bz.parts.map(function (p) { return '<b style="color:#fff">' + esc(p.c) + '</b> ' + esc(p.ko); }).join(' &nbsp;·&nbsp; ') + '</div>' +
      '<p style="margin:10px 0 0 0;font:14px/1.7 ' + KO + ';color:#D5CCBE">' + esc(bz.story) + '</p>' +
      '<div style="margin-top:12px;border-left:3px solid #E7C27A;padding:8px 12px"><div style="font:18px ' + ZH + ';color:#ffffff">' + esc(bz.ex.zh) + '</div><div style="font:13px ' + KO + ';color:#B8AE9F">' + esc(bz.ex.py) + '</div><div style="font:14px ' + KO + ';color:#EFE9DF">' + esc(bz.ex.ko) + '</div></div></div>' : '';

    var rd = lesson.reading, ln = opt.lines, idm = opt.idioms;
    var readingHtml = rd ? '<div style="font:700 17px ' + SERIF + ';color:' + INK + ';margin-bottom:8px">' + esc(rd.title) + '</div>' +
      '<div style="background:' + SOFT + ';border-radius:8px;padding:16px;font:19px/1.9 ' + ZH + ';color:' + INK + '">' + esc(rd.zh) + '</div>' +
      '<p style="margin:10px 0 0 0;font:14px/1.7 ' + KO + ';color:' + SUB + '">' + esc(rd.ko) + '</p>' : '';
    var linesHtml = ln ? '<div style="background:' + NIGHT + ';border-radius:10px;padding:22px">' +
      '<div style="font:700 12px ' + KO + ';color:#E7C27A;letter-spacing:1px">' + esc(ln.source.type) + ' · ' + esc(ln.source.ko) + (ln.source.year ? ' · ' + esc(ln.source.year) : '') + '</div>' +
      '<div style="font:700 28px/1.4 ' + ZH + ';color:#ffffff;margin-top:10px">“' + esc(ln.zh) + '”</div>' +
      '<div style="font:14px ' + KO + ';color:#D9CFC0;margin-top:4px">' + esc(ln.py) + '</div>' +
      '<div style="font:700 16px/1.5 ' + SERIF + ';color:#F3E7D2;margin-top:8px">' + esc(ln.ko) + '</div>' +
      '<div style="font:13px ' + KO + ';color:#B8AE9F;margin-top:8px">— ' + esc(ln.who) + '</div></div>' +
      '<p style="margin:12px 0 0 0;font:14px/1.7 ' + KO + ';color:#374151"><b>어떤 장면?</b> ' + esc(ln.context) + '</p>' +
      '<p style="margin:6px 0 0 0;font:14px/1.7 ' + KO + ';color:#374151"><b>왜 유행했나</b> ' + esc(ln.why) + '</p>' +
      '<div style="margin-top:10px;border-left:3px solid ' + GOLD + ';background:' + GOLDW + ';padding:10px 12px"><div style="font:18px ' + ZH + ';color:' + INK + '">' + esc(ln.use.zh) + '</div><div style="font:13px ' + KO + ';color:' + SUB + '">' + esc(ln.use.py) + '</div><div style="font:14px ' + KO + ';color:' + INK + '">' + esc(ln.use.ko) + '</div></div>' : '';
    var idiomHtml = idm ? '<table role="presentation" cellpadding="0" cellspacing="0"><tr>' + Array.from(idm.zh).map(function (c) {
        return '<td style="padding-right:6px"><div style="width:52px;height:52px;line-height:52px;text-align:center;background:' + RED + ';color:#FFF8F2;border-radius:8px;font:700 30px ' + ZH + '">' + esc(c) + '</div></td>';
      }).join('') + '</tr></table>' +
      '<div style="font:15px ' + KO + ';color:' + SUB + ';margin-top:8px">' + tonePinyin(idm.py, 'inline') + '</div>' +
      '<div style="font:700 18px ' + SERIF + ';color:' + INK + ';margin-top:4px">' + esc(idm.ko) + '</div>' +
      '<p style="margin:8px 0 0 0;font:14px/1.7 ' + KO + ';color:#374151"><b>유래</b> ' + esc(idm.origin) + '</p>' +
      '<p style="margin:6px 0 0 0;font:14px/1.7 ' + KO + ';color:#374151"><b>언제 쓰나</b> ' + esc(idm.usage) + '</p>' +
      '<div style="margin-top:10px;border-left:3px solid ' + GOLD + ';background:' + GOLDW + ';padding:10px 12px"><div style="font:18px ' + ZH + ';color:' + INK + '">' + esc(idm.ex.zh) + '</div><div style="font:13px ' + KO + ';color:' + SUB + '">' + esc(idm.ex.py) + '</div><div style="font:14px ' + KO + ';color:' + INK + '">' + esc(idm.ex.ko) + '</div></div>' : '';

    var btn = function (label, primary) {
      return '<a href="' + esc(webUrl) + '" style="display:inline-block;padding:12px 22px;border-radius:6px;font:700 15px ' + KO + ';text-decoration:none;' +
        (primary ? 'background:' + RED + ';color:#ffffff' : 'background:#ffffff;color:' + RED + ';border:1px solid ' + RED) + '">' + esc(label) + '</a>';
    };

    var html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">' +
      '<title>' + esc(program.name || 'Daily 中文') + ' · ' + esc(levelName) + ' Day ' + lesson.day + ' — ' + esc(lesson.title) + '</title></head>' +
      '<body style="margin:0;padding:0;background:#F3F0EB">' +
      // 프리헤더 (받은편지함 미리보기 문구)
      '<div style="display:none;max-height:0;overflow:hidden;color:transparent">' + esc(lesson.subtitle) + ' — 오늘 ' + (lesson.minutes || 15) + '분이면 충분해요.</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F0EB"><tr><td align="center" style="padding:24px 12px">' +
      '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden">' +
      // 웹에서 보기
      '<tr><td style="padding:10px 32px;background:#FAFAF9;font:12px ' + KO + ';color:' + SUB + ';text-align:right">메일이 잘 보이지 않나요? <a href="' + esc(webUrl) + '" style="color:' + RED + '">웹에서 보기</a></td></tr>' +
      // 헤더
      '<tr><td style="padding:28px 32px 24px 32px;background:' + RED + '">' +
      '<div style="font:700 13px ' + KO + ';color:#FDE68A;letter-spacing:1px">' + esc(program.name || 'Daily 中文') + ' · ' + esc(levelName) + ' ' + (dateLabel ? '· ' + esc(dateLabel) : '') + '</div>' +
      '<div style="font:700 26px/1.3 ' + KO + ';color:#ffffff;margin-top:8px">Day ' + lesson.day + '. ' + esc(lesson.title) + '</div>' +
      '<div style="font:15px ' + KO + ';color:#FEE2E2;margin-top:6px">' + esc(lesson.subtitle) + ' · 약 ' + (lesson.minutes || 15) + '분</div></td></tr>' +
      // 목표
      '<tr><td style="padding:20px 32px 0 32px"><div style="background:' + SOFT + ';border-radius:8px;padding:14px 18px">' +
      '<div style="font:700 13px ' + KO + ';color:' + SUB + ';margin-bottom:6px">오늘의 목표</div>' +
      '<ul style="margin:0;padding-left:18px;font:14px/1.6 ' + KO + ';color:' + INK + '">' + goals + '</ul></div></td></tr>' +
      (st ? section('01', '오늘의 中国 이야기 · ' + st.tag, storyHtml) : '') +
      section('02', '오늘의 공부', bg + points) +
      section('03', '오늘의 단어 ' + lesson.vocab.length + '개', vocab) +
      section('04', '오늘의 대화', dlg) +
      (rd ? section('', '짧은 읽기', readingHtml) : '') +
      (ln ? section('', levelName === '고급' ? '오늘의 명문장·명대사' : '오늘의 명대사', linesHtml) : '') +
      (idm ? section('', '오늘의 성어·관용어', idiomHtml) : '') +
      (hz ? section('05', '오늘의 한자 풀이', hanziHtml) : '') +
      (bz ? section('06', '오늘의 중단어', buzzHtml) : '') +
      section('07', '확인 퀴즈', quiz + '<div style="font:13px ' + KO + ';color:' + SUB + '">정답: ' + answers + ' (해설은 웹에서)</div>') +
      section('08', '오늘의 팁 · ' + lesson.tip.title, '<p style="margin:0;font:15px/1.7 ' + KO + ';color:' + INK + '">' + esc(lesson.tip.body) + '</p>') +
      '<tr><td style="padding:20px 32px 0 32px"><div style="border-left:4px solid ' + RED + ';background:#FEF2F2;padding:14px 16px;border-radius:0 8px 8px 0">' +
      '<div style="font:700 13px ' + KO + ';color:' + RED + '">오늘의 미션</div>' +
      '<div style="font:15px/1.6 ' + KO + ';color:' + INK + ';margin-top:4px">' + esc(lesson.mission) + '</div></div></td></tr>' +
      // CTA
      '<tr><td align="center" style="padding:28px 32px">' + btn('웹에서 써 보기 · 단어장 담기 · 퀴즈 풀기', true) + '</td></tr>' +
      // 푸터
      '<tr><td style="padding:18px 32px;background:#FAFAF9;border-top:1px solid ' + LINE + ';font:13px/1.6 ' + KO + ';color:' + SUB + '">' +
      '성조 색: <span style="color:' + TONE[1] + '">1성</span> · <span style="color:' + TONE[2] + '">2성</span> · <span style="color:' + TONE[3] + '">3성</span> · <span style="color:' + TONE[4] + '">4성</span><br>' +
      esc(program.name || 'Daily 中文') + ' — ' + esc(program.tagline || '') + '<br>발신: ' + esc(program.sender || '') + ' · 수신을 원하지 않으면 담당 부서로 알려 주세요.' +
      '</td></tr></table></td></tr></table></body></html>';
    // Outlook(Word 렌더러)는 font 단축 속성을 무시하는 일이 있어 font-family/size/line-height/weight로 풀어 쓴다
    return html.replace(/font:(?:(\d{3}) )?(\d+)px(?:\/([\d.]+))? ('[^;"]*)/g, function (_, w, size, lh, fam) {
      return 'font-family:' + fam + ';font-size:' + size + 'px' + (lh ? ';line-height:' + lh : '') + (w ? ';font-weight:' + w : '');
    });
  }

  var api = {
    TONE: TONE, esc: esc, rich: rich, tonePinyin: tonePinyin,
    sendDates: sendDates, dayForDate: dayForDate, prettyDate: prettyDate, ymd: ymd,
    renderEmail: renderEmail,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DailyShared = api;
})(typeof window !== 'undefined' ? window : globalThis);
