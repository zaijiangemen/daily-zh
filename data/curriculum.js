/*
 * Daily 中文 — 전체 과정 구성 / 발송 일정 설정
 * - levels: 레벨별 메타 정보와 로드맵(모듈 단위)
 * - schedule: 메일 발송/“오늘의 학습” 계산 기준
 * 레슨 본문은 data/<level>.js 에 들어 있습니다.
 */
(typeof window !== 'undefined' ? window : globalThis).DAILY_ZH = (function (g) {
  var C = g.DAILY_ZH || {};

  C.program = {
    name: 'Daily 中文',
    tagline: '하루 15분, 매일 아침 받아보는 사내 중국어 학습지',
    sender: '사내 언어학습 지원 TF', // 메일 하단 발신 표기 — 실제 부서명으로 바꿔 쓰세요
  };

  C.schedule = {
    startDate: '2026-12-07', // Day 1 발송일 (월요일 권장)
    skipWeekends: true,      // 주말 발송 안 함
    // 발송 쉬는 날 (YYYY-MM-DD) — 설 연휴·대체공휴일은 사내 휴무 공지에 맞게 꼭 확인·수정하세요
    holidays: ['2026-12-25', '2027-01-01', '2027-02-05', '2027-02-08', '2027-02-09', '2027-03-01'],
  };

  C.levels = [
    {
      id: 'beginner',
      name: '초급',
      en: 'Beginner',
      hsk: 'HSK 1~2급',
      desc: '3개월(60일) 과정. 성조·발음부터 시작해 일상·출장 회화를 거쳐 HSK 2급 수준까지 단계를 밟아 갑니다.',
      status: 'open',
      modules: [
        { name: '1단계 · 발음과 첫 대화', days: '1–20', status: 'open',
          topics: ['중국어 배경지식·성조 맛보기', '성모(자음)·운모(모음)·병음 규칙', '성조와 성조 변화 규칙', '인사·자기소개·이름', '숫자·나이·날짜·시간', '가족·직업', '식당·쇼핑·길 찾기', '조동사로 바람·능력 말하기'] },
        { name: '2단계 · 생활 회화 넓히기', days: '21–40', status: 'open',
          topics: ['과거 了·경험 过·진행 在', '계획 打算', '비교 比·정도 표현', '날씨·옷', '교통·택시·표 예약', '전화·메신저·약속', '취미·주말 계획'] },
        { name: '3단계 · HSK 2급 완성', days: '41–60', status: 'open',
          topics: ['결과보어·방향보어·정도보어', '가능보어 맛보기', '是…的 강조', '因为·虽然·如果·还是', '병원·약국', '호텔 체크인·문제 해결', '부탁·동사 중첩', 'HSK 2급 모의 문제'] },
      ],
    },
    {
      id: 'intermediate',
      name: '중급',
      en: 'Intermediate',
      hsk: 'HSK 3~4급',
      desc: '3개월(90일) 과정. 드라마·영화 명대사와 성어 이야기, 짧은 읽기로 실제 쓰이는 중국어를 익히고 회의·출장 회화에서 HSK 4급까지 갑니다.',
      status: 'open',
      modules: [
        { name: '중급 1 · 문장 구조 다지기', days: '1–30', status: 'open',
          topics: ['了·过·着와 就·才·又·再', '결과·방향·가능·수량 보어', '把 구문', '被 구문·비교 심화', '복문 접속사', '반어·강조 표현'] },
        { name: '중급 2 · 직장 생활 회화', days: '31–60', status: 'open',
          topics: ['첫 출근·업무 소개', '회의와 의견 말하기', '업무 요청·보고·이메일', '식사 자리와 건배사', '출장·거래처 방문', '고객 응대·전화'] },
        { name: '중급 3 · 읽기와 HSK 4급', days: '61–90', status: 'open',
          topics: ['칼럼·뉴스 읽기', '숫자·통계 표현', '성어·관용어·속담', 'HSK 4급 쓰기', 'HSK 4급 실전 모의', '회사 소개 프레젠테이션·수료'] },
      ],
    },
    {
      id: 'advanced',
      name: '고급',
      en: 'Advanced',
      hsk: 'HSK 5~6급',
      desc: '3개월(90일) 과정. 시사 토론과 논리적인 의견 말하기, 서면어·비즈니스 문서, 현대 문학과 고전 명구 읽기로 HSK 5~6급 수준의 깊이 있는 중국어를 익힙니다.',
      status: 'open',
      modules: [
        { name: '고급 1 · 시사와 토론', days: '1–30', status: 'open',
          topics: ['고급 의견 표현·찬반 토론', '논리 접속(况且·与其…不如·宁可…也)', '저출생·고령화, 청년 취업', 'AI와 일자리, 환경', '도시와 농촌, 소비·교육'] },
        { name: '고급 2 · 서면어와 비즈니스 문서', days: '31–60', status: 'open',
          topics: ['서면어 vs 구어(之·其·于·以·则)', '공문·보고서 문체', '고급 이메일·회의록', '프레젠테이션·협상', '계약 용어·데이터 서술', '사과·클레임 문서'] },
        { name: '고급 3 · 깊이 있는 읽기와 HSK 5~6급', days: '61–90', status: 'open',
          topics: ['현대 문학 맛보기', '고전 명구', '신문 사설·과학기술 글', '경제 리포트', 'HSK 5·6급 쓰기·모의', '고급 수료'] },
      ],
    },
    {
      id: 'business',
      name: '비즈니스',
      en: 'Business',
      hsk: 'BCT · 실무',
      desc: '미팅, 협상, 이메일, 프레젠테이션 등 중국 파트너와 일할 때 바로 쓰는 실무 중국어.',
      status: 'planned',
      modules: [
        { name: '비즈니스 1 · 첫 미팅', days: '1–20', status: 'planned', topics: ['명함 교환·소개', '회사·제품 소개', '일정 조율', '비즈니스 식사 예절'] },
        { name: '비즈니스 2 · 커뮤니케이션', days: '21–40', status: 'planned', topics: ['비즈니스 이메일', '화상회의 진행', '보고·프레젠테이션'] },
        { name: '비즈니스 3 · 협상과 계약', days: '41–60', status: 'planned', topics: ['가격·조건 협상', '계약 용어', '클레임 대응', '관시(关系) 문화'] },
      ],
    },
  ];

  C.lessons = C.lessons || {};
  C.daily = C.daily || { stories: [], hanzi: [], buzz: [], lines: [], idioms: [] }; // 이야기·한자 풀이·중단어 (data/*.js 가 이어 붙임)
  C.glossary = C.glossary || [];
  return C;
})(typeof window !== 'undefined' ? window : globalThis);
