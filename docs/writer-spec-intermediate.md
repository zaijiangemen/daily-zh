# Daily 中文 — 중급(Intermediate, HSK 3–4) 작성 규칙

ROOT = 이 저장소의 루트(index.html 이 있는 폴더). 모든 명령은 ROOT에서 실행합니다.

"Daily 中文" is a Korean-language daily Chinese study sheet for company employees. You are writing part of the **90-day intermediate course** (HSK 3–4). Learners are Korean office workers who finished the beginner course. Everything explanatory is written in natural, friendly Korean (same tone as existing files). Chinese is simplified.

**Accuracy beats everything.** Correct simplified Chinese; correct Hanyu Pinyin with tone marks (write citation tones, except 不/一 which this project writes with their changed tone: bú shì, yí ge, yì tiān; neutral tones where standard, e.g. 看看 kànkan, 桌子上 zhuōzi shang); correct Korean meanings; true facts only. If you are not sure of a fact, number, date, or a quote's exact wording, leave it out or pick something you are sure of. Never invent quotes.

## Read first (do NOT edit files you were not asked to edit)
- `data/beginner-2.js` — lesson object format and tone of writing
- `data/intermediate-1.js` — a finished intermediate file (all fields, `C.daily.*.concat` + glossary pattern)
- `data/daily-extras.js` — stories / buzz entry formats (beginner)
- all `data/beginner-*.js` and existing `data/intermediate-*.js` vocab lists — the words learners already know

## Your file
Create `data/intermediate-N.js` (N given in your task):
```js
/* 중급 — Day A–B */
(function (g) {
  var C = g.DAILY_ZH;
  var LV = 'intermediate';
  var L = [ /* lesson objects */ ];
  C.lessons[LV] = (C.lessons[LV] || []).concat(L).sort(function (a, b) { return a.day - b.day; });
  C.daily.stories = C.daily.stories.concat([ /* … */ ]);
  C.daily.lines   = C.daily.lines.concat([ /* … */ ]);
  C.daily.idioms  = C.daily.idioms.concat([ /* … */ ]);
  C.daily.buzz    = C.daily.buzz.concat([ /* … */ ]);
  C.glossary = (C.glossary || []).concat([ /* [한자, 병음, 뜻] */ ]);
})(typeof window !== 'undefined' ? window : globalThis);
```
Then add `<script src="data/intermediate-N.js"></script>` to `index.html` after the last intermediate script (only if it is not there yet).

## Lesson object
`{ day, week, weekTitle, minutes, title, subtitle, goals[3], background[2–3 {h,p}], points[2–3 {title,desc,examples[2–5 {zh,py,ko}]}], vocab[10 {zh,py,ko}], dialogue{scene, lines[6–8 {s,zh,py,ko}]}, reading{title, zh, py, ko}, quiz[4 {q,options[3–4],answer(0-based),explain}], tip{title,body}, mission }`
- `minutes`: 20 or 25.
- `reading`: one passage, **100–180 Chinese characters**, HSK 3–4 level, on the day's theme. `py` = full pinyin, `ko` = natural Korean translation. One quiz question tests the reading.
- vocab: 10 words NEW to the whole project (not in any existing lesson's vocab).
- dialogue speakers 'A' / 'B' (or '나' for a monologue). Fictional names only (王经理, 李明, 金民秀, 张总, 刘老师, 小陈 …). No real contact info.
- Bold `**x**` only inside background `p`.

## Extras (every entry has `level: 'intermediate'` and `day`)
1. **stories** — `{ level, day, tag, title, lead, body[2], fact{num,label} }` — society, history, business, regional culture, tech. Don't repeat existing story topics.
2. **lines** (오늘의 명대사) — `{ level, day, zh, py, ko, source:{ zh, ko, year, type }, who, context, why, use:{zh,py,ko}, words[2–4 {zh,py,ko}] }`
   - A real, well-known line (≤ ~30 chars) from a Chinese drama / film / animation / variety show, or a viral internet phrase. Wording must be confirmed (ideally ≥2 independent sources via web search). Short quotation only.
   - `type` ∈ '드라마' | '영화' | '애니메이션' | '예능' | '인터넷' | '다큐'.
   - **No line and no work may repeat** anything already in `C.daily.lines` (check all files). A work may appear at most twice in the whole course.
   - For Cantonese originals give the well-known Mandarin version and say so in `context`.
3. **idioms** (오늘의 성어·관용어) — `{ level, day, zh, py, ko, literal, origin, usage, ex:{zh,py,ko}, similar? }` — only well-established origins; otherwise explain the image.
4. **buzz** (오늘의 중단어) — `{ level, day, zh, py, ko, tag, office:'ok'|'casual'|'caution', parts[{c,py,ko}], story, ex{zh,py,ko} }` — must not repeat any existing buzz word (both levels) or any quote. No vulgar words.

## Glossary — everything tappable must resolve
Every Chinese word in dialogue lines, point examples, `reading.zh`, `lines[].zh`, `lines[].use.zh`, `idioms[].ex.zh`, `buzz[].ex.zh` must be found in the dictionary (all vocab + buzz parts + line words + idioms + glossary). Add glossary rows for anything missing — multi-character words as one unit, one pinyin syllable per character (erhua 一点儿 yìdiǎnr is the only exception). Names in sentences need glossary rows too.

## Verify before you finish
```
node tools/qa/verify-writer.js intermediate intermediate-N.js A B
```
Fix until: `lessons <B-A+1>`, `dup vocab none`, `schema ok`, `unknown:` empty.

Reply briefly: file path, the verification output, and any facts / quotes you were unsure of and how you handled them.
