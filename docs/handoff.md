# 인수인계 (Handoff)

> 새 세션은 이 문서 → `docs/decisions.md` 순서로 읽고 시작합니다. 세션을 마칠 때 `/handoff`로 갱신합니다.

**마지막 갱신:** 2026-12-03 · 랭킹 보드·별 소비형 열람 구현(SQL 적용·배포 전)

## 지금 상태
- **작업 폴더:** `C:\Users\hyungwoo\Downloads\daily-zh` (GitHub `zaijiangemen/daily-zh` main 의 clone). 첫 세션의 앱 임시 폴더는 더 쓰지 않음.
  - git 작성자는 이 저장소 로컬 설정에만 지정됨(PC 전역 설정 아님). `.supabase-db-password`는 이 폴더에만 있음(git 제외). Supabase 토큰 파일은 옮기지 않음.
- **웹:** https://daily-zh.vercel.app (로그인 필수, 로그인 전에는 모든 주소가 로그인 화면)
- **과정:** 초급 60일 · 중급 90일 · 고급 90일 완성, 모두 배포됨. 비즈니스는 로드맵만(`data/curriculum.js`).
- **메일 HTML:** 초급 60 · 중급 90 · 고급 90 — `node tools/make-site.js`가 `dist/site/emails/`에 생성.
- **로그인·기록 저장:** Supabase `daily-zh`(서울, ref `bypwbhxhoeoldzrwwoia`) — 가입·저장·RLS 격리 테스트 통과, 테스트 계정 삭제(실사용자 0명 상태).
- **검수:** `node tools/qa/check-course.js <beginner|intermediate|advanced>` 세 레벨 모두 중복 0, 사전 누락 0 (이 폴더에서 확인함).
- **디자인 검수(2026-12-02):** `docs/design-review.md` — P1·P2 수정 완료(다크 대비 토큰 `--*-fill`, 인쇄, 메일 대비·font 풀어쓰기, 모바일 목차 스와이프). **미배포**: `node tools/make-site.js` → 사용자 확인 후 vercel. D-22.
- **디자인 검사(Impeccable 훅):** 예문 상자의 한쪽 막대 테두리는 전체 테두리로 고침. 상아색 배경은 의도한 디자인이라 `.impeccable/config.json`에 `index.html` 한정 예외로 기록.
- **전역 Claude 설정(이 PC):** 토큰 절약 설정 적용 — `~/.claude/hooks/context_warn.py`(180k 토큰부터 알림), `settings.json`의 `UserPromptSubmit` 훅, 전역 `CLAUDE.md`의 “Add3. Token Saving”. 프로젝트 규칙(`CLAUDE.md`·`docs/handoff.md`·`/handoff`)이 우선.

- **기획 고도화(2026-12-02, 기획 세션):** 학습 설계·성과 측정·리워드 문서 작성 — `docs/learning-design.md`, `docs/metrics.md`, `docs/rewards.md`. 확정: D-23(참여형 순위만), D-24(수료 기준 없음), D-25(별·연속일), D-26(닉네임), D-27(opt-in 커뮤니티 보드). 미결 O-09·O-10 추가. 코드·DB는 바뀌지 않음. 운영·개인정보 문서(`ops.md`·`privacy.md`)는 이번에 우선순위가 아니어서 아직 없음.
- **리워드 1단계(2026-12-03, 개인 화면):** 홈 "나의 학습 도장" 카드(칭호·별·연속일·이번 주 출석·배지), 진도 화면 한 줄 요약, 완료 시 토스트. `assets/rewards.js` 신규, D-28. **미배포.** 칭호 이름·별 규칙·배지 목록은 2026-12-03 사용자가 초안 그대로 확정(바꿀 때는 `CONFIG`만 수정). 로컬 미리보기에서 라이트·다크·모바일 대비(AA)·콘솔 오류 없음 확인, 세 레벨 `check-course.js` 통과(기존 병음 참고 메모만).
  - 한계: 완료일은 이 기능 이후 완료분부터 기록됨(기존 로컬 완료분은 별만 반영, 출석 날짜 없음). 로그인 사용자는 서버 `done_at`으로 복원. 로그인 상태 실제 서버 연동(`done_at` 조회)은 로컬에서 미검증.

