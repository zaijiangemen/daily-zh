# 콘텐츠 제작 에이전트 사용법

이 저장소에는 Daily 中文 과정을 만들 때 쓴 Claude Code 에이전트가 `.claude/agents/` 에 들어 있습니다. 저장소를 Claude Code로 열면 바로 쓸 수 있고, 다른 프로젝트에서도 쓰려면 파일을 `~/.claude/agents/` 로 복사하세요.

| 에이전트 | 하는 일 |
|---|---|
| `zh-curriculum-planner` | 레벨·Day 범위를 받아 주차표와 Day별 배정표(주제·이야기·부수/성어·중단어·명대사 작품)를 `docs/plan-<level>.md` 로 만들고 10일 단위 작성 지시문을 나눔 |
| `zh-lesson-writer-beginner` | 초급 10일치를 `data/beginner-N.js` 에 작성 + 자체 검증 (`docs/writer-spec-beginner.md`) |
| `zh-lesson-writer-intermediate` | 중급 이상 10일치를 `data/<level>-N.js` 에 작성 + 자체 검증 (`docs/writer-spec-intermediate.md`) |
| `zh-course-qa` | 합친 뒤 전체 검수: 단어 중복 자동 정리, 사전 누락 보충, 명대사 중복 목록화 |
| `zh-quote-verifier` | 중복·불확실한 명대사/중단어를 웹 검색으로 검증된 대사로 교체 |

## 새 과정을 만드는 흐름 (예: 고급 90일)
1. **설계** — "zh-curriculum-planner 로 고급(advanced) 90일 배정표 만들어 줘"
2. **작성 (병렬)** — 배정표의 묶음마다 작성 에이전트를 동시에 실행: "zh-lesson-writer-intermediate 9개를 병렬로, 각각 docs/plan-advanced.md 의 묶음 1~9로 data/advanced-1.js … -9.js 작성"
   - 고급은 중급 형식을 그대로 씁니다. `data/curriculum.js` 의 advanced 모듈 `status` 를 `'open'` 으로, `index.html` 에 script 태그 추가.
3. **검수** — "zh-course-qa 로 advanced 검수" → 병렬 작성 특성상 단어·명대사 중복이 꼭 생기므로 이 단계는 생략하지 마세요.
4. **명대사 정리** — "zh-quote-verifier 로 QA가 넘긴 목록 교체"
5. **메일·배포** — `node tools/build-emails.js --level=advanced --base-url=<웹 주소>` → 정적 호스팅에 업로드

## 검수 도구 (`tools/qa/`)
- `verify-writer.js <level> <file> <from> <to>` — 작성 에이전트용 단일 파일 검증
- `check-course.js <level>` — 과정 전체 검수
- `dedupe-vocab.js <level> [--apply]` — 단어 중복 자동 정리

## 이번에 배운 점
- 작성 에이전트는 서로의 파일을 못 보므로 **단어·명대사·중단어 중복이 반드시 생깁니다.** QA 단계에서 정리하세요.
- 명대사는 작가가 확인 가능한 대사를 못 찾으면 유명한 몇 작품(功夫, 哪吒 등)으로 몰립니다. 배정표에서 작품을 다양하게 주고, “기억으로 쓰지 말 것·두 출처 확인”을 지시문에 꼭 넣으세요.
- 영화의 주제 요약(예: 中国机长 “敬畏生命…”)을 대사로 착각하기 쉬우니 검증 시 주의.
