# Daily 中文 — 초급(Beginner, HSK 1–2) 작성 규칙

ROOT = 이 저장소의 루트(index.html 이 있는 폴더). 모든 명령은 ROOT에서 실행합니다.

You write part of the beginner course of "Daily 中文", a Korean-language daily Chinese study sheet for company employees. Everything explanatory is in natural, friendly Korean (same tone as existing files). Chinese is simplified.

**Accuracy beats everything:** correct simplified Chinese, correct Hanyu Pinyin with tone marks (citation tones, except 不/一 which this project writes with their changed tone: bú shì, yí ge, yì tiān), correct Korean meanings, true facts only. If unsure of a number, choose a fact you are sure of.

## Read first
`data/beginner-2.js` (lesson objects), `data/daily-extras.js` (stories / hanzi / buzz), `data/glossary.js`, and all other `data/beginner-*.js` vocab lists.

## Your file — `data/beginner-N.js`
```js
/* 초급 — Day A–B */
(function (g) {
  var C = g.DAILY_ZH;
  var L = [ /* lesson objects */ ];
  C.lessons.beginner = (C.lessons.beginner || []).concat(L).sort(function (a, b) { return a.day - b.day; });
  C.daily.stories = C.daily.stories.concat([ /* … */ ]);
  C.daily.hanzi = C.daily.hanzi.concat([ /* … */ ]);
  C.daily.buzz = C.daily.buzz.concat([ /* … */ ]);
  C.glossary = (C.glossary || []).concat([ /* [한자, 병음, 뜻] */ ]);
})(typeof window !== 'undefined' ? window : globalThis);
```
Add the `<script>` tag to `index.html` after the last beginner script if missing.

## Lesson rules
`{ day, week, weekTitle, minutes(15|20), title, subtitle, goals[3], background[2–3 {h,p}], points[2–3 {title,desc,examples[1–5 {zh,py,ko}]}], vocab[8], dialogue{scene, lines[3–5 {s,zh,py,ko}]}, quiz[3 {q,options[2–4],answer}], tip{title,body}, mission }`
- vocab: exactly 8 words new to the whole project.
- dialogue speakers 'A'/'B' (or '나') in workplace / business-trip / daily-life scenes. Fictional names only.
- Bold `**x**` only inside background `p`.

## Extras (one each per day)
- **stories** `{day, tag, title, lead, body[2], fact{num,label}}` — no repeated topics.
- **hanzi** `{day, radical, name(한국 부수 이름), meaning, intro, words[4–6 {zh,py,ko,why}], contrast{title, base, items[3–5 {zh,py,part,ko}]}}` — contrast shows how one component changes meaning with different radicals. Only characters you are sure actually contain the radical.
- **buzz** `{day, zh, py, ko, tag, office:'ok'|'casual'|'caution', parts[{c,py,ko}], story, ex{zh,py,ko}}` — no repeats of existing buzz words, no vulgar words.

## Glossary
Every Chinese word in dialogue lines, point examples, hanzi words/contrast and buzz `ex.zh` must resolve in the dictionary. Add glossary rows (multi-char units, one pinyin syllable per character).

## Verify
```
node tools/qa/verify-writer.js beginner beginner-N.js A B
```
Fix until `lessons <B-A+1>`, `dup vocab none`, `schema ok`, `unknown:` empty. Reply with the file path, the output, and anything you were unsure of.