- **닉네임(2026-12-03, D-26):** 가입 화면 선택 입력 + 마이페이지 변경 카드 + 로그인 안내 문구 구현·푸시. **DB 적용 완료(2026-12-03 사용자가 SQL Editor에서 `supabase/migrations/2026-12-03-nickname.sql` 실행).** 운영 DB에서 테스트 계정 2개로 가입 닉네임 저장·변경·중복 거부·중복 시 자동 생성 확인(30일 제한도 확인했으나 이후 폐지). **30일 제한 폐지 SQL `supabase/migrations/2026-12-03-nickname-no-limit.sql`을 SQL Editor에서 실행해야 서버에서도 풀림** — 실행 전에는 서버가 2번째 변경부터 막고 화면엔 일반 오류 문구가 뜸. 테스트 계정은 사용자가 삭제함. 웹은 미배포.

- **배포(2026-12-03):** 리워드 1단계·닉네임(변경 제한 없음)·디자인 검수 수정분을 https://daily-zh.vercel.app 에 배포함. 로그인 상태 실제 화면은 사용자 확인 대기. 테스트 계정 삭제 완료.
- **랭킹 보드·별 소비(2026-12-03, D-30·D-31·D-32) — 구현 완료, 커밋·푸시됨, SQL 미적용·미배포.** 새 화면: 랭킹(`#/board`), 별 서재(`#/library`, 샘플 3개), 마이페이지 "랭킹 공개" 토글(기본 꺼짐). **SQL 적용 전에는 "준비 중" 안내만 뜨고 로그인·동기화는 정상**(실서버로 확인). 적용 순서: ① SQL Editor에 `supabase/migrations/2026-12-03-board-stars.sql` **내용** 실행(클립보드: `Get-Content supabase/migrations/2026-12-03-board-stars.sql -Raw -Encoding utf8 | Set-Clipboard`) ② 같은 방법으로 `supabase/tests/rewards-parity.sql` 실행 → "일치: 419 개 사례" 알림이 나와야 함(다르면 오류에 첫 불일치 사례) ③ 배포(사용자 확인 후). 로컬 검증: 실제 Postgres(PGlite, 설치는 임시 폴더)에서 스키마·마이그레이션 재실행·일치 419건·열람(중복·부족·모르는 항목)·보드 응답에 실명/ID 없음 확인. 화면은 서버 응답을 흉내 낸 가짜 값으로 확인(라이트·다크·모바일, 콘솔 오류 없음). **운영 DB에 테스트 계정은 만들지 않음.** 실서버 end-to-end(공개 켜기→보드 노출, 열람 차감)는 SQL 적용 후 사용자 계정으로 확인 필요. 사용자 확인 대기: 열람 가격(샘플 2·3·5), 개근 정의(D-32), 글귀·산문 실제 콘텐츠(`assets/library-config.js` + SQL `star_items` 둘 다 수정 후 `check-rewards-parity.js`), 본문 잠금 방식(O-11).
  - **갱신(2026-12-03): SQL 적용 완료(익명 호출로 함수 존재·권한 거부 확인) + 배포 완료.** 로그인 상태 end-to-end(랭킹 공개 토글→보드 노출, 열람 차감)는 사용자 확인 대기.
  - **홈 개편·마이페이지(2026-12-04 배포됨):** 홈은 학습 도장(절반)+랭킹 요약(최다 1위), 마이페이지는 닉네임·랭킹 공개 카드 나란히.
  - **별 서재 주 1편 공개(D-33, 2026-12-04) — 코드 커밋, SQL 미적용·미배포.** 가격 3 통일, 공개일(월요일) 서버 검증, 카테고리 탭. **적용 순서:** ① `Get-Content supabase/migrations/2026-12-04-library-weekly.sql -Raw -Encoding utf8 | Set-Clipboard` → SQL Editor 실행 ② 배포(사용자 확인 후). SQL 적용 전에도 화면은 문제없이 동작(공개 목록이 없으면 모두 공개로 봄, 가격은 서버 값 2·3·5 유지). 샘플 공개일: 11/30·12/7·12/14. 실제 글은 출처 확인본만 — 读者 같은 잡지 글은 저작권 허락 필요. 사용자 확인 대기: 콘텐츠 출처 방식, O-11.
  - **홈 "오늘" 기준 변경(2026-12-04):** 메일 발송 vs 자유 학습이 미정이라, 홈 카드·"오늘의 학습"·코너의 "오늘 Day"는 날짜가 아니라 **레벨별로 아직 안 마친 가장 앞의 Day**(`nextDay`, app.js). 카드 날짜는 오늘 날짜, 버튼은 "Day N 이어서 학습", 과정 카드는 "N / 60일 완료", 홈의 "매일 아침 메일 발송" 문구 삭제. `curriculum.js`의 `startDate`·코스 화면의 Day별 예정 날짜는 그대로(발송 방식 확정 시 정리 — O-06).
  - **별 서재 콘텐츠(2026-12-04, 보류):** 근대 산문(朱自清·鲁迅 등) 중심으로 가기로 함. 검토용 샘플은 `docs/library-samples.md`(앱·DB 미반영, 원문은 위키문고 대조, 병음·뜻은 사람 검수 필요). 구성원 제공 계획이 없어 **자동 수집·서버 본문 이관(O-11 방식 A)은 하지 않고 보류**. 실제로 쓰게 되면 ① 8~12주치 선정·원문 대조 ② 본문을 서버 `star_items`로 옮기기(SQL 한 번 더) ③ 이후 SQL로 글 추가(배포 불필요). ctext.org는 자동 수집을 막아 두니 쓰지 말 것.
