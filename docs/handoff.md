# 인수인계 (Handoff)

> 새 세션은 이 문서 → `docs/decisions.md` 순서로 읽고 시작합니다. 세션을 마칠 때 `/handoff`로 갱신합니다.

**마지막 갱신:** 2026-12-02 · 첫 세션(기획 ~ 고급 과정 배포)

## 지금 상태
- 웹: https://daily-zh.vercel.app (로그인 필수) · 저장소: `zaijiangemen/daily-zh` (main)
- 과정: 초급 60일 · 중급 90일 · 고급 90일 완성, 모두 배포됨. 비즈니스는 로드맵만(`data/curriculum.js`).
- 메일 HTML: 초급 60 · 중급 90 · 고급 90 — `node tools/make-site.js`가 `dist/site/emails/`에 생성.
- 로그인·기록 저장: Supabase `daily-zh`(서울) — 가입·저장·RLS 격리 테스트 통과, 테스트 계정은 삭제(실사용자 0명 상태에서 인계).
- 검수: `node tools/qa/check-course.js <beginner|intermediate|advanced>` 세 레벨 모두 중복 0, 사전 누락 0.

## 자주 쓰는 명령
```
node tools/serve.js                         # 로컬 미리보기 http://localhost:5173
node tools/qa/check-course.js advanced      # 과정 전체 검수 (레벨마다)
node tools/make-site.js                     # 배포 폴더 dist/site 생성 (메일 포함)
cd dist/site && vercel deploy --prod --yes  # 배포 (Vercel CLI 로그인 필요)
git push                                    # GitHub (Git Credential Manager 로그인)
```
- 로컬에서 로그인 화면 없이 콘텐츠만 보려면 브라우저 콘솔에서 `DZ.cloud.enabled=false; location.hash='#/advanced/1'`.
- PowerShell에서 `git push`가 로그인 창을 못 띄우면 `$env:GCM_INTERACTIVE='always'` 후 다시.

## 다음 할 일 (우선순위)
1. 사용자: Supabase 개인 액세스 토큰 폐기(https://supabase.com/dashboard/account/tokens) — 안내함, 완료 여부 미확인.
2. 콘텐츠 사람 검수 준비 — `검수-필요-명대사.md`(중급 16 · 고급 중간 확신 7) 정리본 공유.
3. 미결 사항 O-02 ~ O-07 (`docs/decisions.md` 끝) 중 사용자가 고르는 것.

## 이 세션에서 알게 된 함정
- 병렬 작성 에이전트는 서로 파일을 못 봐서 단어가 수백 개 겹침 → `tools/qa/dedupe-vocab.js`로 정리.
- 웹 검색 한도가 에이전트 공용이라 9개 병렬 작성 중 소진 → 명대사 39개가 빈 채로 옴. 명대사는 작성과 분리된 검증 단계로.
- 새 사전 단어가 들어오면 다른 레벨 문장의 분절이 바뀌어 `unknown`이 생김(예: 不便宜, 旧衣服) → 콘텐츠 추가 후 세 레벨 모두 재검사.
- Bash 도구가 가끔 `fork: Permission denied`로 실패 → PowerShell 사용.
- 앱이 만든 임시 작업 폴더에서 시작한 세션이라, 다음 세션은 GitHub에서 원하는 폴더로 clone 해서 여는 것을 권장.
