# Daily 中文 — 프로젝트 안내 (Claude용)

사내 중국어 Daily 학습지(웹 + 메일). 초급 60일·중급 90일·고급 90일, Supabase 로그인, Vercel 배포.

공통 규칙(세션 시작·세션 분리·`/handoff`·한국어 등)은 `~/.claude/CLAUDE.md`를 따른다. 아래는 이 프로젝트에만 해당하는 내용이다.

## 이 프로젝트에서
- 콘텐츠를 만들 때는 `docs/agents.md`의 에이전트 순서를 따른다.
- 세션 분리 기준의 “새 영역” 예: 새 레벨/과정 콘텐츠, 초대 코드, 발음 mp3, 메일 발송 연동.

## 검수
- 콘텐츠(`data/*.js`)를 바꾼 뒤에는 세 레벨 모두 검사한다(사전 분절이 다른 레벨에 영향을 줌): `node tools/qa/check-course.js beginner|intermediate|advanced` — 중복 0·사전 누락 0이어야 한다.
- 세션을 넘기기 전에도 이 검수가 통과한 상태로 커밋·푸시한다.

## 지켜야 할 것
- 명대사·사실 정보는 기억으로 쓰지 않는다(D-07, D-10). 불확실한 항목은 `검수-필요-명대사.md`에 남긴다.
- `assets/cloud.js`의 계정 해시 규칙(D-14)은 바꾸지 않는다 — 바꾸면 기존 사용자가 로그인할 수 없다.
- 비밀 파일 `.supabase-token`, `.supabase-db-password`는 커밋하지 않는다.
- 배포: `node tools/make-site.js` → `cd dist/site && vercel deploy --prod --yes`. 배포 전에 사용자 확인을 받는다.