- **(이전) 다음 작업(D-30·D-31 확정, 새 세션 권장):** ① 랭킹 TOP 10 보드(opt-in, 닉네임·칭호·별, 연속·출석·별 합계) ② 별 소비형 열람(누적 별/사용 가능 별 분리, 글귀·산문). 둘 다 **서버 집계가 필요**: `profiles.show_on_board`, 별 사용 테이블, `progress`로 별을 계산하는 security definer 함수(실명·user_id 비노출, RLS 유지 D-15). 별 계산식은 `assets/rewards.js` `CONFIG`와 SQL이 같아야 하므로 한쪽을 고치면 다른 쪽도 고칠 것. 글귀·산문 콘텐츠·열람 가격은 사용자가 이후 제공(미정). DB 변경은 토큰이 없어 SQL Editor 실행을 사용자에게 안내(`supabase/migrations/`에 파일로).

## 자주 쓰는 명령
```
node tools/serve.js                         # 로컬 미리보기 http://localhost:5173
node tools/qa/check-course.js advanced      # 과정 전체 검수 (레벨마다)
node tools/qa/make-review.js --pdf          # 사람 검수 자료 review/ 생성 (PDF는 샌드박스 밖에서, Chrome 사용)
node tools/make-site.js                     # 배포 폴더 dist/site 생성 (메일 포함)
cd dist/site && vercel deploy --prod --yes  # 배포 (Vercel CLI 로그인 필요, 배포 전 사용자 확인)
git push                                    # GitHub
```
- 로컬에서 로그인 화면 없이 콘텐츠만 보려면 브라우저 콘솔에서 `DZ.cloud.enabled=false; location.hash='#/advanced/1'`.
- PowerShell에서 `git push`가 로그인 창을 못 띄우면 `$env:GCM_INTERACTIVE='always'` 후 다시.
- `Downloads` 아래에 파일을 만들거나 복사할 때 샌드박스가 막으면(“액세스가 거부되었습니다”) 권한 확인 후 샌드박스 밖에서 실행.

