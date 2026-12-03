/* 별로 여는 글귀·산문 목록과 가격 (D-31) — 이 파일 한 곳에서만 고친다.
 *  · 가격의 기준은 서버(`star_items`)입니다. 여기 cost 는 화면 표시용이며, 서버 값과 다르면 서버 값이 적용됩니다.
 *    항목을 추가·수정하면 supabase/migrations/…-board-stars.sql 의 star_items 목록도 같이 고치고,
 *    `node tools/qa/check-rewards-parity.js` 로 id·가격이 같은지 확인하세요.
 *  · 아래 3개는 구조 확인용 샘플입니다(실제 글귀·산문·가격은 준비되면 교체).
 *  · kind: quote(글귀) · essay(산문)
 */
window.DZ_LIBRARY = {
  items: [
    { id: 'sample-quote-1', kind: 'quote', title: '샘플 글귀 1', cost: 2, body: ['구조 확인용 샘플 글귀예요. 실제 글귀는 준비되는 대로 이 자리에 들어와요.'] },
    { id: 'sample-quote-2', kind: 'quote', title: '샘플 글귀 2', cost: 3, body: ['이것도 샘플이에요. 별을 쓰면 이 칸이 열린다는 흐름만 확인해 보세요.'] },
    { id: 'sample-essay-1', kind: 'essay', title: '샘플 산문 1', cost: 5, body: ['샘플 산문의 첫 문단이에요. 산문은 여러 문단으로 이루어질 수 있어요.', '두 번째 문단이에요. 실제 산문이 들어오면 문단 수만큼 이렇게 이어서 보여 줘요.'] },
  ],
};
