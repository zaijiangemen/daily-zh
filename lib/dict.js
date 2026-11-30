/*
 * 학습지 전체(단어·한자 풀이·중단어·보충 사전)를 모아 만든 미니 사전
 *  - segment(): 문장을 아는 단어 단위로 끊어서 탭할 수 있게
 *  - syllables(): 병음을 음절로 분리 (발음 채점에 사용)
 */
(function (root) {
  var VOWEL = 'aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ';
  var TONE_OF = {};
  'āēīōūǖ'.split('').forEach(function (c) { TONE_OF[c] = 1; });
  'áéíóúǘ'.split('').forEach(function (c) { TONE_OF[c] = 2; });
  'ǎěǐǒǔǚ'.split('').forEach(function (c) { TONE_OF[c] = 3; });
  'àèìòùǜ'.split('').forEach(function (c) { TONE_OF[c] = 4; });
  var SYL = new RegExp('(zh|ch|sh|[bpmfdtnlgkhjqxzcsrwy])?[' + VOWEL + ']+(ng(?![' + VOWEL + '])|n(?![' + VOWEL + '])|r(?![' + VOWEL + ']))?', 'gi');

  /** "Zhōngguó" → ["zhōng","guó"] */
  function syllables(py) {
    var out = [];
    String(py || '').toLowerCase().replace(/[^a-zü' āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/g, ' ').split(/[\s']+/).forEach(function (chunk) {
      var m = chunk.match(SYL);
      if (m) out = out.concat(m);
    });
    return out;
  }
  function toneOf(syl) {
    for (var i = 0; i < syl.length; i++) if (TONE_OF[syl[i]]) return TONE_OF[syl[i]];
    return 0;
  }
  var HAN = /[㐀-鿿]/;

  function build(C) {
    var words = {};   // zh → {zh, py, ko, src}
    var charPy = {};  // 한 글자 → 성조 포함 음절
    function add(zh, py, ko, src) {
      if (!zh || !HAN.test(zh) || /[○…、，。！？]/.test(zh)) return;
      if (!words[zh]) words[zh] = { zh: zh, py: py, ko: ko, src: src };
      var chars = Array.from(zh), syl = syllables(py);
      if (chars.length === syl.length) chars.forEach(function (c, i) { if (!charPy[c]) charPy[c] = syl[i]; });
    }
    Object.keys(C.lessons || {}).forEach(function (lv) {
      C.lessons[lv].forEach(function (L) {
        L.vocab.forEach(function (v) { add(v.zh, v.py, v.ko, 'Day ' + L.day + ' 단어'); });
      });
    });
    var d = C.daily || {};
    (d.hanzi || []).forEach(function (h) {
      h.words.forEach(function (w) { add(w.zh, w.py, w.ko, 'Day ' + h.day + ' 한자 풀이'); });
      h.contrast.items.forEach(function (w) { add(w.zh, w.py, w.ko, 'Day ' + h.day + ' 한자 풀이'); });
    });
    (d.buzz || []).forEach(function (b) {
      add(b.zh, b.py, b.ko, 'Day ' + b.day + ' 중단어');
      b.parts.forEach(function (p) { add(p.c, p.py, p.ko, 'Day ' + b.day + ' 중단어'); });
    });
    (d.idioms || []).forEach(function (i) { add(i.zh, i.py, i.ko, 'Day ' + i.day + ' 성어'); });
    (d.lines || []).forEach(function (l) { (l.words || []).forEach(function (w) { add(w.zh, w.py, w.ko, 'Day ' + l.day + ' 명대사'); }); });
    (C.glossary || []).forEach(function (gl) { add(gl[0], gl[1], gl[2], '보충 사전'); });
    var maxLen = Object.keys(words).reduce(function (m, k) { return Math.max(m, Array.from(k).length); }, 1);

    /** 최장 일치로 문장 분절 → [{t:'你好', w:{...}|null, han:true}] */
    function segment(text) {
      var chars = Array.from(text), out = [], i = 0;
      while (i < chars.length) {
        if (!HAN.test(chars[i])) {
          var j = i; while (j < chars.length && !HAN.test(chars[j])) j++;
          out.push({ t: chars.slice(i, j).join(''), w: null, han: false }); i = j; continue;
        }
        var hit = null;
        for (var n = Math.min(maxLen, chars.length - i); n >= 1; n--) {
          var s = chars.slice(i, i + n).join('');
          if (words[s]) { hit = s; break; }
        }
        if (hit) { out.push({ t: hit, w: words[hit], han: true }); i += Array.from(hit).length; }
        else { out.push({ t: chars[i], w: null, han: true }); i++; }
      }
      return out;
    }
    return { words: words, charPy: charPy, segment: segment, lookup: function (zh) { return words[zh] || null; } };
  }

  var api = { build: build, syllables: syllables, toneOf: toneOf, HAN: HAN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DailyDict = api;
})(typeof window !== 'undefined' ? window : globalThis);