## 다음 할 일 (우선순위)
1. ~~**사용자:** Supabase 개인 액세스 토큰 폐기~~ — 2026-12-02 사용자가 “폐기한 것 같다”고 답함. 확실히 하려면 https://supabase.com/dashboard/account/tokens 에 남은 토큰이 없는지 한 번 확인.
1-1. **리워드 구현 순서(D-27):** ① ~~출석·연속일·별·칭호 개인 화면~~(완료, 이름 확정 대기) → ② ~~초대 코드~~(D-29로 하지 않음) → ③ ~~닉네임~~(구현 완료, SQL 적용 대기) → ④ 커뮤니티 보드는 D-30으로 **재개**(opt-in, 초대 코드 없이), 별 소비형 열람은 D-31. 사용자가 메시지에 "이름·성별"로 쓴 것은 현행 로그인(이름·생년월일, D-14)의 오기로 보고 생년월일로 안내문을 씀 — 로그인 방식을 바꾸자는 뜻이면 D-14와 충돌하므로 먼저 확인.
2. **문서 추가(사용자가 관심 보인 것):**
   - `CLAUDE.md` 작업 규칙 보강 — 먼저 확인받을 일(배포·DB 변경·대량 재생성·사용자 데이터 삭제), 큰 병렬 작업 전 개수·예상 시간 예고
   - `docs/ops.md` — 메일 발송 절차·휴일 수정, `learner_summary` 조회, 계정 삭제 요청 처리, Supabase 무료 플랜 일시정지 대응
   - `docs/privacy.md` — 수집 항목(이름만, 생년월일 미저장)·보관·삭제 요청, 가입 화면에서 연결
   - (선택) `docs/content-style.md` 문체 가이드, `docs/review-checklist.md` 사람 검수 체크리스트
3. **콘텐츠 사람 검수** — 자료 준비 완료(2026-12-02): `review/검수자료.pdf`(안내 + 명대사 우선 확인 M-01~35 + 명대사 전체 180 + 레슨 샘플 L-1~8). 사용자가 중국어 담당자에게 전달할 차례. 회신(M-/L-번호별 판정)이 오면 `data/*.js`에 반영 → 세 레벨 `check-course.js` → `node tools/qa/make-review.js --pdf`로 자료 재생성.
4. **디자인 후속(O-08):** 사내 PC 글꼴 로딩·Outlook 메일·인쇄 미리보기 사람 눈 확인. 수정분 배포(사용자 확인 필요).
5. **미결 사항 O-03 ~ O-07** (`docs/decisions.md` 끝; O-02 초대 코드는 D-29로 종료): 휴일 대조, 발음 mp3, 고급 어색한 단어 정리, 실제 메일 발송 방식, 비즈니스 과정.

## 이 세션에서 알게 된 함정
- 병렬 작성 에이전트는 서로 파일을 못 봐서 단어가 수백 개 겹침 → `tools/qa/dedupe-vocab.js`로 정리.
- 웹 검색 한도가 에이전트 공용이라 9개 병렬 작성 중 소진 → 명대사 39개가 빈 채로 옴. 명대사는 작성과 분리된 검증 단계로, 고전·문학 원문을 적극 활용.
- 새 사전 단어가 들어오면 다른 레벨 문장의 분절이 바뀌어 `unknown`이 생김(예: 不便宜, 旧衣服) → 콘텐츠 추가 후 세 레벨 모두 재검사.
- Bash 도구가 가끔 `fork: Permission denied`로 실패 → PowerShell 사용. 긴 `node -e` 한 줄 스크립트는 따옴표가 깨지므로 파일로 써서 실행.
- 텍스트 일괄 치환(sed) 중 함수 본문이 자기 호출로 바뀌어 무한 루프가 난 적이 있음 → 치환 후 브라우저 콘솔 오류 확인.
- OneDrive 바탕화면 폴더는 작업 공간 신뢰가 거절됨 → 로컬 폴더(Downloads 등) 사용.
