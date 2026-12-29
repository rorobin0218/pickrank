/* 픽랭크 PickRank v7 — 정적 프런트엔드 (방문자용 쇼핑 페이지)
 * data/products.json (골드박스 + 베스트 랭킹 + 키워드 검색 통합 캐시 + price_history)만 읽어
 * 브라우저 안에서 즉시 검색·필터·정렬한다. 방문자 검색은 외부 API를 호출하지 않는다.
 *
 * v3에서 분리: 운영용 API 사용량(quota.json)은 admin.html / admin.js 에서만 읽는다.
 *
 * v5: 상품 영역에서 좌우 스와이프(터치)로 모드 탭(goldbox ↔ best ↔ drops ↔ all)을 전환한다.
 * v6: 4개 모드 슬라이드를 가로 플렉스 트랙(뷰페이저)에 미리 배치해, 손가락 이동량 dx를
 *     트랙에 그대로 반영하는 1:1 실시간 가로 캐러셀. 양끝 러버밴드·거리/속도 스냅 지원.
 *     iOS Safari 등 beforeinstallprompt가 없는 환경에서도 헤더 '앱 설치' 버튼을 노출하고
 *     3단계 안내 바텀시트(공유 → 홈 화면에 추가 → 추가)를 띄운다.
 * v7: API 추가 호출 0회 — 전부 localStorage 클라이언트 처리.
 *     ❤️ 찜(관심상품, pickrank_wishlist_v1) + 찜 필터 칩 + 가격 내림 알림 칩
 *     🏷️ 인기 검색어 칩(실제 결과가 있는 키워드만 동적 표시, 가로 스크롤)
 *     👁️ 최근 본 상품(pickrank_recent_v1, 최대 10개, 1줄 가로 스크롤 바)
 *     🏆 관측 최저 배지(price_history 2점 이상 + 현재가 <= 최솟값) · 🏷️ 내림 탭 '가격 오른 상품' 섹션
 * v9: API 추가 호출 0회 — 기존 price_history 그대로 상품별 가격 추이를 크게 보는 바텀시트(PC 중앙 모달).
 *     모든 카드의 초슬림 '📈' 추이 버튼 + 내림 탭 미니 그래프 박스 자체가 열기 버튼.
 *     큰 SVG 그래프(점 탭/호버 시 날짜·가격 툴팁) · 최저/평균/최고 · 날짜별 기록 · 쿠팡에서 보기.
 * v10: API 추가 호출 0회 — 직전 기록가 대비 ±40% 이상 급변하거나 image_changed 표시가 있는 상품은
 *     수량·묶음(옵션)이 바뀌었을 가능성이 커서 isLikelyOptionShift로 판정한다.
 *     내림 메인 목록·관측 최저 배지·찜 내림 알림에서 제외하고 '⚠️ 옵션·수량 변동 확인 필요' 섹션으로 분리,
 *     카드·바텀시트 배지는 '⚠️ 옵션 확인'으로 대신 표시한다.
 * v11: API 추가 호출 0회 — 이미지·카테고리·가격 추이 보강.
 *     (1) 쿠팡 상품 이미지를 300×300 썸네일(thumbnail.coupangcdn.com)로 축소 + IntersectionObserver 로
 *         활성 슬라이드의 뷰포트 근처만 지연 로드(원본 대용량 이미지 전량 다운로드 방지),
 *         referrerpolicy="no-referrer", 실패 시 카테고리 이모지 + '이미지 준비 중' 자리표시.
 *     (2) 같은 이름 상품(동명 상품)에 ID 끝 4자리 안내를 붙여 구분, 수량·옵션 안내 유지.
 *     (3) category 필드(coupang_category 정규화)로 전체·내림 탭에 카테고리 필터 칩 추가,
 *         바텀시트에 일별 / 최근 시간대별(price_history_intraday) 전환 토글 추가.
 * v12: API 추가 호출 0회 — 베스트 카테고리명 배지 & 변동 탭 개편.
 *     (1) 베스트 탭 전체 보기에서 좌상단 순위 리본을 '식품 1위'·'가전 3위'처럼 짧은 카테고리명 + 순위로 표시.
 *         (특정 베스트 카테고리 칩을 고르면 기존 1위~20위 표시 유지)
 *     (2) 내림 탭 이름을 '🏷️ 변동'으로 변경 — 탭 배지·결과 줄은 가격 내린 상품 + 가격 오른 상품 합계를 보여 주고,
 *         찜 내림 알림 칩 문구·aria-label도 '변동 탭'으로 통일. ?mode=drops URL과 내부 변수명은 그대로 유지.
 * v13: API 추가 호출 0회 — 벤치마킹(다나와·에누리·CamelCamelCamel·Keepa·네이버 쇼핑) 반영.
 *     (1) 가격 위치 게이지 — 일별 관측 2점 이상(옵션 변동 의심 제외) 상품의 바텀시트에
 *         '관측 최저 ──●── 관측 최고' 바 + 평균가 대비 저렴/높음 표시, 카드에는 범위가 있는 상품만 간단형.
 *     (2) 가격대 필터 칩(1만원 이하 / 1~3만원 / 3~5만원 / 5만원 이상) — 모든 탭에 적용, ?price= URL 지원.
 *     (3) 상품 공유 — 카드 🔗 버튼·바텀시트 공유/링크 복사(Web Share API → 클립보드 폴백), ?pid= 딥링크로 시트 자동 열림.
 *     (4) 찜 요약(현재가 합계·내림 개수) + 전체 비우기(확인) · 최근 검색어 저장 · 변동 탭 내림만/오름만 필터.
 *     (5) ↑ 맨 위로 플로팅 버튼 · 자동 갱신 예정 시각(다음 갱신) 안내.
 * v14: API 추가 호출 0회 — 골드박스 카드 순위 리본 문구 정리.
 *     골드박스 카드 좌상단 리본을 '⚡ 골드박스 1위' 대신 '⚡ 골드박스 1'처럼 숫자 순서만 표시한다
 *     (판매 1위처럼 보이지 않게). 베스트 탭의 '식품 1위' 등 순위 리본은 그대로 유지.
 * v16: API 추가 호출 0회 — 평소가 기준 · 변동 탭 정렬 확장 · 모바일 뒤로가기 UX.
 *     (1) '평균가' → '평소가' — 극단값(일시 특가·가격 뻥튀기)에 흔들리지 않게 관측 30개 이상은 중앙값,
 *         5~29개는 상·하위 20%를 뺀 절사평균, 3~4개는 중앙값, 2개는 두 값 평균으로 계산한다.
 *     (2) 변동 탭 전용 정렬 6개 — 내림률 큰 순(기본)·인기순·내린 금액 큰 순·평소가 대비 저렴한 순·낮은 가격순·높은 가격순.
 *         내림·오름·옵션 확인 섹션 모두 선택한 기준으로 정렬하고, 다른 탭은 기존 3개 정렬을 유지한다.
 *     (3) 모바일 뒤로가기 — 모달(가격 추이·앱 설치 안내)이 열려 있으면 뒤로가기로 모달만 닫고,
 *         기본 화면에서는 뒤로가기 1회에 '한 번 더 누르면 종료됩니다.' 토스트 2초, 2초 안에 다시 누르면 종료.
 * v17: API 추가 호출 0회 — 배치 렌더링(무한 스크롤 + 더보기 버튼).
 *     (1) 목록은 처음 48개만 그려 첫 화면을 빠르게 유지하고, 목록 하단 근처(센티널 IntersectionObserver
 *         rootMargin 500px)에 닿거나 '더보기 (N개 남음)' 버튼을 누르면 48개씩 기존 카드 뒤에 이어 붙인다(전체 재렌더 없음).
 *     (2) 검색·필터·정렬·탭·가격대·카테고리 전환 시 표시 개수를 48개로 초기화.
 *         결과 개수·찜·가격대 필터 카운트·변동 탭 카운트·검색은 항상 전체 데이터 기준으로 동작한다.
 *     (3) 48개 이하인 목록(골드박스·변동 등)은 센티널·버튼 없이 전부 표시하고, 모두 표시하면
 *         '모든 상품을 표시했습니다.' 안내만 남긴다. 새로 붙인 카드의 data-src 이미지도 지연 로드 관찰에 바로 더한다.
 * v18: API 추가 호출 0회 — 🏆 관측 최저 배지 기준 강화.
 *     가격 이력이 2일 이상 있어도 3일 내내 가격이 한 번도 변하지 않은 상품(flat)에 붙던 가짜 배지를 없애고,
 *     관측 이력 중 한 번이라도 현재가보다 높은 가격이 있었을 때(cur < 최댓값)만 '관측 최저'로 인정한다
 *     (allTimeLow · pricePosition.isLowest). 옵션 변동 의심 제외(isLikelyOptionShift)는 그대로 유지.
 *     가격 추이 바텀시트의 flat 상품 안내('관측 기간 내 가격 변동 없음', '현재가 최저점' 생략)는 기존 그대로.
 * v19: API 추가 호출 0회 — 7일 이상 미노출 상품 숨김(삭제 X · 가격 추이 유지).
 *     (1) last_seen이 데이터 기준 시각(updated_at, 없으면 현재 시각)보다 7일(7 × 24h) 이상 이전인 상품(isStaleProduct)은
 *         데이터에서 지우지 않고 기본 목록·랭킹(골드박스·베스트·변동·전체 검색어 없을 때)에서만 숨긴다.
 *         키워드 로테이션(24시간 주기)은 정상 범위라 7일 미만은 미노출로 보지 않는다.
 *     (2) 검색어 입력 시·찜 보기·공유 링크(?pid=)로 볼 때는 그대로 표시하되, 카드에는 '⏳ 최근 미노출' 칩,
 *         가격 추이 바텀시트에는 '⏳ 최근 미노출 · 쿠팡에서 재고 확인' 배지와
 *         '최근 7일 이상 순위·검색에서 보이지 않았어요. 품절 여부와 가격은 쿠팡에서 직접 확인해 주세요.' 안내 1줄을 붙이고
 *         가격 추이 그래프·이력은 그대로 유지한다.
 *     (3) 다시 수집에서 잡혀 last_seen이 최신으로 갱신되면 아무 수동 작업 없이 자동으로 기본 목록에 돌아온다.
 *         (쿠팡 파트너스 API에는 품절 필드가 없어 '품절 확정'처럼 표기하지 않는다.)
 * v20: API 추가 호출 0회 — '관측 최저' 표현 정직화 · 변동 금액 병기 · 골드박스 안내 1줄.
 *     (1) 가격 이력은 2026-12-25부터 모은 관측값만 기준이므로 '관측 최저'/'관측 최고'로 표기한다.
 *         카드 칩은 '🏆 관측 최저'(title에 기준일 상세), 모달 배지는 '🏆 관측 최저 (12/25~)',
 *         가격 위치 게이지는 '관측 최저 ~ 관측 최고' + '12/25~ 관측 기준'을 보여 준다(formatSinceShort).
 *     (2) 변동 카드·모달 배지에 변동률과 원화 변동폭을 함께 표기한다(예: '▼ 3.5% · 11,180원').
 *     (3) 골드박스 탭에 매일 상품이 교체돼 가격 변동 배지는 주로 변동 탭에서 보인다는 안내 1줄.
 * v21: API 추가 호출 0회 — 상품 상세 모달 가격 표시 바로 아래에 와우·쿠폰·카드 할인 안내 1줄.
 *     '와우 할인가·쿠폰·카드 할인은 쿠팡에서 별도 적용될 수 있어요.' — 표시 가격(쿠팡 파트너스 API 가격)에
 *     이런 할인이 자동 반영되지 않음을 알린다(PRICE_DISCOUNT_NOTE, #price-sheet-discount-note).
 *
 * 모드
 *   goldbox : ⚡ 골드박스 특가 (매일 오전 7:30 갱신)
 *   best    : 🏆 베스트 랭킹 (쿠팡 공식 bestcategories 순위, 카테고리 필터)
 *   drops   : 🏷️ 가격 변동 (직전 기록가보다 내려간 상품 + 올라간 상품, 기본 내림률 큰 순 + 스파크라인)
 *   all     : 🔎 전체 검색 (골드박스+베스트+키워드 통합 로컬 검색)
 */
(function () {
  'use strict';

  var DATA_URL = 'data/products.json';
  var SORTS = ['popular', 'price_asc', 'price_desc'];
  /* v16: 변동 탭 전용 정렬 6개 (drops 모드에서만 노출) */
  var DROPS_SORTS = ['drop_pct', 'popular', 'drop_won', 'usual_diff', 'price_asc', 'price_desc'];
  var SORT_OPTIONS = {
    default: [
      { value: 'popular', label: '랭킹순' },
      { value: 'price_asc', label: '낮은가격순' },
      { value: 'price_desc', label: '높은가격순' }
    ],
    drops: [
      { value: 'drop_pct', label: '내림률 큰 순' },
      { value: 'popular', label: '인기순' },
      { value: 'drop_won', label: '내린 금액 큰 순' },
      { value: 'usual_diff', label: '평소가 대비 저렴한 순' },
      { value: 'price_asc', label: '낮은 가격순' },
      { value: 'price_desc', label: '높은 가격순' }
    ]
  };
  var MODES = ['goldbox', 'best', 'drops', 'all'];
  var PAGE_SIZE = 48; // v17: 초기 렌더·추가 로드 배치 크기(모바일 2열 24행 · PC 5열 약 10행)
  /* v19: 7일 이상 미노출 판정 기준 — last_seen이 데이터 기준 시각보다 이만큼 이상 이전이면 기본 목록에서 숨긴다 */
  var STALE_DAYS = 7;
  var STALE_MS = STALE_DAYS * 24 * 60 * 60 * 1000;
  var STALE_CARD_TIP = '최근 7일 이상 순위·검색에 보이지 않았어요. 쿠팡에서 재고를 확인해 주세요.';
  var STALE_MODAL_TIP = '최근 7일 이상 순위·검색에서 보이지 않았어요. 품절 여부와 가격은 쿠팡에서 직접 확인해 주세요.';
  /* v21: 상품 상세 모달 가격 바로 아래 안내 1줄 — 쿠팡 API 가격에는 와우·쿠폰·카드 할인이 반영되지 않는다 */
  var PRICE_DISCOUNT_NOTE = '와우 할인가·쿠폰·카드 할인은 쿠팡에서 별도 적용될 수 있어요.';
  var SENTINEL_MARGIN = '500px 0px'; // v17: 목록 하단 센티널이 이 거리 안에 들어오면 다음 배치를 준비
  var SEARCH_LIMIT_HINT = 10;
  var GOLDBOX_SCORE_BASE = 30;
  var BEST_SCORE_BASE = 20;
  var MEDAL_CLASSES = ['gold', 'silver', 'bronze'];
  var WISHLIST_KEY = 'pickrank_wishlist_v1';
  var RECENT_KEY = 'pickrank_recent_v1';
  var RECENT_MAX = 10;
  /* v7: 검색창 아래 인기 검색어 칩 후보 — 데이터에서 결과가 1개 이상 있는 키워드만 실제로 표시한다 */
  var QUICK_KEYWORDS = ['물티슈', '핫팩', '삼다수', '가습기', '유아 장갑', '종합비타민', '에어프라이어', '청소기'];
  /* v13 */
  var QUERIES_KEY = 'pickrank_recent_queries_v1';
  var RECENT_QUERIES_MAX = 6;
  /* v13: 가격대 필터 구간 — 겹침·빈틈 없이 전체 가격을 나눈다 (1만원 이하 / 1~3만원 / 3~5만원 / 5만원 이상) */
  var PRICE_RANGES = [
    { id: 'all', label: '가격대 전체' },
    { id: 'under10k', label: '1만원 이하' },
    { id: '10k_30k', label: '1~3만원' },
    { id: '30k_50k', label: '3~5만원' },
    { id: 'over50k', label: '5만원 이상' }
  ];
  /* v13: 자동 갱신 시각 (한국시간) — 스케줄러(07:40·12:30·18:30·22:30)와 동일 */
  var UPDATE_SLOTS = [[7, 40], [12, 30], [18, 30], [22, 30]];
  /* v12: 베스트 전체 보기 순위 리본용 짧은 카테고리명 — 390px 카드 폭에서 이미지 가림 없이 한 줄 유지 */
  var BEST_CATEGORY_SHORT = {
    '식품': '식품',
    '뷰티': '뷰티',
    '가전디지털': '가전',
    '생활용품': '생활',
    '주방용품': '주방',
    '출산/유아동': '유아',
    '유아동패션': '유아동',
    '여성패션': '여성',
    '남성패션': '남성',
    '홈인테리어': '인테리어',
    '스포츠/레저': '스포츠',
    '헬스/건강식품': '건강',
    '반려동물용품': '반려'
  };

  /** v12: 베스트 카테고리 원문 라벨 → 짧은 라벨. 매핑에 없으면 '/'·'·' 앞부분 4자까지. */
  function shortBestCategoryLabel(label) {
    var s = String(label == null ? '' : label).trim();
    if (!s) return '';
    if (BEST_CATEGORY_SHORT[s]) return BEST_CATEGORY_SHORT[s];
    var compact = s.replace(/\s+/g, '');
    var keys = Object.keys(BEST_CATEGORY_SHORT);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].replace(/\s+/g, '') === compact) return BEST_CATEGORY_SHORT[keys[i]];
    }
    return s.replace(/[\/·].*$/, '').slice(0, 4);
  }

  /* ───────────────────────── 순수 로직 (테스트 용이) ───────────────────────── */

  function normalizeText(value) {
    var s = String(value == null ? '' : value);
    if (typeof s.normalize === 'function') {
      try { s = s.normalize('NFKC'); } catch (e) { /* ignore */ }
    }
    return s.toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function tokenize(query) {
    var n = normalizeText(query);
    if (!n) return [];
    return n.split(' ').filter(function (t) { return t.length > 0; });
  }

  function toNumber(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : (fallback || 0);
  }

  /* v19: 7일 이상 미노출 판정용 — 데이터 기준 시각(ms). loadData에서 doc.updated_at_iso/updated_at으로 채운다 */
  var dataRefTs = 0;

  /** v19: 타임스탬프 파싱 — 'YYYY-MM-DD HH:MM'은 한국시간(KST) 벽시계로 보고 UTC 밀리초로 바꾼다.
   *  오프셋·Z가 붙은 ISO 문자열, 숫자(ms), Date도 받는다. 비었거나 읽을 수 없으면 0. */
  function parseTimestamp(value) {
    if (value === null || value === undefined || value === '') return 0;
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (Object.prototype.toString.call(value) === '[object Date]') {
      var dt = value.getTime();
      return isFinite(dt) ? dt : 0;
    }
    var s = String(value).trim();
    if (!s) return 0;
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
    if (m) {
      return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - 9 * 3600 * 1000;
    }
    var parsed = Date.parse(s);
    return isFinite(parsed) ? parsed : 0;
  }

  /** v19: 상품의 last_seen 시각(ms) — prepareProduct에서 파싱해 둔 _lastSeenTs 우선 */
  function lastSeenTs(p) {
    if (!p) return 0;
    if (typeof p._lastSeenTs === 'number') return p._lastSeenTs;
    return parseTimestamp(p.last_seen);
  }

  /** v19: 7일 이상 미노출 판정 — last_seen이 데이터 기준 시각(refTs, 없으면 updated_at·없으면 현재 시각)보다
   *  7×24시간 이상 이전이면 true. 7일 미만은 키워드 로테이션 24시간 주기 등 정상 범위라 false.
   *  last_seen이 없거나 읽을 수 없으면 false(숨기지 않는다). */
  function isStaleProduct(p, refTs) {
    if (!p) return false;
    var seen = lastSeenTs(p);
    if (!seen) return false;
    var ref = parseTimestamp(refTs);
    if (!ref) ref = dataRefTs || Date.now();
    return (ref - seen) >= STALE_MS;
  }

  function formatPrice(value) {
    if (value === null || value === undefined || value === '') return '가격 정보 없음';
    var n = Math.round(Number(value));
    if (!isFinite(n) || n <= 0) return '가격 정보 없음';
    return String(n).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',') + '원';
  }

  /* v13: 가격대 필터·게이지·갱신 시각 헬퍼 */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function formatPct(value) {
    var v = Math.abs(Number(value) || 0);
    return String(Math.round(v * 10) / 10);
  }

  /** v16: 탭별 정렬 옵션·기본값 — 변동 탭만 6개(내림률 큰 순 기본), 나머지 탭은 3개(랭킹순 기본) */
  function sortOptionsFor(mode) {
    return mode === 'drops' ? SORT_OPTIONS.drops : SORT_OPTIONS.default;
  }

  function defaultSortFor(mode) {
    return mode === 'drops' ? 'drop_pct' : 'popular';
  }

  function isValidSortFor(mode, sort) {
    var list = mode === 'drops' ? DROPS_SORTS : SORTS;
    return list.indexOf(sort) !== -1;
  }

  /** 평소가 대비 문구 — 양수면 현재가가 평소가보다 저렴 */
  function usualDiffText(diffPct) {
    var v = Number(diffPct) || 0;
    if (Math.abs(v) < 0.05) return '평소가와 같아요';
    return '평소가 대비 ' + formatPct(v) + '% ' + (v > 0 ? '저렴' : '높음');
  }
  /* v16: 하위 호환 별칭(기존 이름으로 부르는 곳 대비) */
  var avgDiffText = usualDiffText;

  /** v16: 평소가 계산 방식 설명(툴팁·보조 안내용) */
  function usualMethodText(method) {
    if (method === 'median30') return '평소가: 관측 30회 이상 중앙값 기준';
    if (method === 'trimmed') return '평소가: 상·하위 극단값 제외 절사평균 기준';
    if (method === 'median') return '평소가: 관측 3~4회 중앙값 기준';
    if (method === 'pair') return '평소가: 관측 2회 평균 기준';
    return '';
  }

  function priceRangeOf(id) {
    for (var i = 0; i < PRICE_RANGES.length; i++) {
      if (PRICE_RANGES[i].id === id) return PRICE_RANGES[i];
    }
    return PRICE_RANGES[0];
  }

  function matchesPriceRange(p, id) {
    if (!id || id === 'all') return true;
    if (!p || p.price === null || p.price === undefined) return false;
    var v = Number(p.price);
    if (!isFinite(v) || v <= 0) return false;
    if (id === 'under10k') return v <= 10000;
    if (id === '10k_30k') return v > 10000 && v <= 30000;
    if (id === '30k_50k') return v > 30000 && v < 50000;
    if (id === 'over50k') return v >= 50000;
    return true;
  }

  /** v13: 자동 갱신 예정 시각 — 지금(한국시간) 기준 다음 슬롯 'HH:MM' */
  function nextUpdateSlotText(nowValue) {
    var base = (nowValue === undefined || nowValue === null) ? Date.now() : Number(nowValue);
    if (!isFinite(base)) base = Date.now();
    var k = new Date(base + 9 * 3600 * 1000);
    var mins = k.getUTCHours() * 60 + k.getUTCMinutes();
    for (var i = 0; i < UPDATE_SLOTS.length; i++) {
      var t = UPDATE_SLOTS[i][0] * 60 + UPDATE_SLOTS[i][1];
      if (t > mins) return pad2(UPDATE_SLOTS[i][0]) + ':' + pad2(UPDATE_SLOTS[i][1]);
    }
    return pad2(UPDATE_SLOTS[0][0]) + ':' + pad2(UPDATE_SLOTS[0][1]);
  }

  /** v16: 중앙값 — 오름차순 정렬된 배열 기준 */
  function medianOfSorted(sorted) {
    var n = sorted.length;
    if (!n) return 0;
    var mid = Math.floor(n / 2);
    return (n % 2) ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  /** v16: 평소가 계산 — 일시 특가·가격 뻥튀기 같은 극단값에 흔들리지 않는 기준 가격.
   *  - 관측 30개 이상: 중앙값 (median30)
   *  - 관측 5~29개: 상·하위 각 20%(최소 1개)를 뺀 절사평균 (trimmed)
   *  - 관측 3~4개: 중앙값 (median)
   *  - 관측 2개: 두 값의 평균 (pair)
   *  반환: { usual, count, method } (관측 2개 미만이면 null) */
  function computeUsualPrice(values) {
    if (!Array.isArray(values)) return null;
    var arr = [];
    values.forEach(function (v) {
      var n = Number(v);
      if (isFinite(n) && n > 0) arr.push(n);
    });
    if (arr.length < 2) return null;
    arr.sort(function (a, b) { return a - b; });
    var n = arr.length;
    var method, usual;
    if (n >= 30) {
      method = 'median30';
      usual = medianOfSorted(arr);
    } else if (n >= 5) {
      method = 'trimmed';
      var k = Math.max(1, Math.floor(n * 0.2));
      var rest = arr.slice(k, n - k);
      if (!rest.length) {
        usual = medianOfSorted(arr);
      } else {
        var s = 0;
        rest.forEach(function (v) { s += v; });
        usual = s / rest.length;
      }
    } else if (n >= 3) {
      method = 'median';
      usual = medianOfSorted(arr);
    } else {
      method = 'pair';
      usual = (arr[0] + arr[1]) / 2;
    }
    return { usual: usual, count: n, method: method };
  }

  /** v16: 가격 위치 게이지 계산 — 일별 관측 2점 이상 + 옵션 변동 의심 제외.
   *  관측값만 사용(지어낸 과거 없음). posPct 0=관측 최저, 100=관측 최고.
   *  usual 은 극단값에 흔들리지 않는 '평소가'(computeUsualPrice).
   *  usualDiffPct 양수=현재가가 평소가보다 저렴, 음수=평소가보다 높음.
   *  usualPosPct 는 게이지 위 평소가 눈금 위치(0=최저, 100=최고). */
  function pricePosition(p) {
    if (!p) return null;
    if (isLikelyOptionShift(p)) return null;
    var cur = (p.price !== null && p.price !== undefined) ? Number(p.price) : 0;
    if (!isFinite(cur) || cur <= 0) return null;
    var hist = normalizePriceHistory(p.price_history);
    var series = hist.map(function (h) { return h.p; });
    if (series.length === 0) series = [cur];
    else if (series[series.length - 1] !== cur) series.push(cur);
    var prevObs = (p.prev_price !== null && p.prev_price !== undefined && p.prev_price !== '')
      ? toNumber(p.prev_price, 0) : 0;
    if (series.length < 2 && prevObs > 0 && prevObs !== cur) series = [prevObs].concat(series);
    if (series.length < 2) return null;
    var min = series[0], max = series[0];
    series.forEach(function (v) {
      if (v < min) min = v;
      if (v > max) max = v;
    });
    var flat = max === min;
    var posPct = flat ? 50 : ((cur - min) / (max - min)) * 100;
    posPct = Math.max(0, Math.min(100, posPct));
    var usualInfo = computeUsualPrice(series);
    var usualRaw = usualInfo ? usualInfo.usual : cur;
    var usual = Math.round(usualRaw);
    var usualPct = usualRaw > 0 ? ((usualRaw - cur) / usualRaw) * 100 : 0;
    var usualPosPct = flat ? 50 : ((usualRaw - min) / (max - min)) * 100;
    usualPosPct = Math.max(0, Math.min(100, usualPosPct));
    return {
      count: series.length,
      current: cur,
      min: min,
      max: max,
      usual: usual,
      avg: usual, // v16: 하위 호환(평균가 → 평소가)
      flat: flat,
      posPct: Math.round(posPct * 10) / 10,
      usualPosPct: Math.round(usualPosPct * 10) / 10,
      usualDiffPct: Math.round(usualPct * 10) / 10,
      usualMethod: usualInfo ? usualInfo.method : 'pair',
      avgPosPct: Math.round(usualPosPct * 10) / 10,
      avgDiffPct: Math.round(usualPct * 10) / 10,
      /* v18: 관측 이력 중 한 번이라도 현재가보다 높은 가격이 있었을 때만 관측 최저(flat 상품 제외) */
      isLowest: cur <= min && cur < max
    };
  }

  function isBestProduct(p) {
    return !!(p && p._best && Object.keys(p._best).length > 0);
  }

  function minBestRankInfo(p) {
    if (!isBestProduct(p)) return null;
    var best = null;
    Object.keys(p._best).forEach(function (cid) {
      var b = p._best[cid];
      if (!best || b.rank < best.rank) best = { rank: b.rank, label: b.label || cid, id: cid };
    });
    return best;
  }

  function bestScoreOf(bestMap) {
    var score = 0;
    Object.keys(bestMap || {}).forEach(function (cid) {
      var b = bestMap[cid] || {};
      var r = toNumber(b.rank, 0);
      if (r > 0) score += Math.max(1, BEST_SCORE_BASE + 1 - r);
    });
    return score;
  }

  function inKeywordCategory(p, cid) {
    if (!p || !p._search) return false;
    if (p._search.category === cid) return true;
    for (var i = 0; i < p._hits.length; i++) {
      if (p._hits[i].category === cid) return true;
    }
    return false;
  }

  /** 검색용 내부 필드(_goldbox, _best, _search, _hits, _pop, _hay)를 붙인 상품 사본을 만든다. */
  function prepareProduct(p) {
    p = p || {};
    var goldbox = null;
    if (p.goldbox && typeof p.goldbox === 'object' && toNumber(p.goldbox.rank, 0) > 0) {
      goldbox = { rank: toNumber(p.goldbox.rank, 0), seen_at: p.goldbox.seen_at || '' };
    }
    var best = {};
    if (p.best && typeof p.best === 'object') {
      Object.keys(p.best).forEach(function (cid) {
        var b = p.best[cid] || {};
        var r = toNumber(b.rank, 0);
        if (r > 0) best[cid] = { rank: r, label: b.label || cid, seen_at: b.seen_at || '' };
      });
    }
    var search = (p.search && typeof p.search === 'object') ? p.search : null;
    var hits = [];
    if (search && search.hits && typeof search.hits === 'object') {
      Object.keys(search.hits).forEach(function (kw) {
        var h = search.hits[kw] || {};
        hits.push({
          keyword: kw,
          rank: toNumber(h.rank, SEARCH_LIMIT_HINT) || SEARCH_LIMIT_HINT,
          category: h.category || search.category || '',
          category_label: h.category_label || search.category_label || ''
        });
      });
    }
    hits.sort(function (a, b) { return a.rank - b.rank; });

    var computedPop = 0;
    if (goldbox) computedPop += Math.max(1, GOLDBOX_SCORE_BASE + 1 - goldbox.rank);
    computedPop += bestScoreOf(best);
    hits.forEach(function (h) {
      computedPop += Math.max(1, SEARCH_LIMIT_HINT + 1 - h.rank);
    });
    var storedPop = toNumber(p.popularity, 0);
    var popularity = storedPop > 0 ? storedPop : computedPop;

    var hayParts = [p.name, p.coupang_category, p.category_label];
    if (goldbox) hayParts.push('골드박스 특가');
    Object.keys(best).forEach(function (cid) { hayParts.push(best[cid].label + ' 베스트 랭킹'); });
    if (search) hayParts.push(search.category_label || '');
    hits.forEach(function (h) { hayParts.push(h.keyword, h.category_label); });
    if (p.is_rocket) hayParts.push('로켓배송 로켓');
    if (p.is_free_shipping) hayParts.push('무료배송 무료');
    var hay = normalizeText(hayParts.join(' '));

    var out = {};
    Object.keys(p).forEach(function (k) { out[k] = p[k]; });
    out.price = (p.price !== null && p.price !== undefined) ? toNumber(p.price, 0) : null;
    out._goldbox = goldbox;
    out._best = best;
    out._bestScore = bestScoreOf(best);
    out._search = search;
    out._hits = hits;
    out._bestHit = hits.length ? hits[0] : null;
    out._pop = popularity;
    out._hay = hay;
    out._sources = Array.isArray(p.sources) ? p.sources.slice() : [];
    out._price = priceStats(p);
    out._gauge = pricePosition(out); // v13: 가격 위치 게이지 (2점 이상 관측 + 옵션 변동 제외)
    out._lastSeenTs = parseTimestamp(p.last_seen); // v19: 최근 미노출 판정용 마지막 노출 시각
    out._stale = isStaleProduct(out); // v19: 7일 이상 미노출 — 기본 목록에서 숨김(검색·찜·공유 링크에서는 배지와 함께 표시)
    return out;
  }

  function matchesMode(p, mode, category) {
    if (mode === 'goldbox') {
      return !!p._goldbox;
    }
    if (mode === 'best') {
      if (!isBestProduct(p)) return false;
      if (category && category !== 'all') return !!p._best[category];
      return true;
    }
    if (mode === 'drops') {
      return !!(p._price && p._price.direction === 'down') && !isLikelyOptionShift(p);
    }
    // all: 통합
    if (!category || category === 'all') return true;
    if (category === 'goldbox') return !!p._goldbox;
    if (category === 'best') return isBestProduct(p);
    if (p._best[category]) return true;
    return inKeywordCategory(p, category);
  }

  function filterProducts(products, options) {
    var opts = options || {};
    var tokens = tokenize(opts.query);
    var mode = MODES.indexOf(opts.mode) !== -1 ? opts.mode : 'all';
    var category = (mode === 'goldbox') ? 'all' : (opts.category || 'all');
    var pcat = opts.pcat || 'all';
    var rocketOnly = !!opts.rocketOnly;
    var price = opts.price || 'all'; // v13: 가격대 필터
    /* v19: 7일 이상 미노출 상품은 기본 목록에서 숨긴다. 검색어가 있거나 includeStale(찜 보기)이면 배지와 함께 그대로 표시 */
    var showStale = !!opts.includeStale || tokens.length > 0;

    return products.filter(function (p) {
      if (!showStale && isStaleProduct(p)) return false; // v19: 최근 미노출 상품 숨김(삭제하지 않음)
      if (!matchesMode(p, mode, category)) return false;
      if (pcat && pcat !== 'all' && String(p.category || '') !== pcat) return false; // v11: 정규화 카테고리 필터
      if (!matchesPriceRange(p, price)) return false; // v13: 가격대 필터
      if (rocketOnly && !p.is_rocket) return false;
      if (tokens.length) {
        for (var i = 0; i < tokens.length; i++) {
          if (p._hay.indexOf(tokens[i]) === -1) return false;
        }
      }
      return true;
    });
  }

  /** v16: 변동 탭 정렬 — 내림·오름·옵션 확인 섹션 모두 선택한 기준으로 줄 세운다.
   *  sort: drop_pct(기본) | popular | drop_won | usual_diff | price_asc | price_desc
   *  - drop_pct  : 직전 기록 대비 변동률이 큰 순(내림 섹션은 내림률, 오름 섹션은 오름률), 동률 시 원화 변동액 큰 순
   *  - drop_won  : 실제 빠진/오른 원화 금액이 큰 순(내림 섹션은 내린 금액, 오름 섹션은 오른 금액)
   *  - usual_diff: 평소가 대비 저렴한 순(usualDiffPct 큰 순, 게이지 없는 상품은 뒤로)
   *  - popular   : 픽랭크 통합 인기 점수(_pop) 순 */
  function sortDropsItems(products, sort) {
    var list = (products || []).slice();
    var byName = function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
    };
    var priceOf = function (p) {
      return (p.price === null || p.price === undefined) ? Number.MAX_SAFE_INTEGER : Number(p.price);
    };
    var tie = function (a, b) {
      return ((b.is_rocket ? 1 : 0) - (a.is_rocket ? 1 : 0))
        || (priceOf(a) - priceOf(b))
        || byName(a, b);
    };
    var popTie = function (a, b) {
      return ((b._pop || 0) - (a._pop || 0)) || tie(a, b);
    };
    var pctOf = function (p) { return Math.abs((p._price && p._price.price_change_pct) || 0); };
    var wonOf = function (p) { return Math.abs((p._price && p._price.price_change) || 0); };
    var usualDiff = function (p) {
      var g = p._gauge;
      return (g && typeof g.usualDiffPct === 'number') ? g.usualDiffPct : null;
    };

    if (sort === 'price_asc') {
      list.sort(function (a, b) { return (priceOf(a) - priceOf(b)) || popTie(a, b); });
      return list;
    }
    if (sort === 'price_desc') {
      list.sort(function (a, b) {
        var pa = (a.price === null || a.price === undefined) ? -1 : Number(a.price);
        var pb = (b.price === null || b.price === undefined) ? -1 : Number(b.price);
        return (pb - pa) || popTie(a, b);
      });
      return list;
    }
    if (sort === 'usual_diff') {
      list.sort(function (a, b) {
        var da = usualDiff(a), db = usualDiff(b);
        if (da === null && db === null) return popTie(a, b);
        if (da === null) return 1; // 게이지 없는 상품은 뒤로
        if (db === null) return -1;
        return (db - da) || popTie(a, b);
      });
      return list;
    }
    if (sort === 'popular') {
      list.sort(popTie);
      return list;
    }
    if (sort === 'drop_won') {
      list.sort(function (a, b) {
        return (wonOf(b) - wonOf(a)) || (pctOf(b) - pctOf(a)) || popTie(a, b);
      });
      return list;
    }
    // drop_pct(기본): 변동률 큰 순
    list.sort(function (a, b) {
      return (pctOf(b) - pctOf(a)) || (wonOf(b) - wonOf(a)) || popTie(a, b);
    });
    return list;
  }

  function sortProducts(products, sort, ctx) {
    var c = ctx || {};
    var mode = MODES.indexOf(c.mode) !== -1 ? c.mode : 'all';
    var category = c.category || 'all';
    if (mode === 'drops') return sortDropsItems(products, sort);
    var list = products.slice();
    var byName = function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
    };
    var priceOf = function (p) {
      return (p.price === null || p.price === undefined) ? Number.MAX_SAFE_INTEGER : Number(p.price);
    };
    var tie = function (a, b) {
      return ((b.is_rocket ? 1 : 0) - (a.is_rocket ? 1 : 0))
        || (priceOf(a) - priceOf(b))
        || byName(a, b);
    };

    if (sort === 'price_asc') {
      list.sort(function (a, b) {
        return (priceOf(a) - priceOf(b)) || (b._pop - a._pop) || byName(a, b);
      });
      return list;
    }
    if (sort === 'price_desc') {
      list.sort(function (a, b) {
        var pa = (a.price === null || a.price === undefined) ? -1 : Number(a.price);
        var pb = (b.price === null || b.price === undefined) ? -1 : Number(b.price);
        return (pb - pa) || (b._pop - a._pop) || byName(a, b);
      });
      return list;
    }

    // popular = 랭킹순 (모드별 공식 순위). drops 모드는 위 sortDropsItems에서 처리.
    if (mode === 'goldbox') {
      var gbRank = function (p) { return p._goldbox ? p._goldbox.rank : Number.MAX_SAFE_INTEGER; };
      list.sort(function (a, b) { return (gbRank(a) - gbRank(b)) || tie(a, b); });
    } else if (mode === 'best' && category !== 'all') {
      var bRank = function (p) {
        return p._best[category] ? p._best[category].rank : Number.MAX_SAFE_INTEGER;
      };
      list.sort(function (a, b) { return (bRank(a) - bRank(b)) || (b._pop - a._pop) || tie(a, b); });
    } else if (mode === 'best') {
      var minR = function (p) { var m = minBestRankInfo(p); return m ? m.rank : Number.MAX_SAFE_INTEGER; };
      list.sort(function (a, b) {
        return (b._bestScore - a._bestScore) || (minR(a) - minR(b)) || tie(a, b);
      });
    } else {
      list.sort(function (a, b) { return (b._pop - a._pop) || tie(a, b); });
    }
    return list;
  }

  /** 통합 인기 점수 순으로 줄 세워 id → 순위(1부터) 맵을 만든다. */
  function buildPopularityRanks(products) {
    var ordered = sortProducts(products, 'popular', { mode: 'all', category: 'all' });
    var ranks = {};
    for (var i = 0; i < ordered.length; i++) {
      ranks[ordered[i].id] = i + 1;
    }
    return ranks;
  }

  /** price_history 를 날짜 오름차순 {d, p} 목록으로 정규화한다(같은 날짜는 나중 값 우선). */
  function normalizePriceHistory(raw) {
    var map = {};
    if (!Array.isArray(raw)) return [];
    raw.forEach(function (h) {
      if (!h || typeof h !== 'object') return;
      var d = String(h.d || '').slice(0, 10);
      var p = toNumber(h.p, 0);
      if (!d || p <= 0) return;
      map[d] = p;
    });
    return Object.keys(map).sort().map(function (d) { return { d: d, p: map[d] }; });
  }

  /**
   * 가격 통계 헬퍼.
   *   price_change / price_change_pct : 직전 기록가 대비 변동 (이력 2개 이상이면 직전 날짜,
   *                                     아니면 실제 관측된 prev_price 와 비교)
   *   min_price / max_price / avg_price : 관측 이력 + (이력 1개뿐이면) 실제 prev_price 기준
   *   series : 스파크라인용 점 목록 (직전 관측 prev_price 가 있으면 첫 점으로 포함)
   */
  function priceStats(p) {
    if (!p) return null;
    var cur = (p.price !== null && p.price !== undefined) ? Number(p.price) : 0;
    if (!isFinite(cur) || cur <= 0) return null;
    var hist = normalizePriceHistory(p.price_history);
    if (hist.length === 0) hist = [{ d: '', p: cur }];
    else if (hist[hist.length - 1].p !== cur) hist = hist.concat([{ d: '', p: cur }]);
    var prevObs = (p.prev_price !== null && p.prev_price !== undefined && p.prev_price !== '')
      ? toNumber(p.prev_price, 0) : 0;

    var ref = 0, refSource = '';
    if (hist.length >= 2) {
      ref = hist[hist.length - 2].p;
      refSource = 'history';
    } else if (prevObs > 0 && prevObs !== cur) {
      ref = prevObs;
      refSource = 'prev_price';
    }
    var change = ref ? cur - ref : 0;
    var pct = ref ? (change / ref) * 100 : 0;

    var values = hist.map(function (h) { return h.p; });
    if (prevObs > 0 && hist.length < 2) values.push(prevObs);
    var sum = 0, min = values[0], max = values[0];
    values.forEach(function (v) { sum += v; if (v < min) min = v; if (v > max) max = v; });

    var series = hist.slice();
    if (series.length < 2 && prevObs > 0 && prevObs !== cur) {
      series = [{ d: hist[0].d, p: prevObs, prev: true }].concat(series);
    }

    return {
      price: cur,
      price_change: change,
      price_change_pct: Math.round(pct * 10) / 10,
      min_price: min,
      max_price: max,
      avg_price: Math.round(sum / values.length),
      direction: change < 0 ? 'down' : (change > 0 ? 'up' : null),
      ref_price: ref,
      ref_source: refSource,
      history_count: normalizePriceHistory(p.price_history).length,
      series: series
    };
  }

  function priceChangeInfo(p) {
    var st = (p && p._price) ? p._price : priceStats(p);
    if (!st || !st.direction) return null;
    var down = st.direction === 'down';
    var pctText = Math.abs(st.price_change_pct).toFixed(1);
    var diffWon = Math.abs(st.price_change);
    return {
      direction: st.direction,
      diff: diffWon,
      pct: Math.abs(st.price_change_pct),
      prev: st.ref_price,
      current: st.price,
      ref_source: st.ref_source,
      text: (down ? '▼ ' : '▲ ') + formatPrice(diffWon)
        + ' (' + (down ? '-' : '+') + pctText + '%)',
      /* v20: 배지용 — 변동률과 원화 변동폭을 함께 표기 (예: '▼ 3.5% · 11,180원') */
      badge: (down ? '▼ ' : '▲ ') + pctText + '% · ' + formatPrice(diffWon)
    };
  }

  /** v20: 변동 배지·모달 배지 툴팁 — 직전 기록가 → 현재, 원화 변동폭·변동률 */
  function changeDetailTitle(change) {
    if (!change) return '';
    var down = change.direction === 'down';
    return '직전 기록가 ' + formatPrice(change.prev) + ' → 현재 ' + formatPrice(change.current)
      + ' (' + (down ? '▼ ' : '▲ ') + formatPrice(change.diff) + ' ' + (down ? '내림' : '오름')
      + ' · ' + (down ? '-' : '+') + Math.abs(change.pct).toFixed(1) + '%)';
  }

  /** 미니 추세선(SVG 스파크라인). 점이 2개 미만이면 빈 문자열. 좌표는 숫자만 들어간다. */
  function sparklineSvg(series, direction) {
    if (!Array.isArray(series) || series.length < 2) return '';
    var w = 96, h = 28, pad = 4;
    var pts = series.map(function (s) { return Number(s.p); });
    if (!pts.every(function (v) { return isFinite(v) && v > 0; })) return '';
    var min = Math.min.apply(null, pts), max = Math.max.apply(null, pts);
    var span = (max - min) || 1;
    var step = (w - pad * 2) / (pts.length - 1);
    var coords = pts.map(function (v, i) {
      var x = pad + i * step;
      var y = h - pad - ((v - min) / span) * (h - pad * 2);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });
    var color = direction === 'down' ? '#0c7a4d' : (direction === 'up' ? '#c9371f' : '#667085');
    var poly = coords.map(function (c) { return c[0] + ',' + c[1]; }).join(' ');
    var first = coords[0], last = coords[coords.length - 1];
    var baseY = h - pad;
    var area = first[0] + ',' + baseY + ' ' + poly + ' ' + last[0] + ',' + baseY;
    return '<svg class="sparkline" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="가격 추세 미니 그래프">'
      + '<polygon points="' + area + '" fill="' + color + '" opacity="0.12"></polygon>'
      + '<polyline points="' + poly + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>'
      + '<circle cx="' + first[0] + '" cy="' + first[1] + '" r="2" fill="' + color + '" opacity="0.45"></circle>'
      + '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.8" fill="' + color + '"></circle>'
      + '</svg>';
  }

  /** v10: 수량·묶음(옵션) 변동 의심 판정 —
   *   표시용 직전 기록가 대비 변동률(price_change_pct) 또는 실제 직전 관측가(prev_price) 대비 변동률이
   *   ±40% 이상이거나, 데이터에 image_changed: true 표시가 있으면 옵션·수량 변동 가능성이 큰 상품으로 본다. */
  var OPTION_SHIFT_PCT = 40;
  function optionShiftPct(p) {
    if (!p) return 0;
    var st = (p._price !== undefined) ? p._price : priceStats(p);
    var disp = (st && st.direction) ? Math.abs(st.price_change_pct) : 0;
    var prevObs = (p.prev_price !== null && p.prev_price !== undefined && p.prev_price !== '') ? toNumber(p.prev_price, 0) : 0;
    var cur = (p.price !== null && p.price !== undefined) ? toNumber(p.price, 0) : 0;
    var prevPct = (prevObs > 0 && cur > 0) ? Math.abs((cur - prevObs) / prevObs * 100) : 0;
    return Math.max(disp, prevPct);
  }
  function isLikelyOptionShift(p) {
    if (!p) return false;
    if (p.image_changed === true) return true;
    return optionShiftPct(p) >= OPTION_SHIFT_PCT;
  }

  /** v7/v18: price_history 가 2점 이상이고 현재 가격이 관측 이력의 최솟값 이하이면서,
   *  v18: 관측 이력 중 한 번이라도 현재가보다 높은 가격이 있었을 때(flat 상품 제외)만 '관측 최저' (1점뿐이면 false) */
  function allTimeLow(p) {
    if (!p) return false;
    if (isLikelyOptionShift(p)) return false; // v10: 옵션 변동 의심 상품은 가짜 최저가 방지를 위해 미표시
    var cur = (p.price !== null && p.price !== undefined) ? Number(p.price) : 0;
    if (!isFinite(cur) || cur <= 0) return false;
    var hist = normalizePriceHistory(p.price_history);
    if (hist.length < 2) return false;
    var min = hist[0].p, max = hist[0].p;
    for (var i = 1; i < hist.length; i++) {
      if (hist[i].p < min) min = hist[i].p;
      if (hist[i].p > max) max = hist[i].p;
    }
    return cur <= min && cur < max; // v18: 가격이 한 번도 변하지 않은 상품(flat)에는 배지를 붙이지 않는다
  }

  /** v7: 찜한 상품 가격 내림 판정 — 직전 관측가(prev_price)가 현재가보다 높거나 이력 기준 내림이면 true */
  function isPriceDrop(p) {
    if (!p) return false;
    if (isLikelyOptionShift(p)) return false; // v10: 옵션 변동 의심 상품은 찜 내림 알림에서 제외
    if (p.prev_price !== null && p.prev_price !== undefined && p.prev_price !== '' && Number(p.prev_price) > Number(p.price)) return true;
    var st = (p._price !== undefined) ? p._price : priceStats(p);
    return !!(st && st.direction === 'down');
  }

  /** v11: 상품ID 끝 4자리 — 같은 이름 상품을 서로 구분하는 짧은 표시 */
  function idTail(id) {
    return String(id == null ? '' : id).slice(-4);
  }

  /** v11: 카테고리 이모지(데이터의 category_emoji, 없으면 기본 쇼핑백) */
  function productEmoji(p) {
    return (p && p.category_emoji) ? String(p.category_emoji) : '🛍️';
  }

  /** v11: 같은 이름 상품을 구분할 때 쓰는 이름 키 */
  function nameKey(name) {
    return normalizeText(name);
  }

  /** v11: 쿠팡 상품 이미지 CDN(*.coupangcdn.com/image/...)을 300×300 썸네일로 바꿔 용량을 10~40배 줄인다.
   *  - ads-partners.coupang.com/imageN/... 같은 리다이렉트 주소는 경로 변환이 안 되므로 원본 그대로 둔다.
   *  - 썸네일이 실패하면 img error 핸들러가 원본 URL로 한 번 폴백하고, 그래도 실패하면 자리표시를 보인다. */
  function thumbUrl(url) {
    var s = String(url == null ? '' : url).trim();
    if (!s) return '';
    var m = /^https?:\/\/([a-z0-9-]+)\.coupangcdn\.com(\/image\/[^?#]*)(\?[^#]*)?$/i.exec(s);
    if (!m) return s;
    return 'https://thumbnail.coupangcdn.com/thumbnails/remote/300x300ex' + m[2] + (m[3] || '');
  }

  /** v11: price_history_intraday([{ts: 'YYYY-MM-DD HH:MM', price}]) 정규화 — 시각 오름차순, 같은 시각은 마지막 값 */
  function normalizeIntradayHistory(raw) {
    var map = {};
    if (!Array.isArray(raw)) return [];
    raw.forEach(function (h) {
      if (!h || typeof h !== 'object') return;
      var ts = String(h.ts || h.time || '').trim().replace('T', ' ');
      var p = toNumber((h.price !== undefined && h.price !== null) ? h.price : h.p, 0);
      if (ts.length < 16 || p <= 0) return;
      map[ts.slice(0, 16)] = p;
    });
    return Object.keys(map).sort().map(function (ts) { return { ts: ts, price: map[ts] }; });
  }

  /** v11: 바텀시트 '최근 시간대별' 그래프용 시리즈. 현재가가 마지막 관측과 다르면 '지금' 점을 덧붙인다. */
  function intradayPriceSeries(p) {
    if (!p) return [];
    var hist = normalizeIntradayHistory(p.price_history_intraday);
    var series = hist.map(function (h) { return { ts: h.ts, d: '', p: h.price, prev: false }; });
    var cur = (p.price !== null && p.price !== undefined) ? Number(p.price) : 0;
    if (isFinite(cur) && cur > 0 && series.length && series[series.length - 1].p !== cur) {
      series.push({ ts: '', d: '', p: cur, prev: false });
    }
    return series;
  }

  var PickRank = {
    normalizeText: normalizeText,
    tokenize: tokenize,
    prepareProduct: prepareProduct,
    filterProducts: filterProducts,
    sortProducts: sortProducts,
    buildPopularityRanks: buildPopularityRanks,
    normalizePriceHistory: normalizePriceHistory,
    sortDropsItems: sortDropsItems,
    SORTS: SORTS,
    DROPS_SORTS: DROPS_SORTS,
    sortOptionsFor: sortOptionsFor,
    defaultSortFor: defaultSortFor,
    isValidSortFor: isValidSortFor,
    computeUsualPrice: computeUsualPrice,
    normalizeIntradayHistory: normalizeIntradayHistory,
    intradayPriceSeries: intradayPriceSeries,
    thumbUrl: thumbUrl,
    idTail: idTail,
    productEmoji: productEmoji,
    priceStats: priceStats,
    priceChangeInfo: priceChangeInfo,
    changeDetailTitle: changeDetailTitle,
    formatSinceShort: formatSinceShort,
    sparklineSvg: sparklineSvg,
    allTimeLow: allTimeLow,
    isStaleProduct: isStaleProduct,
    parseTimestamp: parseTimestamp,
    STALE_MS: STALE_MS,
    STALE_DAYS: STALE_DAYS,
    PRICE_DISCOUNT_NOTE: PRICE_DISCOUNT_NOTE,
    isPriceDrop: isPriceDrop,
    isLikelyOptionShift: isLikelyOptionShift,
    OPTION_SHIFT_PCT: OPTION_SHIFT_PCT,
    formatPrice: formatPrice,
    isBestProduct: isBestProduct,
    pricePosition: pricePosition,
    matchesPriceRange: matchesPriceRange,
    priceRangeOf: priceRangeOf,
    PRICE_RANGES: PRICE_RANGES,
    nextUpdateSlotText: nextUpdateSlotText,
    usualDiffText: usualDiffText,
    avgDiffText: avgDiffText,
    formatPct: formatPct
  };

  if (typeof window !== 'undefined') window.PickRank = PickRank;
  if (typeof document === 'undefined') return; // 브라우저 밖(로직 테스트)에서는 DOM 초기화 생략

  /* ───────────────────────── 상태 ───────────────────────── */

  var state = {
    mode: 'goldbox',
    products: [],
    categories: [],
    bestCategories: [],
    goldboxMeta: {},
    doc: null,
    updatedAt: '',
    priceHistorySince: '',
    popRanks: {},
    categoryLabels: {},
    coupangCategories: [],
    query: '',
    category: 'all',
    pcat: 'all',      // v11: 정규화 카테고리(coupang_category 기반) 필터
    price: 'all',     // v13: 가격대 필터 (all | under10k | 10k_30k | 30k_50k | over50k)
    dropsDir: 'all',  // v13: 변동 탭 방향 필터 (all | down | up)
    sort: 'popular',
    rocketOnly: false,
    wishlist: [],      // v7: 찜한 상품 id 목록 (pickrank_wishlist_v1)
    wishOnly: false,   // v7: ❤️ 찜 필터 칩 토글
    recent: [],        // v7: 최근 본 상품 id 목록 (pickrank_recent_v1, 최신순 최대 10)
    recentQueries: [], // v13: 최근 검색어 (pickrank_recent_queries_v1, 최신순 최대 6)
    pid: '',           // v13: ?pid= 딥링크로 열 상품 id
    byId: {},
    loaded: false
  };

  var els = {};

  function $(id) { return document.getElementById(id); }

  /* ───────────────────────── 데이터 로딩 ───────────────────────── */

  function fetchJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function loadData() {
    // 방문자용 쇼핑 페이지는 products.json 하나만 읽는다(quota.json 요청 없음).
    return fetchJson(DATA_URL).then(function (doc) {
      doc = doc || {};
      var rawProducts = Array.isArray(doc.products) ? doc.products : [];

      state.doc = doc;
      // v19: 미노출 판정 기준 시각 — 데이터 기준 updated_at(정밀 ISO 우선, 없으면 현재 시각)
      dataRefTs = parseTimestamp(doc.updated_at_iso) || parseTimestamp(doc.updated_at) || Date.now();
      state.products = rawProducts.map(prepareProduct);
      state.categories = Array.isArray(doc.categories) ? doc.categories : [];
      state.bestCategories = Array.isArray(doc.best_categories) ? doc.best_categories : [];
      // v11: 같은 이름 상품 수(_dupCount) 계산 — 동명 상품을 ID 끝 4자리·가격으로 구분한다
      var nameCounts = {};
      state.products.forEach(function (p) {
        var k = nameKey(p.name);
        if (k) nameCounts[k] = (nameCounts[k] || 0) + 1;
      });
      state.products.forEach(function (p) {
        var k = nameKey(p.name);
        p._dupCount = k ? (nameCounts[k] || 1) : 1;
      });
      // v11: 정규화 카테고리 목록(coupang_categories). 구버전 캐시 폴백: 상품 필드에서 직접 집계
      state.coupangCategories = Array.isArray(doc.coupang_categories) ? doc.coupang_categories : [];
      if (!state.coupangCategories.length) {
        var catMap = {};
        state.products.forEach(function (p) {
          if (!p.category) return;
          if (!catMap[p.category]) {
            catMap[p.category] = { id: p.category, label: p.category_label || p.category, emoji: p.category_emoji || '', count: 0 };
          }
          catMap[p.category].count += 1;
        });
        state.coupangCategories = Object.keys(catMap).map(function (k) { return catMap[k]; });
      }
      state.goldboxMeta = (doc.goldbox && typeof doc.goldbox === 'object') ? doc.goldbox : {};
      state.updatedAt = doc.updated_at || '';
      state.priceHistorySince = doc.price_history_since || '';
      state.popRanks = buildPopularityRanks(state.products);
      state.byId = {};
      state.products.forEach(function (p) { state.byId[String(p.id)] = p; });
      state.loaded = true;
    });
  }

  /* ───────────────────────── v7: localStorage (찜 · 최근 본 상품) ───────────────────────── */

  function loadIdList(key, max) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      var out = [];
      for (var i = 0; i < arr.length; i++) {
        var id = String(arr[i] == null ? '' : arr[i]);
        if (!id || out.indexOf(id) !== -1) continue;
        out.push(id);
        if (max && out.length >= max) break;
      }
      return out;
    } catch (e) { return []; }
  }

  function saveIdList(key, list) {
    try { window.localStorage.setItem(key, JSON.stringify(list)); } catch (e) { /* 사생활 보호 모드·용량 초과 무시 */ }
  }

  function loadWishlist() { return loadIdList(WISHLIST_KEY, 0); }
  function loadRecent() { return loadIdList(RECENT_KEY, RECENT_MAX); }
  function loadRecentQueries() { return loadIdList(QUERIES_KEY, RECENT_QUERIES_MAX); } // v13
  function saveWishlist() { saveIdList(WISHLIST_KEY, state.wishlist); }
  function saveRecent() { saveIdList(RECENT_KEY, state.recent); }
  function saveRecentQueries() { saveIdList(QUERIES_KEY, state.recentQueries); } // v13

  function isWished(id) { return state.wishlist.indexOf(String(id)) !== -1; }
  function productById(id) { return state.byId[String(id)] || null; }

  function wishProducts() {
    var out = [];
    state.wishlist.forEach(function (id) { var p = productById(id); if (p) out.push(p); });
    return out;
  }

  function droppedWishCount() {
    return wishProducts().filter(isPriceDrop).length;
  }

  function refreshWishUi() {
    var count = wishProducts().length;
    if (els.wishChip) {
      els.wishChip.hidden = count === 0;
      els.wishChip.setAttribute('aria-pressed', state.wishOnly ? 'true' : 'false');
      if (els.wishCount) els.wishCount.textContent = String(count);
      els.wishChip.setAttribute('aria-label', (state.wishOnly ? '찜한 상품만 보기 해제' : '찜한 상품만 보기') + ' — 찜 ' + count + '개');
    }
    var drops = droppedWishCount();
    if (els.wishAlertWrap) {
      els.wishAlertWrap.hidden = drops === 0;
      if (drops > 0 && els.wishAlert) {
        els.wishAlert.textContent = '❤️ 찜한 상품 ' + drops + '개 가격 내림!';
        els.wishAlert.setAttribute('aria-label', '찜한 상품 ' + drops + '개 가격 내림 — 변동 탭에서 찜한 상품만 보기');
        els.wishAlert.title = '변동 탭에서 찜한 상품만 보기';
      }
    }
    renderWishSummary();
  }

  /** v13: 찜 보기 중에만 보이는 요약 줄 — 찜 개수·현재가 합계·내림 상품 수 + 전체 비우기 */
  function renderWishSummary() {
    if (!els.wishSummary) return;
    var items = wishProducts();
    var show = state.wishOnly && items.length > 0;
    els.wishSummary.hidden = !show;
    if (!show) return;
    var total = 0;
    items.forEach(function (p) { if (p.price) total += Number(p.price); });
    var drops = items.filter(isPriceDrop).length;
    if (els.wishSummaryText) {
      els.wishSummaryText.textContent = '❤️ 찜 ' + items.length + '개 · 현재가 합계 ' + formatPrice(total) + ' · 내림 ' + drops + '개';
    }
    if (els.wishClear) {
      els.wishClear.setAttribute('aria-label', '찜한 상품 ' + state.wishlist.length + '개 전체 비우기');
    }
  }

  /** v13: 찜 목록 전체 비우기 — 확인 창을 거친 뒤 모든 찜을 지우고 보던 목록을 다시 그린다 */
  function clearWishlist() {
    var n = state.wishlist.length;
    if (!n) return;
    var ok = true;
    try { ok = window.confirm('찜한 상품 ' + n + '개를 모두 비울까요?'); } catch (e) { ok = true; }
    if (!ok) return;
    state.wishlist = [];
    state.wishOnly = false;
    saveWishlist();
    Array.prototype.forEach.call(document.querySelectorAll('.wish-btn'), function (btn) {
      updateWishButton(btn, btn.dataset.wishId);
    });
    syncUrl();
    refreshWishUi();
    applyFilters();
    showToast('찜 목록을 비웠어요');
  }

  function updateWishButton(btn, id) {
    var on = isWished(id);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '♥' : '♡';
    btn.setAttribute('aria-label', (on ? '찜 해제: ' : '찜하기: ') + (btn.dataset.wishName || ''));
    btn.title = on ? '찜 해제' : '찜하기';
  }

  function syncWishButtons(id) {
    var idStr = String(id);
    Array.prototype.forEach.call(document.querySelectorAll('.wish-btn'), function (btn) {
      if (btn.dataset.wishId === idStr) updateWishButton(btn, idStr);
    });
  }

  function toggleWish(id) {
    var idStr = String(id);
    var idx = state.wishlist.indexOf(idStr);
    if (idx === -1) state.wishlist.unshift(idStr);
    else state.wishlist.splice(idx, 1);
    saveWishlist();
    syncWishButtons(idStr);
    if (state.wishlist.length === 0 && state.wishOnly) state.wishOnly = false;
    syncUrl();
    if (state.wishOnly) applyFilters(); // 찜 필터 중이면 카드 추가/제거
    refreshWishUi();
  }

  function setWishOnly(on) {
    var next = !!on;
    if (next && wishProducts().length === 0) next = false;
    if (state.wishOnly === next) { refreshWishUi(); return; }
    state.wishOnly = next;
    if (next && state.mode !== 'all') {
      setMode('all'); // 전체 슬라이드로 부드럽게 이동하며 찜한 상품만 모아 보기
    } else {
      if (next) state.category = 'all';
      syncUrl();
      renderTabs();
      applyFilters();
    }
    refreshWishUi();
  }

  /** 찜한 상품 중 가격이 내린 상품만 내림 탭에서 모아 본다 */
  function openDroppedWishes() {
    if (state.wishOnly && state.mode === 'drops') { setWishOnly(false); return; }
    if (droppedWishCount() === 0) return;
    state.wishOnly = true;
    if (state.mode !== 'drops') setMode('drops');
    else { syncUrl(); applyFilters(); }
    refreshWishUi();
  }

  /* ───────────────────────── v7: 인기 검색어 칩 · 최근 본 상품 ───────────────────────── */

  function quickKeywordList() {
    return QUICK_KEYWORDS.filter(function (kw) {
      return filterProducts(state.products, { mode: 'all', query: kw, category: 'all', rocketOnly: false }).length > 0;
    });
  }

  function renderQuickChips() {
    if (!els.quickChips) return;
    els.quickChips.textContent = '';
    var kws = quickKeywordList();
    els.quickChips.hidden = kws.length === 0;
    kws.forEach(function (kw) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chip';
      btn.dataset.keyword = kw;
      btn.textContent = kw;
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', function () { toggleQuickKeyword(kw); });
      els.quickChips.appendChild(btn);
    });
    updateQuickChips();
  }

  function updateQuickChips() {
    if (!els.quickChips) return;
    var q = normalizeText(state.query);
    Array.prototype.forEach.call(els.quickChips.querySelectorAll('.quick-chip'), function (btn) {
      var on = !!q && q === normalizeText(btn.dataset.keyword);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function toggleQuickKeyword(kw) {
    if (normalizeText(state.query) === normalizeText(kw)) {
      // 같은 칩을 다시 누르면 검색 초기화
      state.query = '';
      els.input.value = '';
      els.clear.hidden = true;
      syncUrl();
      applyFilters();
      return;
    }
    state.query = kw;
    els.input.value = kw;
    els.clear.hidden = false;
    saveQuery(kw); // v13: 최근 검색어 저장
    if (state.mode !== 'all') {
      setMode('all', { animate: true, source: 'quick' }); // 전체 슬라이드로 부드럽게 이동
    } else {
      syncUrl();
      applyFilters();
    }
    updateQuickChips();
  }

  /* ───────────────────────── v13: 최근 검색어 · 토스트 · 공유 ───────────────────────── */

  function saveQuery(q) {
    var text = String(q == null ? '' : q).trim().replace(/\s+/g, ' ');
    if (!text) return;
    var key = normalizeText(text);
    state.recentQueries = (state.recentQueries || []).filter(function (x) { return normalizeText(x) !== key; });
    state.recentQueries.unshift(text);
    if (state.recentQueries.length > RECENT_QUERIES_MAX) state.recentQueries.length = RECENT_QUERIES_MAX;
    saveRecentQueries();
    renderRecentQueries();
  }

  function clearRecentQueries() {
    state.recentQueries = [];
    saveRecentQueries();
    renderRecentQueries();
  }

  function applyRecentQuery(q) {
    state.query = q;
    els.input.value = q;
    els.clear.hidden = false;
    saveQuery(q);
    if (state.mode !== 'all') {
      setMode('all', { animate: true, source: 'recent' });
    } else {
      syncUrl();
      applyFilters();
    }
  }

  function renderRecentQueries() {
    if (!els.recentQueries) return;
    var list = state.recentQueries || [];
    var show = list.length > 0 && !String(state.query || '').trim();
    els.recentQueries.textContent = '';
    els.recentQueries.hidden = !show;
    if (!show) return;
    var label = document.createElement('span');
    label.className = 'recent-queries-label';
    label.textContent = '🕘 최근 검색';
    els.recentQueries.appendChild(label);
    list.forEach(function (kw) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chip';
      btn.dataset.recentQuery = kw;
      btn.textContent = kw;
      btn.addEventListener('click', function () { applyRecentQuery(kw); });
      els.recentQueries.appendChild(btn);
    });
    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'recent-queries-clear';
    clear.textContent = '지우기';
    clear.setAttribute('aria-label', '최근 검색 기록 지우기');
    clear.addEventListener('click', clearRecentQueries);
    els.recentQueries.appendChild(clear);
  }

  var toastTimer = 0;
  var backToastTimer = 0;
  function showToast(msg, duration) {
    if (!els.toast) return;
    els.toast.classList.remove('toast-back');
    window.clearTimeout(backToastTimer);
    backToastTimer = 0;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { if (els.toast) els.toast.hidden = true; }, duration || 2200);
  }

  /* ───────────────────────── v16: 모바일 뒤로가기 UX ─────────────────────────
   *  - 모달(가격 추이·앱 설치 안내)이 열리면 history entry를 1개 쌓고,
   *    뒤로가기(popstate)에서는 모달만 닫는다(앱은 유지).
   *  - 기본 화면에서 뒤로가기 1회 → '한 번 더 누르면 종료' 토스트 2초 + 가드 재푸시,
   *    2초 안에 다시 누르면 가드 재푸시 없이 history.back()으로 이전 페이지/앱 종료.
   *  - ×·배경·Esc로 직접 닫으면 쌓아 둔 모달 entry를 history.back() 1회로 정리한다. */
  var BACK_EXIT_WINDOW_MS = 2000;
  var BACK_TOAST_TEXT = '뒤로 버튼을 한 번 더 누르면 종료됩니다.';
  var historyNav = {
    modalKind: '',    // 'chart' | 'ios' — 현재 히스토리에 쌓아 둔 모달 state 종류
    ignorePop: false, // 우리가 직접 history.back() 한 직후의 popstate 무시
    ignorePopTimer: 0,
    lastBackAt: 0
  };

  /** 페이지 진입 시 sentinel state({ pickrankGuard: true })를 1회 세워 뒤로가기 종료를 막는다 */
  function setupBackGuard() {
    try {
      var st = history.state;
      if (st && st.pickrankModal) {
        // 모달이 열린 entry에서 새로고침된 경우 — 모달은 닫힌 상태로 시작하므로 현재 entry를 가드로 정규화
        history.replaceState({ pickrankGuard: true }, '', location.href);
        return;
      }
      if (st && st.pickrankGuard) return; // 이미 가드가 있으면 중복 push 금지
      history.pushState({ pickrankGuard: true }, '', location.href);
    } catch (e) { /* history 접근 불가(파일 직접 열기 등)면 무시 */ }
  }

  /** 모달 열림 — history entry를 1회 쌓는다 */
  function pushModalHistory(kind) {
    if (historyNav.modalKind) return;
    try {
      history.pushState({ pickrankModal: kind }, '', location.href);
      historyNav.modalKind = kind;
    } catch (e) { /* ignore */ }
  }

  /** 모달 직접 닫기(×·배경·Esc) — 우리가 쌓아 둔 모달 entry면 history.back() 1회로 정리 */
  function releaseModalHistory() {
    if (!historyNav.modalKind) return;
    historyNav.modalKind = '';
    historyNav.ignorePop = true;
    window.clearTimeout(historyNav.ignorePopTimer);
    historyNav.ignorePopTimer = window.setTimeout(function () { historyNav.ignorePop = false; }, 900);
    try {
      history.back();
    } catch (e) {
      historyNav.ignorePop = false;
      window.clearTimeout(historyNav.ignorePopTimer);
    }
  }

  function showBackToast() {
    if (!els.toast) return;
    window.clearTimeout(toastTimer);
    els.toast.classList.add('toast-back');
    els.toast.textContent = BACK_TOAST_TEXT;
    els.toast.hidden = false;
    window.clearTimeout(backToastTimer);
    backToastTimer = window.setTimeout(hideBackToast, BACK_EXIT_WINDOW_MS);
  }

  function hideBackToast() {
    window.clearTimeout(backToastTimer);
    backToastTimer = 0;
    if (!els.toast) return;
    if (els.toast.classList.contains('toast-back')) {
      els.toast.hidden = true;
      els.toast.classList.remove('toast-back');
    }
  }

  function pushBackGuard() {
    try {
      history.pushState({ pickrankGuard: true }, '', location.href);
    } catch (e) { /* ignore */ }
  }

  function onPopState(ev) {
    // 우리가 직접 history.back()한 직후의 popstate는 히스토리 정리용 — 화면은 그대로 둔다
    if (historyNav.ignorePop) {
      historyNav.ignorePop = false;
      window.clearTimeout(historyNav.ignorePopTimer);
      syncUrl();
      return;
    }
    // 1) 모달이 열려 있으면 뒤로가기로 모달만 닫는다(앱 유지)
    if (priceSheet.open || installSheet.open) {
      historyNav.modalKind = '';
      historyNav.lastBackAt = 0;
      hideBackToast();
      if (priceSheet.open) closePriceSheet({ fromHistory: true });
      if (installSheet.open) closeInstallSheet({ fromHistory: true });
      return;
    }
    // 2) 기본 화면에서 뒤로가기 — 2초 안에 한 번 더 누르면 가드 없이 한 번 더 뒤로(종료/이전 페이지)
    var now = Date.now();
    if (historyNav.lastBackAt && (now - historyNav.lastBackAt) < BACK_EXIT_WINDOW_MS) {
      historyNav.lastBackAt = 0;
      hideBackToast();
      try { history.back(); } catch (e) { /* ignore */ }
      return;
    }
    historyNav.lastBackAt = now;
    showBackToast();
    pushBackGuard(); // 가드를 다시 세워 첫 뒤로가기만으로는 앱이 꺼지지 않게 한다
  }

  /** v13: 상품 공유 링크 — 공개 주소 + ?pid=상품ID (바텀시트 자동 오픈) */
  function shareUrlForProduct(p, overrideBase) {
    if (!p) return '';
    var base = overrideBase;
    if (!base) {
      base = location.origin + location.pathname.replace(/index\.html?$/i, '');
      if (!/\/$/.test(base)) base += '/';
    }
    return base + '?pid=' + encodeURIComponent(String(p.id));
  }

  function legacyCopyText(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopyText(text); });
    }
    return Promise.resolve(legacyCopyText(text));
  }

  function copyShareLink(url) {
    copyTextToClipboard(url).then(function (ok) {
      showToast(ok ? '공유 링크를 복사했어요' : '링크를 복사하지 못했어요');
    });
  }

  /** v13: Web Share API가 있으면 네이티브 공유, 없으면 링크 복사 */
  function shareProduct(id) {
    var p = productById(id);
    if (!p) return;
    var url = shareUrlForProduct(p);
    var title = p.name || '픽랭크 상품';
    var text = title + (p.price ? ' · ' + formatPrice(p.price) : '') + ' · 픽랭크';
    if (navigator.share) {
      try {
        var res = navigator.share({ title: title, text: text, url: url });
        if (res && res.then) {
          res.then(function () { /* 공유 완료 — 별도 토스트 없음 */ }, function (err) {
            if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
            copyShareLink(url);
          });
        }
        return;
      } catch (e) { /* 공유 미지원 시 링크 복사로 폴백 */ }
    }
    copyShareLink(url);
  }

  function shortProductName(name) {
    var s = String(name || '');
    return s.length > 13 ? s.slice(0, 12) + '…' : s;
  }

  function renderRecentBar() {
    if (!els.recentBar || !els.recentTrack) return;
    var items = [];
    state.recent.forEach(function (id) { var p = productById(id); if (p) items.push(p); });
    els.recentTrack.textContent = '';
    els.recentBar.hidden = items.length === 0;
    items.forEach(function (p) {
      var item = document.createElement('div');
      item.className = 'recent-item';
      item.dataset.id = String(p.id);

      var link = document.createElement('a');
      link.className = 'recent-link';
      link.href = p.url || '#';
      link.target = '_blank';
      link.rel = 'sponsored noopener noreferrer';
      link.setAttribute('aria-label', '최근 본 상품: ' + (p.name || '') + (p.price ? ' ' + formatPrice(p.price) : ''));
      if (p.image) {
        var img = document.createElement('img');
        img.className = 'recent-thumb';
        img.src = thumbUrl(p.image);
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.setAttribute('referrerpolicy', 'no-referrer');
        img.width = 26;
        img.height = 26;
        img.addEventListener('error', function () { img.style.visibility = 'hidden'; }, { once: true });
        link.appendChild(img);
      }
      var text = document.createElement('span');
      text.className = 'recent-text';
      var nm = document.createElement('span');
      nm.className = 'recent-name';
      nm.textContent = shortProductName(p.name);
      text.appendChild(nm);
      var pr = document.createElement('span');
      pr.className = 'recent-price';
      pr.textContent = formatPrice(p.price);
      text.appendChild(pr);
      link.appendChild(text);
      link.addEventListener('click', function () { recordRecent(p.id); });
      item.appendChild(link);

      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'recent-remove';
      rm.setAttribute('aria-label', '최근 본 상품에서 지우기: ' + (p.name || ''));
      rm.textContent = '×';
      rm.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        removeRecent(p.id);
      });
      item.appendChild(rm);
      els.recentTrack.appendChild(item);
    });
  }

  function recordRecent(id) {
    var idStr = String(id);
    var idx = state.recent.indexOf(idStr);
    if (idx !== -1) state.recent.splice(idx, 1);
    state.recent.unshift(idStr);
    if (state.recent.length > RECENT_MAX) state.recent.length = RECENT_MAX;
    saveRecent();
    renderRecentBar();
  }

  function removeRecent(id) {
    var idx = state.recent.indexOf(String(id));
    if (idx === -1) return;
    state.recent.splice(idx, 1);
    saveRecent();
    renderRecentBar();
  }

  /* ───────────────────────── 렌더링: 헤더/모드/배너 ───────────────────────── */

  /** v19: 기본 목록에 보이는(7일 이상 미노출이 아닌) 상품 수 — 탭·헤더 카운트용 */
  function countVisibleAll() {
    return state.products.filter(function (p) { return !isStaleProduct(p); }).length;
  }

  function countGoldbox() {
    return state.products.filter(function (p) { return !!p._goldbox && !isStaleProduct(p); }).length;
  }

  function countBest() {
    return state.products.filter(function (p) { return isBestProduct(p) && !isStaleProduct(p); }).length;
  }

  function countBestCategory(cid) {
    return state.products.filter(function (p) { return !!p._best[cid] && !isStaleProduct(p); }).length;
  }

  function countKeywordCategory(cid) {
    return state.products.filter(function (p) { return inKeywordCategory(p, cid) && !isStaleProduct(p); }).length;
  }

  function countDrops() {
    return state.products.filter(function (p) { return p._price && p._price.direction === 'down' && !isLikelyOptionShift(p) && !isStaleProduct(p); }).length;
  }

  function countDropsUp() {
    return state.products.filter(function (p) { return p._price && p._price.direction === 'up' && !isLikelyOptionShift(p) && !isStaleProduct(p); }).length;
  }

  /** v12: 변동 탭 배지 — 가격 내린 상품 + 가격 오른 상품 합계 (옵션·수량 변동 의심 상품 제외) */
  function countChanges() {
    return countDrops() + countDropsUp();
  }

  function countComparable() {
    return state.products.filter(function (p) { return p._price && p._price.series.length >= 2 && !isStaleProduct(p); }).length;
  }

  /** '2026-12-25 13:57' → '12/25 13:57' (헤더 1줄용 짧은 표기) */
  function shortDateTime(value) {
    var m = /^\d{4}-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(value || '');
    return m ? (m[1] + '/' + m[2] + ' ' + m[3] + ':' + m[4]) : (value || '–');
  }

  /** '2026-12-25' → '12/25' */
  function shortDate(value) {
    var m = /^\d{4}-(\d{2})-(\d{2})/.exec(value || '');
    return m ? (m[1] + '/' + m[2]) : '';
  }

  /** v20: 관측 기준일 짧은 표기 — '2026-12-25' → '12/25~' (연도가 올해와 다르면 '25/12/25~') */
  function formatSinceShort(ymd) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
    if (!m) return '';
    var sameYear = Number(m[1]) === new Date().getFullYear();
    return (sameYear ? (m[2] + '/' + m[3]) : (m[1].slice(2) + '/' + m[2] + '/' + m[3])) + '~';
  }

  /** v13: 자동 갱신 안내 — 푸터·헤더에 다음 갱신 예정 시각을 붙인다 */
  function updateScheduleNote() {
    var next = nextUpdateSlotText();
    var text = '자동 갱신: 매일 07:40 · 12:30 · 18:30 · 22:30 (한국시간) · 다음 갱신 ' + next;
    if (els.scheduleNote) els.scheduleNote.textContent = text;
    if (els.statLine) els.statLine.title = text;
  }

  function updateHeader() {
    var visible = countVisibleAll(); // v19: 7일 이상 미노출 상품은 기본 목록에서 숨기므로 헤더 개수도 보이는 상품 기준
    // 방문자 화면에는 내부 API 사용량을 표시하지 않는다(관리자 대시보드 admin.html 전용).
    els.statLine.textContent = visible + '개 · ' + shortDateTime(state.updatedAt);
    els.footerUpdated.textContent = state.updatedAt || '–';
  }

  function renderModeTabs() {
    var counts = {
      goldbox: countGoldbox(),
      best: countBest(),
      drops: countChanges(),
      all: countVisibleAll() // v19: 7일 이상 미노출 상품 제외
    };
    Array.prototype.forEach.call(document.querySelectorAll('#mode-tabs .mode-btn'), function (btn) {
      var m = btn.dataset.mode;
      btn.setAttribute('aria-selected', state.mode === m ? 'true' : 'false');
      var c = $('mode-count-' + m);
      if (c) c.textContent = String(counts[m] || 0);
    });
    renderSortOptions();
  }

  /** v16: 변동 탭이면 정렬 6개, 다른 탭이면 3개로 옵션을 바꾸고 현재 정렬값을 선택한다 */
  function renderSortOptions() {
    if (!els.sort) return;
    var opts = sortOptionsFor(state.mode);
    var sig = state.mode + ':' + opts.map(function (o) { return o.value; }).join(',');
    if (els.sort.dataset.sig !== sig) {
      els.sort.textContent = '';
      opts.forEach(function (o) {
        var opt = document.createElement('option');
        opt.value = o.value;
        opt.textContent = o.label;
        els.sort.appendChild(opt);
      });
      els.sort.dataset.sig = sig;
    }
    if (!isValidSortFor(state.mode, state.sort)) state.sort = defaultSortFor(state.mode);
    els.sort.value = state.sort;
  }

  /** 모드별 1줄 정보 칩 (v4: 긴 설명 배너 대신 작은 칩 1개) */
  function renderModeInfo() {
    if (!els.infoChip) return;
    var text = '매일 07:30 갱신';
    if (state.mode === 'best') text = '교차 카테고리 포함 가능';
    else if (state.mode === 'drops') text = '가격 이력 ' + (shortDate(state.priceHistorySince) || '오늘') + '부터';
    else if (state.mode === 'all') text = '골드박스+베스트+키워드';
    els.infoChip.textContent = text;
  }

  function modeTabItems() {
    if (state.mode === 'goldbox' || state.mode === 'drops') return [];
    var items = [];
    if (state.mode === 'best') {
      items.push({ id: 'all', label: '전체', emoji: '🏆', count: countBest() });
      state.bestCategories.forEach(function (c) {
        items.push({ id: String(c.id), label: c.label, emoji: c.emoji || '', count: countBestCategory(String(c.id)) });
      });
      return items;
    }
    items.push({ id: 'all', label: '전체', emoji: '✨', count: countVisibleAll() }); // v19: 7일 이상 미노출 제외
    items.push({ id: 'goldbox', label: '골드박스', emoji: '⚡', count: countGoldbox() });
    items.push({ id: 'best', label: '베스트', emoji: '🏆', count: countBest() });
    state.categories.forEach(function (c) {
      items.push({ id: String(c.id), label: c.label, emoji: c.emoji || '', count: countKeywordCategory(String(c.id)) });
    });
    return items;
  }

  function renderTabs() {
    els.tabs.textContent = '';
    var items = modeTabItems();
    var labels = {};
    if (items.length === 0) {
      els.tabs.hidden = true;
      state.categoryLabels = labels;
      return;
    }
    els.tabs.hidden = false;
    items.forEach(function (item) {
      labels[item.id] = item.label;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.category === item.id ? 'true' : 'false');
      btn.dataset.category = item.id;

      if (item.emoji) {
        var em = document.createElement('span');
        em.setAttribute('aria-hidden', 'true');
        em.textContent = item.emoji;
        btn.appendChild(em);
      }
      var label = document.createElement('span');
      label.textContent = item.label;
      btn.appendChild(label);

      var cnt = document.createElement('span');
      cnt.className = 'tab-count';
      cnt.textContent = String(item.count);
      btn.appendChild(cnt);

      btn.addEventListener('click', function () {
        if (state.category === item.id) return;
        state.category = item.id;
        syncUrl();
        renderTabs();
        applyFilters();
      });
      els.tabs.appendChild(btn);
    });
    state.categoryLabels = labels;
  }

  /* ───────────────────────── v11: 정규화 카테고리 필터 칩 (전체·변동 슬라이드) ───────────────────────── */

  /** 정규화 카테고리 id(cat_*) 별 개수 — 현재 검색·모드 필터를 반영한 집계.
   *  v12: 변동 탭은 가격 내린 상품 + 가격 오른 상품을 함께 세어 탭 배지·결과 줄 합계와 맞춘다. */
  function pcatTabItems(mode) {
    var m = (mode && MODES.indexOf(mode) !== -1) ? mode : state.mode;
    if (m !== 'all' && m !== 'drops') return [];
    if (!state.coupangCategories || !state.coupangCategories.length) return [];
    var base;
    if (m === 'drops') {
      var tokens = tokenize(state.query);
      var showStale = tokens.length > 0 || state.wishOnly; // v19: 검색·찜 보기에서는 최근 미노출 상품도 집계 포함
      base = state.products.filter(function (p) {
        if (!showStale && isStaleProduct(p)) return false; // v19
        var dir = p._price && p._price.direction;
        if ((dir !== 'down' && dir !== 'up') || isLikelyOptionShift(p)) return false;
        if (state.dropsDir !== 'all' && dir !== state.dropsDir) return false; // v13: 방향 필터 반영
        if (!matchesPriceRange(p, state.price)) return false; // v13
        if (state.rocketOnly && !p.is_rocket) return false;
        if (state.wishOnly && !isWished(p.id)) return false;
        for (var i = 0; i < tokens.length; i++) {
          if (p._hay.indexOf(tokens[i]) === -1) return false;
        }
        return true;
      });
    } else {
      base = filterProducts(state.products, {
        mode: m,
        query: state.query,
        category: modeCategory(m),
        rocketOnly: state.rocketOnly,
        price: state.price, // v13
        includeStale: state.wishOnly // v19: 찜 보기에서는 최근 미노출 상품도 표시
      });
      if (state.wishOnly) base = base.filter(function (p) { return isWished(p.id); });
    }
    var counts = {};
    base.forEach(function (p) {
      if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
    });
    var items = [{ id: 'all', label: '카테고리 전체', emoji: '🗂️', count: base.length }];
    state.coupangCategories.forEach(function (c) {
      var id = String(c.id);
      var n = counts[id] || 0;
      if (n <= 0 && state.pcat !== id) return; // 결과 없는 카테고리는 숨김(선택 중이면 남겨 해제 가능)
      items.push({ id: id, label: c.label || id, emoji: c.emoji || '', count: n });
    });
    return items;
  }

  function renderPcatTabs() {
    if (!els.pcatTabs) return;
    var items = pcatTabItems(state.mode);
    els.pcatTabs.textContent = '';
    if (!items.length) {
      els.pcatTabs.hidden = true;
      return;
    }
    els.pcatTabs.hidden = false;
    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.pcat === item.id ? 'true' : 'false');
      btn.dataset.pcat = item.id;
      if (item.emoji) {
        var em = document.createElement('span');
        em.setAttribute('aria-hidden', 'true');
        em.textContent = item.emoji;
        btn.appendChild(em);
      }
      var label = document.createElement('span');
      label.textContent = item.label;
      btn.appendChild(label);
      var cnt = document.createElement('span');
      cnt.className = 'tab-count';
      cnt.textContent = String(item.count);
      btn.appendChild(cnt);
      btn.addEventListener('click', function () {
        if (state.pcat === item.id) return;
        state.pcat = item.id;
        syncUrl();
        renderPcatTabs();
        applyFilters();
      });
      els.pcatTabs.appendChild(btn);
    });
  }

  /* ───────────────────────── v13: 가격대 필터 칩 (모든 탭) ───────────────────────── */

  /** 가격대별 개수 — 현재 모드·검색·카테고리·로켓·찜 필터를 반영(가격대 필터 자체는 빼고 센다) */
  function priceTabItems(mode) {
    var m = (mode && MODES.indexOf(mode) !== -1) ? mode : state.mode;
    var base;
    if (m === 'drops') {
      var tokens = tokenize(state.query);
      var showStale = tokens.length > 0 || state.wishOnly; // v19: 검색·찜 보기에서는 최근 미노출 상품도 집계 포함
      base = state.products.filter(function (p) {
        if (!showStale && isStaleProduct(p)) return false; // v19
        var dir = p._price && p._price.direction;
        if ((dir !== 'down' && dir !== 'up') || isLikelyOptionShift(p)) return false;
        if (state.dropsDir !== 'all' && dir !== state.dropsDir) return false; // v13: 방향 필터 반영
        if (state.pcat !== 'all' && String(p.category || '') !== state.pcat) return false;
        if (state.rocketOnly && !p.is_rocket) return false;
        if (state.wishOnly && !isWished(p.id)) return false;
        for (var i = 0; i < tokens.length; i++) {
          if (p._hay.indexOf(tokens[i]) === -1) return false;
        }
        return true;
      });
    } else {
      base = filterProducts(state.products, {
        mode: m,
        query: state.query,
        category: modeCategory(m),
        pcat: modePcat(m),
        rocketOnly: state.rocketOnly,
        price: 'all',
        includeStale: state.wishOnly // v19: 찜 보기에서는 최근 미노출 상품도 표시
      });
      if (state.wishOnly) base = base.filter(function (p) { return isWished(p.id); });
    }
    var counts = {};
    base.forEach(function (p) {
      PRICE_RANGES.forEach(function (r) {
        if (r.id === 'all') return;
        if (matchesPriceRange(p, r.id)) counts[r.id] = (counts[r.id] || 0) + 1;
      });
    });
    var items = [{ id: 'all', label: '가격대 전체', count: base.length }];
    PRICE_RANGES.forEach(function (r) {
      if (r.id === 'all') return;
      var n = counts[r.id] || 0;
      if (n === 0 && state.price !== r.id) return;
      items.push({ id: r.id, label: r.label, count: n });
    });
    return items;
  }

  function renderPriceTabs() {
    if (!els.priceTabs) return;
    var items = priceTabItems(state.mode);
    els.priceTabs.textContent = '';
    // 결과가 0개이고 필터도 없으면 줄 자체를 숨긴다
    if (items.length === 1 && items[0].count === 0 && state.price === 'all') {
      els.priceTabs.hidden = true;
      return;
    }
    els.priceTabs.hidden = false;
    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.price === item.id ? 'true' : 'false');
      btn.dataset.price = item.id;
      var label = document.createElement('span');
      label.textContent = item.label;
      btn.appendChild(label);
      var cnt = document.createElement('span');
      cnt.className = 'tab-count';
      cnt.textContent = String(item.count);
      btn.appendChild(cnt);
      btn.addEventListener('click', function () {
        if (state.price === item.id) return;
        state.price = item.id;
        syncUrl();
        renderPriceTabs();
        applyFilters();
      });
      els.priceTabs.appendChild(btn);
    });
  }

  /* ───────────────────────── 렌더링: 카드 ───────────────────────── */

  function createChip(cls, text) {
    var span = document.createElement('span');
    span.className = 'chip ' + cls;
    span.textContent = text;
    return span;
  }

  /** 카드가 그려지는 슬라이드의 모드(인자를 생략하면 현재 모드) */
  function cardModeOf(mode) {
    return (mode && MODES.indexOf(mode) !== -1) ? mode : state.mode;
  }

  function relevantBest(p, mode) {
    var m = cardModeOf(mode);
    if (!isBestProduct(p)) return null;
    // 카테고리 췩은 지금 보고 있는 슬라이드(활성 모드)에만 적용된다
    if (m === 'best' && m === state.mode && state.category !== 'all' && p._best[state.category]) {
      var b = p._best[state.category];
      return { id: state.category, rank: b.rank, label: b.label || state.category };
    }
    return minBestRankInfo(p);
  }

  function getRankBadge(p, mode) {
    var m = cardModeOf(mode);
    if (m === 'goldbox' && p._goldbox) {
      return { kind: 'goldbox', rank: p._goldbox.rank, label: '골드박스' };
    }
    if (m === 'best') {
      var b = relevantBest(p, m);
      if (b) {
        // v12: 베스트 전체 보기일 때만 '식품 1위'처럼 짧은 카테고리명을 붙인다(특정 카테고리 칩 선택 시 기존 1위~20위)
        var cat = (modeCategory(m) === 'all') ? shortBestCategoryLabel(b.label) : '';
        return { kind: 'best', rank: b.rank, label: b.label, cat: cat };
      }
    }
    var r = state.popRanks[p.id];
    if (r) return { kind: 'pop', rank: r, label: '인기' };
    return null;
  }

  function appendRankRibbon(thumb, badge) {
    var ribbon = document.createElement('span');
    var cat = (badge.kind === 'best' && badge.cat) ? (badge.cat + ' ') : '';
    var catClass = cat ? ' rank-cat' : '';
    if (badge.kind === 'best' && badge.rank <= 3) {
      ribbon.className = 'rank-ribbon rank-medal ' + MEDAL_CLASSES[badge.rank - 1] + catClass;
      var medal = badge.rank === 1 ? '🥇' : (badge.rank === 2 ? '🥈' : '🥉');
      ribbon.textContent = medal + ' ' + cat + badge.rank + '위';
    } else if (badge.kind === 'goldbox') {
      ribbon.className = 'rank-ribbon rank-goldbox';
      // v14: 판매 순위처럼 보이지 않게 '위'를 빼고 숫자 순서만 표시한다
      ribbon.textContent = '⚡ 골드박스 ' + badge.rank;
    } else if (badge.kind === 'best') {
      ribbon.className = 'rank-ribbon rank-best' + catClass;
      ribbon.textContent = '🏆 ' + cat + badge.rank + '위';
    } else {
      ribbon.className = 'rank-ribbon';
      ribbon.textContent = '인기 ' + badge.rank + '위';
    }
    if (badge.kind === 'best' && badge.cat) ribbon.title = badge.label + ' 베스트 ' + badge.rank + '위';
    thumb.appendChild(ribbon);
  }

  /* ───────────────────────── v11: 이미지 지연 로드 · 자리표시 ───────────────────────── */

  var IMG_LAZY = { observer: null };

  /** IntersectionObserver 싱글턴(미지원 브라우저면 false → 즉시 로드 폴백) */
  function lazyImgObserver() {
    if (IMG_LAZY.observer !== null) return IMG_LAZY.observer;
    if (typeof IntersectionObserver !== 'function') {
      IMG_LAZY.observer = false;
      return false;
    }
    IMG_LAZY.observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var img = entry.target;
        IMG_LAZY.observer.unobserve(img);
        loadLazyImg(img);
      });
    }, { rootMargin: '400px 0px' });
    return IMG_LAZY.observer;
  }

  function loadLazyImg(img) {
    if (!img || img.dataset.loading === '1' || !img.dataset.src) return;
    img.dataset.loading = '1';
    img.src = img.dataset.src;
  }

  /** 활성 슬라이드의 data-src 이미지들만 관찰한다(비활성 슬라이드·화면 밖은 요청하지 않는다). */
  function armSlideImages(slide) {
    if (!slide) return;
    var ob = lazyImgObserver();
    var imgs = slide.querySelectorAll('img[data-src]');
    if (!ob) {
      Array.prototype.forEach.call(imgs, loadLazyImg);
      return;
    }
    ob.disconnect(); // 이전 활성 슬라이드·다시 그리며 떨어져 나간 노드 정리
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.dataset.loading === '1') return;
      ob.observe(img);
    });
  }

  /** 이미지가 없거나 실제 로드에 실패했을 때: 카테고리 이모지 + '이미지 준비 중' 자리표시 */
  function showThumbPlaceholder(thumb, p) {
    if (!thumb) return;
    thumb.classList.add('no-image');
    var img = thumb.querySelector('img');
    if (img && img.parentNode === thumb) thumb.removeChild(img);
    if (thumb.querySelector('.thumb-ph')) return;
    var ph = document.createElement('span');
    ph.className = 'thumb-ph';
    ph.setAttribute('aria-hidden', 'true');
    var em = document.createElement('span');
    em.className = 'thumb-ph-emoji';
    em.textContent = productEmoji(p);
    var tx = document.createElement('span');
    tx.className = 'thumb-ph-text';
    tx.textContent = '이미지 준비 중';
    ph.appendChild(em);
    ph.appendChild(tx);
    thumb.appendChild(ph);
  }

  /** v13/v20: 카드 간단형 가격 위치 게이지 — 가격 범위가 실제로 있는(flat 아님) 관측 상품만 */
  function createCardGauge(p) {
    var g = p && p._gauge;
    if (!g || g.flat) return null;
    var sinceShort = formatSinceShort(state.priceHistorySince);
    var wrap = document.createElement('div');
    wrap.className = 'card-gauge';
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label',
      '관측 최저 ' + formatPrice(g.min) + ' ~ 관측 최고 ' + formatPrice(g.max) + ' 중 현재 ' + formatPrice(g.current)
      + ' (' + Math.round(g.posPct) + '% 위치) · ' + usualDiffText(g.usualDiffPct)
      + (sinceShort ? ' · ' + sinceShort + ' 관측 기준' : ''));
    wrap.title = wrap.getAttribute('aria-label');
    var track = document.createElement('span');
    track.className = 'card-gauge-track';
    var fill = document.createElement('span');
    fill.className = 'card-gauge-fill';
    fill.style.width = g.posPct + '%';
    var dot = document.createElement('span');
    dot.className = 'card-gauge-dot';
    dot.style.left = g.posPct + '%';
    track.appendChild(fill);
    track.appendChild(dot);
    wrap.appendChild(track);
    var text = document.createElement('span');
    var tone = Math.abs(g.usualDiffPct) < 0.05 ? 'same' : (g.usualDiffPct > 0 ? 'good' : 'high');
    text.className = 'card-gauge-text ' + tone;
    if (tone === 'same') text.textContent = '평소가 수준';
    else text.textContent = '평소가 대비 ' + formatPct(g.usualDiffPct) + '% ' + (tone === 'good' ? '저렴' : '높음');
    wrap.appendChild(text);
    return wrap;
  }

  function createCard(p, mode) {
    var cardMode = cardModeOf(mode);
    var card = document.createElement('article');
    card.className = 'card';
    card.dataset.id = p.id;
    card.dataset.sources = (p._sources || []).join(',');

    /* 썸네일 (장식용 중복 링크 → 스크린리더/탭 이동에서 제외) */
    var thumb = document.createElement('a');
    thumb.className = 'thumb';
    thumb.href = p.url || '#';
    thumb.target = '_blank';
    thumb.rel = 'sponsored noopener noreferrer';
    thumb.tabIndex = -1;
    thumb.setAttribute('aria-hidden', 'true');

    if (p.image) {
      var img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.width = 300;
      img.height = 300;
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.dataset.src = thumbUrl(p.image);
      img.dataset.fallback = p.image;
      img.addEventListener('error', function () {
        // 1차: 썸네일 CDN 실패 → 원본 URL 한 번 시도, 2차: 자리표시
        if (img.dataset.fallback && img.dataset.fallback !== thumbUrl(p.image)) {
          var fb = img.dataset.fallback;
          img.dataset.fallback = '';
          img.dataset.src = fb;
          img.dataset.loading = '1';
          img.src = fb;
          return;
        }
        showThumbPlaceholder(thumb, p);
      });
      thumb.appendChild(img);
    } else {
      showThumbPlaceholder(thumb, p);
    }

    var badge = getRankBadge(p, cardMode);
    if (badge) appendRankRibbon(thumb, badge);
    card.appendChild(thumb);

    /* 본문 */
    var body = document.createElement('div');
    body.className = 'card-body';

    /* v4: 카드 안 군더더기는 빼고 — 순위 칩 · 로켓배송 · (내림 모드) 내림 배지만 남긴다 */
    var topline = document.createElement('div');
    topline.className = 'card-topline';
    if (isStaleProduct(p)) { // v19: 7일 이상 미노출 — 검색·찜 등에서 볼 때 배지로 안내(가격·추이 이력은 그대로 유지)
      var staleChip = createChip('chip-stale', '⏳ 최근 미노출');
      staleChip.title = STALE_CARD_TIP;
      topline.appendChild(staleChip);
    }
    if (p._goldbox && cardMode !== 'goldbox') topline.appendChild(createChip('chip-goldbox', '⚡ 골드박스'));
    if (isBestProduct(p) && cardMode !== 'best') {
      var rb = relevantBest(p, cardMode);
      if (rb) topline.appendChild(createChip('chip-best', '🏆 ' + rb.label + ' ' + rb.rank + '위'));
    }
    var optionShift = isLikelyOptionShift(p);
    if (allTimeLow(p) && !optionShift) { // v20: 전체 기간이 아닌 관측 이력(기준일 이후) 기준임을 칩·툴팁에 표기
      var lowChip = createChip('chip-lowest', '🏆 관측 최저');
      lowChip.title = state.priceHistorySince
        ? state.priceHistorySince + ' 이후 관측 최저가'
        : '관측 이력 기준 최저가';
      topline.appendChild(lowChip);
    }
    var change = optionShift ? null : priceChangeInfo(p);
    if (optionShift) {
      var optBadge = document.createElement('span');
      optBadge.className = 'drop-badge option-shift';
      optBadge.textContent = '⚠️ 옵션 확인';
      optBadge.title = '수량·묶음이 바뀌어 가격이 크게 달라졌을 수 있어요';
      topline.appendChild(optBadge);
    } else if (change && cardMode === 'drops') {
      var dropBadge = document.createElement('span');
      dropBadge.className = 'drop-badge ' + change.direction;
      dropBadge.textContent = change.badge; // v20: '▼ 3.5% · 11,180원'
      dropBadge.title = changeDetailTitle(change);
      topline.appendChild(dropBadge);
    }
    if (p.is_rocket) topline.appendChild(createChip('chip-rocket', '🚀 로켓배송'));
    if (topline.childNodes.length) body.appendChild(topline);

    var name = document.createElement('h3');
    name.className = 'card-name';
    var nameLink = document.createElement('a');
    nameLink.href = p.url || '#';
    nameLink.target = '_blank';
    nameLink.rel = 'sponsored noopener noreferrer';
    nameLink.textContent = p.name || '상품명 없음';
    name.appendChild(nameLink);
    body.appendChild(name);

    /* v11: 이름이 같은 상품이 여러 개면 ID 끝 4자리로 구분한다(가격·카테고리는 아래에 함께 표시) */
    if (p._dupCount > 1) {
      var dup = document.createElement('p');
      dup.className = 'card-dup';
      dup.textContent = '같은 이름 상품 ' + p._dupCount + '개 · ID 끝 ' + idTail(p.id);
      dup.title = '이름이 같아도 상품·수량·가격이 달라요. 상품 ID 끝 4자리(' + idTail(p.id) + ')로 구분합니다.';
      body.appendChild(dup);
    }

    var priceRow = document.createElement('div');
    priceRow.className = 'card-price-row';
    var price = document.createElement('strong');
    price.className = 'card-price';
    if (p.price !== null && p.price !== undefined && p.price > 0) {
      price.appendChild(document.createTextNode(formatPrice(p.price).replace(/원$/, '')));
      var won = document.createElement('span');
      won.className = 'won';
      won.textContent = '원';
      price.appendChild(won);
    } else {
      price.textContent = '가격 정보 없음';
    }
    priceRow.appendChild(price);

    var prev = null;
    if (change) {
      prev = document.createElement('s');
      prev.className = 'price-prev';
      prev.textContent = formatPrice(change.prev);
      priceRow.appendChild(prev);
    }
    body.appendChild(priceRow);

    if (change) {
      var changeEl = document.createElement('span');
      changeEl.className = 'price-change ' + change.direction;
      changeEl.textContent = change.text;
      changeEl.title = change.ref_source === 'prev_price'
        ? '실제 관측된 직전 가격과 비교'
        : '직전 기록일 가격과 비교';
      body.appendChild(changeEl);
    }

    // v13: 가격 위치 게이지 (관측 2점 이상 + 가격 범위가 있는 상품만 간단형)
    var gaugeEl = createCardGauge(p);
    if (gaugeEl) body.appendChild(gaugeEl);

    var st = p._price;
    if (cardMode === 'drops') {
      body.appendChild(createSparkBlock(st, p.id, p.name || '', optionShift ? null : st.direction));
    }

    var cta = document.createElement('a');
    cta.className = 'cta';
    cta.href = p.url || '#';
    cta.target = '_blank';
    cta.rel = 'sponsored noopener noreferrer';
    cta.setAttribute('aria-label', '쿠팡에서 보기 — ' + (p.name || '') + ' (새 창)');
    cta.appendChild(document.createTextNode('쿠팡 보기 ')); // v13: 공유 버튼 자리 확보를 위해 짧게
    var arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    cta.appendChild(arrow);

    /* v9: 같은 줄에 초슬림 '📈' 추이 버튼(아이콘만) — 카드 높이는 그대로, 캐러셀 스와이프 제외 대상 button */
    var actions = document.createElement('div');
    actions.className = 'card-actions';
    actions.appendChild(cta);
    var trendBtn = document.createElement('button');
    trendBtn.type = 'button';
    trendBtn.className = 'trend-btn';
    trendBtn.setAttribute('aria-label', '가격 추이 크게 보기 — ' + (p.name || ''));
    trendBtn.title = '가격 추이 크게 보기';
    var trendIco = document.createElement('span');
    trendIco.className = 'trend-ico';
    trendIco.setAttribute('aria-hidden', 'true');
    trendIco.textContent = '📈';
    trendBtn.appendChild(trendIco);
    trendBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openPriceSheet(p.id);
    });
    actions.appendChild(trendBtn);
    /* v13: 이 상품 공유 버튼 (Web Share API → 링크 복사 폴백) */
    var shareBtn = document.createElement('button');
    shareBtn.type = 'button';
    shareBtn.className = 'share-btn';
    shareBtn.setAttribute('aria-label', '공유하기 — ' + (p.name || ''));
    shareBtn.title = '공유하기';
    var shareIco = document.createElement('span');
    shareIco.className = 'share-ico';
    shareIco.setAttribute('aria-hidden', 'true');
    shareIco.textContent = '🔗';
    shareBtn.appendChild(shareIco);
    shareBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      shareProduct(p.id);
    });
    actions.appendChild(shareBtn);
    body.appendChild(actions);

    card.appendChild(body);

    /* v7: 찜 하트 토글 (카드 우상단 · 링크 새 창 열림 방지 · 캐러셀 스와이프 제외 대상 button) */
    var wishBtn = document.createElement('button');
    wishBtn.type = 'button';
    wishBtn.className = 'wish-btn';
    wishBtn.dataset.wishId = String(p.id);
    wishBtn.dataset.wishName = p.name || '';
    updateWishButton(wishBtn, p.id);
    wishBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleWish(p.id);
    });
    card.appendChild(wishBtn);

    /* v7: 카드 링크(썸네일·상품명·쿠팡에서 보기)를 탭하면 최근 본 상품에 기록 */
    [thumb, nameLink, cta].forEach(function (link) {
      link.addEventListener('click', function () { recordRecent(p.id); });
    });
    return card;
  }

  /** 내림 배지·스파크라인 블록 (drops 모드 카드). v9: 박스 전체가 '가격 추이 크게 보기' 버튼 */
  function createSparkBlock(st, productId, productName, directionOverride) {
    var sparkDir = (arguments.length >= 4) ? directionOverride : (st ? st.direction : null);
    var wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'spark-wrap spark-btn';
    wrap.setAttribute('aria-label', '가격 추이 크게 보기' + (productName ? ' — ' + productName : ''));
    wrap.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openPriceSheet(productId);
    });
    var series = (st && st.series) ? st.series : [];
    if (series.length >= 2) {
      var holder = document.createElement('span');
      holder.className = 'spark-svg';
      holder.innerHTML = sparklineSvg(series, sparkDir);
      wrap.appendChild(holder);

      var range = document.createElement('span');
      range.className = 'spark-range';
      range.textContent = formatPrice(st.min_price) + ' ~ ' + formatPrice(st.max_price);
      wrap.appendChild(range);

      var days = document.createElement('span');
      days.className = 'spark-days';
      days.textContent = '관측 ' + series.length + '회'
        + (st.history_count < 2 ? ' · 직전 관측가 포함' : '');
      wrap.appendChild(days);

      var zoom = document.createElement('span');
      zoom.className = 'spark-zoom';
      zoom.setAttribute('aria-hidden', 'true');
      zoom.textContent = '›';
      wrap.appendChild(zoom);
    } else {
      var note = document.createElement('span');
      note.className = 'spark-collecting';
      note.textContent = '📈 가격 이력 수집 중';
      wrap.appendChild(note);
    }
    return wrap;
  }

  /* ───────────────────────── v9: 상품별 가격 추이 바텀시트/모달 ───────────────────────── */

  var priceSheet = { el: null, panel: null, open: false, lastFocus: null, productId: null, points: [], activeIdx: -1, view: 'daily' };
  var CHART_BOX = { w: 320, h: 190, l: 62, r: 14, t: 20, b: 32 };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /**
   * v9: 모달에 쓸 실제 관측 시리즈.
   *   날짜별 price_history(같은 날짜는 마지막 값) + 현재가가 다르면 현재가,
   *   관측이 1개뿐이고 실제 prev_price 가 다르면 '직전 관측'(prev: true)을 첫 점으로.
   *   지어낸 점은 만들지 않는다.
   */
  function modalPriceSeries(p) {
    if (!p) return [];
    var cur = (p.price !== null && p.price !== undefined) ? Number(p.price) : 0;
    if (!isFinite(cur) || cur <= 0) return [];
    var hist = normalizePriceHistory(p.price_history);
    var series = hist.map(function (h) { return { d: h.d, p: h.p, prev: false }; });
    if (series.length === 0) {
      series = [{ d: '', p: cur, prev: false }];
    } else if (series[series.length - 1].p !== cur) {
      series.push({ d: '', p: cur, prev: false });
    }
    if (series.length < 2) {
      var prevObs = (p.prev_price !== null && p.prev_price !== undefined && p.prev_price !== '')
        ? toNumber(p.prev_price, 0) : 0;
      if (prevObs > 0 && prevObs !== cur) {
        series = [{ d: '', p: prevObs, prev: true }].concat(series);
      }
    }
    return series;
  }

  function chartDateText(pt, isLast) {
    if (pt.prev) return '직전 관측';
    if (pt.ts) return pt.ts;   // v11: 시간대별 관측 시각 'YYYY-MM-DD HH:MM'
    if (pt.d) return pt.d;
    return isLast ? '지금' : '';
  }

  function chartShortText(pt, isLast, sameDay) {
    if (pt.prev) return '직전';
    if (pt.ts) return sameDay ? pt.ts.slice(11, 16) : pt.ts.slice(5, 16).replace('-', '.');
    return shortDate(pt.d) || (isLast ? '지금' : '');
  }

  /** v9: 큰 가격 추이 그래프 SVG(좌표·숫자만 문자열, 날짜 라벨은 이스케이프). 점 1개면 선 없이 점 하나만. */
  function buildPriceChart(series, direction) {
    var w = CHART_BOX.w, h = CHART_BOX.h, L = CHART_BOX.l, R = CHART_BOX.r, T = CHART_BOX.t, B = CHART_BOX.b;
    var plotW = w - L - R, plotH = h - T - B;
    var color = direction === 'down' ? '#0c7a4d' : (direction === 'up' ? '#c9371f' : '#667085');
    var n = series.length;
    var pts = series.map(function (s) { return Number(s.p); });
    var min = Math.min.apply(null, pts), max = Math.max.apply(null, pts);
    var span = max - min;
    var coords = [];
    var i;
    if (n < 2) {
      coords.push({ x: L + plotW / 2, y: T + plotH / 2 });
    } else {
      var step = plotW / (n - 1);
      for (i = 0; i < n; i++) {
        coords.push({
          x: L + i * step,
          y: span > 0 ? T + ((max - pts[i]) / span) * plotH : T + plotH / 2
        });
      }
    }

    var out = [];
    out.push('<svg class="price-chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="가격 추이 그래프">');
    out.push('<defs><linearGradient id="price-chart-fill" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.22"></stop>'
      + '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.02"></stop></linearGradient></defs>');

    /* 가로 안내선 · Y축 가격 라벨 (최대·중간·최소) */
    var gridYs, gridLabels;
    if (n < 2 || span === 0) {
      gridYs = [T + plotH / 2];
      gridLabels = [formatPrice(max)];
    } else {
      gridYs = [T, T + plotH / 2, T + plotH];
      gridLabels = [formatPrice(max), formatPrice(Math.round((max + min) / 2)), formatPrice(min)];
    }
    for (i = 0; i < gridYs.length; i++) {
      out.push('<line x1="' + L + '" y1="' + gridYs[i].toFixed(1) + '" x2="' + (L + plotW) + '" y2="' + gridYs[i].toFixed(1) + '" stroke="#e4e7ed" stroke-width="1" stroke-dasharray="3 3"></line>');
      out.push('<text x="' + (L - 6) + '" y="' + (gridYs[i] + 3.2).toFixed(1) + '" text-anchor="end" font-size="9.5" font-weight="600" fill="#667085">' + escapeHtml(gridLabels[i]) + '</text>');
    }

    if (n >= 2) {
      var poly = coords.map(function (c) { return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ');
      var base = (T + plotH).toFixed(1);
      var area = coords[0].x.toFixed(1) + ',' + base + ' ' + poly + ' ' + coords[n - 1].x.toFixed(1) + ',' + base;
      out.push('<polygon points="' + area + '" fill="url(#price-chart-fill)"></polygon>');
      out.push('<polyline points="' + poly + '" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></polyline>');
    }

    out.push('<line class="chart-guide" x1="0" y1="' + T + '" x2="0" y2="' + (T + plotH) + '" stroke="' + color + '" stroke-width="1" stroke-dasharray="2 3" opacity="0.45" visibility="hidden"></line>');

    var points = [];
    for (i = 0; i < n; i++) {
      var isLast = i === n - 1;
      var fullLabel = chartDateText(series[i], isLast);
      var tipText = (fullLabel ? fullLabel + ' · ' : '') + formatPrice(pts[i]);
      points.push({ x: coords[i].x, y: coords[i].y, label: tipText });
      out.push('<g class="chart-point" data-idx="' + i + '" tabindex="0" role="button" aria-label="' + escapeHtml(tipText) + '">'
        + '<circle class="chart-hit" cx="' + coords[i].x.toFixed(1) + '" cy="' + coords[i].y.toFixed(1) + '" r="14" fill="transparent"></circle>'
        + '<circle class="chart-dot" cx="' + coords[i].x.toFixed(1) + '" cy="' + coords[i].y.toFixed(1) + '" r="' + (n < 2 ? 5 : 4) + '" fill="' + color + '" stroke="#fff" stroke-width="1.6"></circle>'
        + '</g>');
    }
    out.push('<circle class="chart-active" cx="0" cy="0" r="6.5" fill="none" stroke="' + color + '" stroke-width="2" visibility="hidden"></circle>');

    /* X축 라벨 - 4개 이하면 전부, 많으면 처음·가운데·끝. 시간대별 보기는 모두 같은 날이면 시각(HH:MM)만 표시 */
    var sameDay = false;
    var tsSet = {};
    series.forEach(function (pt) { if (pt.ts) tsSet[pt.ts.slice(0, 10)] = true; });
    sameDay = Object.keys(tsSet).length === 1 && series.every(function (pt) { return !!pt.ts; });
    var labelIdx = [];
    if (n <= 4) {
      for (i = 0; i < n; i++) labelIdx.push(i);
    } else {
      labelIdx = [0, Math.floor((n - 1) / 2), n - 1];
    }
    for (i = 0; i < labelIdx.length; i++) {
      var li = labelIdx[i];
      var anchor = li === 0 ? 'start' : (li === n - 1 ? 'end' : 'middle');
      var lx = Math.max(L, Math.min(L + plotW, coords[li].x));
      out.push('<text x="' + lx.toFixed(1) + '" y="' + (h - 10) + '" text-anchor="' + anchor + '" font-size="9.5" font-weight="600" fill="#667085">' + escapeHtml(chartShortText(series[li], li === n - 1, sameDay)) + '</text>');
    }
    out.push('</svg>');
    return { html: out.join(''), points: points };
  }

  function selectChartPoint(idx) {
    var pts = priceSheet.points;
    if (!pts || !pts[idx] || !priceSheet.el) return;
    priceSheet.activeIdx = idx;
    var svg = priceSheet.el.querySelector('.price-chart-svg');
    if (!svg) return;
    var p = pts[idx];
    var active = svg.querySelector('.chart-active');
    if (active) {
      active.setAttribute('cx', p.x.toFixed(1));
      active.setAttribute('cy', p.y.toFixed(1));
      active.removeAttribute('visibility');
    }
    var guide = svg.querySelector('.chart-guide');
    if (guide) {
      guide.setAttribute('x1', p.x.toFixed(1));
      guide.setAttribute('x2', p.x.toFixed(1));
      guide.removeAttribute('visibility');
    }
    Array.prototype.forEach.call(svg.querySelectorAll('.chart-point'), function (g) {
      g.classList.toggle('is-active', Number(g.getAttribute('data-idx')) === idx);
    });
    var tip = priceSheet.el.querySelector('.chart-tip');
    if (tip) {
      tip.hidden = false;
      tip.textContent = p.label;
      var leftPct = Math.max(17, Math.min(83, (p.x / CHART_BOX.w) * 100));
      var topPct = (p.y / CHART_BOX.h) * 100;
      tip.style.left = leftPct + '%';
      if (topPct < 26) {
        tip.style.top = topPct + '%';
        tip.classList.add('below');
      } else {
        tip.style.top = topPct + '%';
        tip.classList.remove('below');
      }
    }
  }

  /** v13: 바텀시트 가격 위치 게이지 — 일별 관측 2점 이상(옵션 변동 제외) 상품만 */
  function renderPriceGauge(p, optionShift) {
    var box = $('price-sheet-gauge');
    if (!box) return;
    box.textContent = '';
    var g = pricePosition(p);
    if (!g || optionShift) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var tone = (g.flat || Math.abs(g.usualDiffPct) < 0.05) ? 'same' : (g.usualDiffPct > 0 ? 'good' : 'high');

    var head = document.createElement('div');
    head.className = 'price-gauge-head';
    var title = document.createElement('span');
    title.className = 'price-gauge-title';
    title.textContent = '현재 가격 위치';
    var diff = document.createElement('span');
    diff.className = 'price-gauge-diff ' + tone;
    diff.textContent = g.flat ? '관측 기간 내 가격 변동 없음' : usualDiffText(g.usualDiffPct);
    head.appendChild(title);
    head.appendChild(diff);
    box.appendChild(head);

    var track = document.createElement('div');
    track.className = 'price-gauge-track';
    track.setAttribute('role', 'img');
    var sinceShort = formatSinceShort(state.priceHistorySince);
    track.setAttribute('aria-label', '현재가 ' + formatPrice(g.current) + ' — 관측 최저 ' + formatPrice(g.min)
      + ', 관측 최고 ' + formatPrice(g.max) + ' 중 ' + Math.round(g.posPct) + '% 위치 · '
      + (g.flat ? '가격 변동 없음' : usualDiffText(g.usualDiffPct))
      + (sinceShort ? ' · ' + sinceShort + ' 관측 기준' : ''));
    var fill = document.createElement('span');
    fill.className = 'price-gauge-fill';
    fill.style.width = g.posPct + '%';
    var avgTick = document.createElement('span');
    avgTick.className = 'price-gauge-avg';
    avgTick.style.left = g.usualPosPct + '%';
    var dot = document.createElement('span');
    dot.className = 'price-gauge-dot ' + tone;
    dot.style.left = g.posPct + '%';
    track.appendChild(fill);
    track.appendChild(avgTick);
    track.appendChild(dot);
    box.appendChild(track);

    var ends = document.createElement('div');
    ends.className = 'price-gauge-ends';
    var low = document.createElement('span');
    low.appendChild(document.createTextNode('관측 최저 '));
    var lowV = document.createElement('strong');
    lowV.textContent = formatPrice(g.min);
    low.appendChild(lowV);
    var high = document.createElement('span');
    high.appendChild(document.createTextNode('관측 최고 '));
    var highV = document.createElement('strong');
    highV.textContent = formatPrice(g.max);
    high.appendChild(highV);
    ends.appendChild(low);
    ends.appendChild(high);
    box.appendChild(ends);

    // v20: 게이지가 어느 시점부터 모은 관측값 기준인지 한 줄로 보여 준다
    if (sinceShort) {
      var sinceEl = document.createElement('p');
      sinceEl.className = 'price-gauge-since';
      sinceEl.textContent = sinceShort + ' 관측 기준';
      box.appendChild(sinceEl);
    }

    var note = document.createElement('p');
    note.className = 'price-gauge-note';
    var posText = g.flat ? '' : (g.posPct <= 0 ? ' · 현재가 최저점' : (g.posPct >= 100 ? ' · 현재가 최고점' : ' · 현재가 관측 범위의 ' + Math.round(g.posPct) + '% 지점'));
    note.textContent = '일별 관측 ' + g.count + '회 기준 · 평소가 ' + formatPrice(g.usual) + posText;
    var methodNote = usualMethodText(g.usualMethod);
    if (methodNote) note.title = methodNote;
    box.appendChild(note);
  }

  function renderPriceSheet(p) {
    if (!priceSheet.el) return;
    var st = p._price || priceStats(p);
    var optionShift = isLikelyOptionShift(p);
    var dailySeries = modalPriceSeries(p);
    var intradaySeries = intradayPriceSeries(p);
    var hasIntraday = intradaySeries.length >= 2;
    if (!hasIntraday) priceSheet.view = 'daily';
    var view = (priceSheet.view === 'intraday' && hasIntraday) ? 'intraday' : 'daily';
    var series = view === 'intraday' ? intradaySeries : dailySeries;
    var direction = optionShift ? null : (st ? st.direction : null);
    var chart = series.length ? buildPriceChart(series, direction) : { html: '', points: [] };
    priceSheet.points = chart.points;
    priceSheet.activeIdx = -1;

    $('price-sheet-title').textContent = p.name || '상품';

    /* v11: 같은 이름 상품이면 ID 끝 4자리와 원문 카테고리로 구분해 준다 */
    var dupNote = $('price-sheet-dupnote');
    if (dupNote) {
      if (p._dupCount > 1) {
        dupNote.hidden = false;
        dupNote.textContent = '같은 이름 상품 ' + p._dupCount + '개 · 상품 ID 끝 ' + idTail(p.id)
          + (p.coupang_category ? ' · ' + p.coupang_category : '');
      } else {
        dupNote.hidden = true;
        dupNote.textContent = '';
      }
    }

    var thumb = $('price-sheet-thumb');
    thumb.textContent = '';
    if (p.image) {
      var img = document.createElement('img');
      img.src = thumbUrl(p.image);
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 52;
      img.height = 52;
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.addEventListener('error', function () { thumb.textContent = productEmoji(p); }, { once: true });
      thumb.appendChild(img);
    } else {
      thumb.textContent = productEmoji(p);
    }

    $('price-sheet-price').textContent = formatPrice(p.price);

    /* v21: 가격 표시 바로 아래 — 와우 할인가·쿠폰·카드 할인은 쿠팡에서 별도 적용된다는 안내 1줄 */
    var discountNote = $('price-sheet-discount-note');
    if (discountNote) discountNote.textContent = PRICE_DISCOUNT_NOTE;

    var badges = $('price-sheet-badges');
    badges.textContent = '';
    var stale = isStaleProduct(p); // v19: 7일 이상 미노출 상품 — 배지·안내를 붙이고 가격 추이 그래프·이력은 그대로 유지
    if (stale) {
      var sb = document.createElement('span');
      sb.className = 'price-sheet-badge stale';
      sb.textContent = '⏳ 최근 미노출 · 쿠팡에서 재고 확인';
      sb.title = STALE_MODAL_TIP;
      badges.appendChild(sb);
    }
    var change = priceChangeInfo(p);
    if (optionShift) {
      var ob = document.createElement('span');
      ob.className = 'price-sheet-badge option-shift';
      ob.textContent = '⚠️ 옵션 확인';
      ob.title = '수량·묶음이 바뀌어 가격이 크게 달라졌을 수 있어요';
      badges.appendChild(ob);
    } else if (change) {
      var cb = document.createElement('span');
      cb.className = 'price-sheet-badge ' + change.direction;
      cb.textContent = change.badge; // v20: '▼ 3.5% · 11,180원'
      cb.title = changeDetailTitle(change);
      badges.appendChild(cb);
    }
    if (allTimeLow(p)) {
      var lb = document.createElement('span');
      lb.className = 'price-sheet-badge lowest';
      var sinceShort = formatSinceShort(state.priceHistorySince);
      lb.textContent = sinceShort ? '🏆 관측 최저 (' + sinceShort + ')' : '🏆 관측 최저';
      lb.title = state.priceHistorySince
        ? state.priceHistorySince + '부터 관측된 가격 중 최저가'
        : '관측 이력 기준 최저가';
      badges.appendChild(lb);
    }

    var chartEl = $('price-sheet-chart');
    chartEl.textContent = '';
    if (chart.html) {
      chartEl.innerHTML = chart.html + '<div class="chart-tip" hidden></div>';
      Array.prototype.forEach.call(chartEl.querySelectorAll('.chart-point'), function (g) {
        var idx = Number(g.getAttribute('data-idx'));
        g.addEventListener('click', function (ev) { ev.stopPropagation(); selectChartPoint(idx); });
        g.addEventListener('mouseenter', function () { selectChartPoint(idx); });
        g.addEventListener('focus', function () { selectChartPoint(idx); });
        g.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectChartPoint(idx); }
        });
      });
    } else {
      var empty = document.createElement('p');
      empty.className = 'price-sheet-empty';
      empty.textContent = '가격 정보가 아직 없어요.';
      chartEl.appendChild(empty);
    }

    /* v11: 시간대별 이력이 2점 이상이면 일별 / 최근 시간대별 전환 토글을 보여 준다 */
    var toggle = $('price-sheet-viewtoggle');
    if (toggle) {
      toggle.hidden = !hasIntraday;
      Array.prototype.forEach.call(toggle.querySelectorAll('.ps-view-btn'), function (btn) {
        btn.setAttribute('aria-selected', btn.dataset.view === view ? 'true' : 'false');
      });
    }

    var note = $('price-sheet-note');
    var collecting = series.length < 2;
    note.hidden = !collecting;
    note.textContent = collecting ? '가격 기록을 모으는 중이에요 (하루 4회 자동 수집)' : '';

    var optTip = $('price-sheet-optiontip');
    if (optTip) optTip.hidden = !optionShift;

    // v19: 7일 이상 미노출 안내 1줄
    var staleTip = $('price-sheet-staletip');
    if (staleTip) staleTip.hidden = !stale;

    // v13: 가격 위치 게이지
    renderPriceGauge(p, optionShift);
    var sheetShare = $('price-sheet-share');
    if (sheetShare) {
      sheetShare.setAttribute('aria-label', (navigator.share ? '이 상품 공유하기' : '이 상품 링크 복사') + ' — ' + (p.name || ''));
    }

    var statsEl = $('price-sheet-stats');
    statsEl.textContent = '';
    if (series.length) {
      var vals = series.map(function (s) { return Number(s.p); });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      var total = vals.reduce(function (a, b) { return a + b; }, 0);
      /* v16: '평균가' → '평소가' — 일별 관측 기준(computeUsualPrice)의 극단값에 흔들리지 않는 기준 가격.
       *      일별 관측이 1개뿐이면 그 값을 그대로 보여 준다. */
      var dailyVals = dailySeries.map(function (s) { return Number(s.p); });
      var usualInfo = computeUsualPrice(dailyVals);
      var usualVal = usualInfo ? Math.round(usualInfo.usual) : Math.round(total / vals.length);
      var items = [
        ['최저가', formatPrice(lo), ''],
        ['평소가', formatPrice(usualVal), usualMethodText(usualInfo ? usualInfo.method : '')],
        ['최고가', formatPrice(hi), '']
      ];
      items.forEach(function (it) {
        var cell = document.createElement('div');
        cell.className = 'price-stat';
        if (it[2]) cell.title = it[2];
        var lab = document.createElement('span');
        lab.className = 'price-stat-label';
        lab.textContent = it[0];
        var val = document.createElement('strong');
        val.className = 'price-stat-value';
        val.textContent = it[1];
        cell.appendChild(lab);
        cell.appendChild(val);
        statsEl.appendChild(cell);
      });
    }

    var histTitle = $('price-sheet-hist-title');
    if (histTitle) histTitle.textContent = (view === 'intraday' ? '시간대별 기록' : '날짜별 기록') + (series.length ? ' (' + series.length + '회)' : '');

    var histEl = $('price-sheet-history');
    histEl.textContent = '';
    for (var i = series.length - 1; i >= 0; i--) {
      var pt = series[i];
      var li = document.createElement('li');
      li.className = 'price-hist-row';
      var date = document.createElement('span');
      date.className = 'price-hist-date';
      date.textContent = chartDateText(pt, i === series.length - 1) || '–';
      var valEl = document.createElement('strong');
      valEl.className = 'price-hist-price';
      valEl.textContent = formatPrice(pt.p);
      var delta = document.createElement('span');
      delta.className = 'price-hist-delta';
      if (i > 0) {
        var prevP = Number(series[i - 1].p);
        var diff = Number(pt.p) - prevP;
        if (diff === 0) {
          delta.classList.add('same');
          delta.textContent = '변동 없음';
        } else {
          var pct = prevP > 0 ? Math.abs(diff / prevP * 100).toFixed(1) : '0.0';
          delta.classList.add(diff < 0 ? 'down' : 'up');
          delta.textContent = (diff < 0 ? '▼ ' : '▲ ') + formatPrice(Math.abs(diff))
            + ' (' + (diff < 0 ? '-' : '+') + pct + '%)';
        }
      } else {
        delta.classList.add('same');
        delta.textContent = '첫 기록';
      }
      li.appendChild(date);
      li.appendChild(valEl);
      li.appendChild(delta);
      histEl.appendChild(li);
    }

    var cta = $('price-sheet-cta');
    cta.href = p.url || '#';
    cta.setAttribute('aria-label', '쿠팡에서 보기 — ' + (p.name || '') + ' (새 창)');
  }

  function openPriceSheet(id) {
    if (!priceSheet.el) return;
    var p = productById(id);
    if (!p) return;
    priceSheet.productId = String(id);
    priceSheet.lastFocus = document.activeElement;
    priceSheet.view = 'daily'; // v11: 열 때는 항상 일별 보기로 시작
    renderPriceSheet(p);
    priceSheet.el.hidden = false;
    priceSheet.open = true;
    document.body.classList.add('sheet-open');
    pushModalHistory('chart'); // v16: 모달 entry를 1회 쌓아 두어 뒤로가기로 모달만 닫히게 한다
    syncUrl(); // v13: 열린 상품을 ?pid= 로 주소에 남겨 새로고침·링크 공유를 연결
    if (priceSheet.panel) {
      try { priceSheet.panel.focus({ preventScroll: true }); } catch (e) { priceSheet.panel.focus(); }
    }
    // 가장 최근 기록을 기본 선택해 날짜·가격을 바로 보여 준다
    if (priceSheet.points.length) selectChartPoint(priceSheet.points.length - 1);
  }

  /** opts.fromHistory: 뒤로가기(popstate)로 닫히는 경우 — 이미 이전 entry로 이동했으므로 history.back()을 다시 부르지 않는다 */
  function closePriceSheet(opts) {
    if (!priceSheet.el || !priceSheet.open) return;
    var fromHistory = !!(opts && opts.fromHistory);
    priceSheet.el.hidden = true;
    priceSheet.open = false;
    priceSheet.productId = null;
    document.body.classList.remove('sheet-open');
    syncUrl(); // v13: 닫으면 주소에서 pid 제거
    var lf = priceSheet.lastFocus;
    priceSheet.lastFocus = null;
    if (lf && lf.focus) {
      try { lf.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    if (!fromHistory) releaseModalHistory(); // v16: ×·배경·Esc로 직접 닫으면 쌓아 둔 모달 entry 정리
  }

  function onPriceSheetKeydown(ev) {
    if (!priceSheet.open || !priceSheet.panel) return;
    if (ev.key === 'Escape' || ev.key === 'Esc') {
      ev.preventDefault();
      closePriceSheet();
      return;
    }
    if (ev.key !== 'Tab') return;
    var focusables = Array.prototype.filter.call(
      priceSheet.panel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      function (el) { return el.getClientRects().length > 0; }
    );
    if (!focusables.length) {
      ev.preventDefault();
      priceSheet.panel.focus();
      return;
    }
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    var active = document.activeElement;
    if (ev.shiftKey && (active === first || active === priceSheet.panel)) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && active === last) {
      ev.preventDefault();
      first.focus();
    }
  }

  function setupPriceSheet() {
    priceSheet.el = $('price-sheet');
    if (!priceSheet.el) return;
    priceSheet.panel = priceSheet.el.querySelector('.price-sheet-panel');
    var x = $('price-sheet-x');
    if (x) x.addEventListener('click', function () { closePriceSheet(); });
    Array.prototype.forEach.call(priceSheet.el.querySelectorAll('[data-price-close]'), function (node) {
      node.addEventListener('click', function () { closePriceSheet(); });
    });
    var cta = $('price-sheet-cta');
    if (cta) {
      cta.addEventListener('click', function () {
        if (priceSheet.productId) recordRecent(priceSheet.productId);
      });
    }
    /* v11: 일별 / 최근 시간대별 보기 전환 */
    Array.prototype.forEach.call(priceSheet.el.querySelectorAll('.ps-view-btn'), function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.dataset.view;
        if (v !== 'daily' && v !== 'intraday') return;
        if (priceSheet.view === v) return;
        priceSheet.view = v;
        if (priceSheet.productId) {
          renderPriceSheet(productById(priceSheet.productId));
          if (priceSheet.points.length) selectChartPoint(priceSheet.points.length - 1);
        }
      });
    });
    /* v13: 바텀시트 공유 버튼 — Web Share API 지원 여부에 맞춰 라벨 */
    var shareBtn = $('price-sheet-share');
    if (shareBtn) {
      var shareLabel = navigator.share ? '🔗 공유' : '🔗 링크 복사';
      shareBtn.textContent = shareLabel;
      shareBtn.addEventListener('click', function () {
        if (priceSheet.productId) shareProduct(priceSheet.productId);
      });
    }
    document.addEventListener('keydown', onPriceSheetKeydown);
  }

  /* ───────────────────────── 필터/렌더 ───────────────────────── */

  /** 가격 내림 모드 아래에 ‘가격 이력 수집 중’ 상품 수를 정직하게 표시한다. */
  function renderCollectingNote(tokenCount) {
    if (!els.collecting) return;
    var show = state.mode === 'drops' && !tokenCount;
    els.collecting.hidden = !show;
    if (!show) return;
    var total = countVisibleAll(); // v19: 7일 이상 미노출 상품은 기본 목록에서 숨기므로 제외
    var comparable = countComparable();
    var collecting = total - comparable;
    els.collectingTitle.textContent = '📈 가격 이력 수집 중 ' + collecting + '개';
    els.collectingDesc.textContent = '관측 이력이 1개뿐이라 아직 비교할 수 없습니다. 하루 1번 가격을 기록해 다음 수집부터 비교합니다. (비교 가능 ' + comparable + '개)';
  }

  /** v12: 변동 탭 결과 줄에 함께 보여 줄 오른 상품 개수 (현재 검색·카테고리·로켓·찜 필터 반영) */
  function currentUpCount() {
    return computeDropsUp().length;
  }

  function describeResult(count, tokens) {
    var extra = state.rocketOnly ? ' (로켓배송만)' : '';
    if (tokens.length) {
      var dirNote = (state.mode === 'drops' && state.dropsDir !== 'all')
        ? (state.dropsDir === 'down' ? ' · 내림만' : ' · 오름만') : '';
      return '‘' + state.query.trim() + '’ 검색 결과 ' + count + '개' + extra + (state.wishOnly ? ' · ❤️ 찜' : '') + dirNote;
    }
    if (state.mode === 'drops' && state.dropsDir !== 'all') {
      var dirWord = state.dropsDir === 'up' ? '가격 오른 상품' : '가격 내린 상품';
      return (state.wishOnly ? '❤️ 찜한 상품 중 ' : '') + dirWord + ' ' + count + '개' + extra;
    }
    if (state.wishOnly) {
      if (state.mode === 'drops') {
        var wUp = currentUpCount();
        return '❤️ 찜한 상품 중 가격 변동 ' + (count + wUp) + '개 (내림 ' + count + ' · 오름 ' + wUp + ')' + extra;
      }
      return '❤️ 찜한 상품 ' + count + '개' + extra;
    }
    if (state.mode === 'goldbox') return '골드박스 특가 ' + count + '개' + extra;
    if (state.mode === 'drops') {
      var up = currentUpCount();
      return '가격 변동 상품 ' + (count + up) + '개 (내림 ' + count + ' · 오름 ' + up + ')' + extra;
    }
    if (state.mode === 'best') {
      if (state.category !== 'all') {
        return (state.categoryLabels[state.category] || state.category) + ' 베스트 랭킹 ' + count + '개' + extra;
      }
      return '전체 베스트 랭킹 ' + count + '개' + extra;
    }
    if (state.category !== 'all') {
      return (state.categoryLabels[state.category] || state.category) + ' 상품 ' + count + '개' + extra;
    }
    return '전체 ' + count + '개 상품' + extra;
  }

  /* ───────────────────────── v6: 뷰페이저 슬라이드 (4개 모드 패널) ───────────────────────── */

  var slides = {}; // mode -> { slide, grid, empty, emptyTitle, emptyDesc, key, count }

  function collectSlides() {
    Array.prototype.forEach.call(document.querySelectorAll('#pager-track .pager-slide'), function (slide) {
      var m = slide.dataset.mode;
      if (MODES.indexOf(m) === -1) return;
      var grid = slide.querySelector('.product-grid');
      slides[m] = {
        slide: slide,
        grid: grid,
        empty: slide.querySelector('.empty-state'),
        emptyTitle: slide.querySelector('.empty-title'),
        emptyDesc: slide.querySelector('.empty-desc'),
        key: null,
        count: 0,
        main: createPager('main:' + m, grid, m) // v17: 슬라이드 메인 목록 배치 렌더
      };
    });
  }

  /* ───────────────────────── v17: 배치 렌더링(무한 스크롤 + 더보기) ───────────────────────── */

  var pagerOrder = [];          // v17: 모든 배치 렌더 그리드(슬라이드 메인 + 변동 탭 오름·옵션 섹션)
  var dropsUpPager = null;      // v17: 변동 탭 '가격 오른 상품' 섹션
  var dropsOptPager = null;     // v17: 변동 탭 '옵션·수량 변동 확인 필요' 섹션
  var SENTINEL_IO = { observer: null };

  /** v17: 목록 하단 센티널 관찰자 싱글턴(미지원 브라우저면 false → 더보기 버튼만 동작) */
  function sentinelObserver() {
    if (SENTINEL_IO.observer !== null) return SENTINEL_IO.observer;
    if (typeof IntersectionObserver !== 'function') {
      SENTINEL_IO.observer = false;
      return false;
    }
    SENTINEL_IO.observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var p = entry.target.__pager;
        if (!p || p.mode !== state.mode || p.sentinel.hidden) return;
        loadMorePager(p);
      });
    }, { rootMargin: SENTINEL_MARGIN });
    return SENTINEL_IO.observer;
  }

  /** v17: 그리드 바로 뒤에 센티널(1px)과 상태 줄·'더보기' 버튼을 만든다 */
  function createPager(id, grid, mode) {
    var pager = {
      id: id, grid: grid, mode: mode,
      list: [], rendered: 0, limit: PAGE_SIZE,
      sentinel: null, foot: null, status: null, btn: null
    };
    if (!grid || !grid.parentNode) return pager;
    var sentinel = document.createElement('div');
    sentinel.className = 'load-more-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');
    sentinel.hidden = true;
    sentinel.__pager = pager;

    var foot = document.createElement('div');
    foot.className = 'load-more';
    foot.hidden = true;
    var status = document.createElement('span');
    status.className = 'load-more-status';
    status.setAttribute('aria-live', 'polite');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'load-more-btn';
    btn.hidden = true;
    btn.addEventListener('click', function () { loadMorePager(pager); });
    foot.appendChild(status);
    foot.appendChild(btn);

    grid.parentNode.insertBefore(sentinel, grid.nextSibling);
    grid.parentNode.insertBefore(foot, sentinel.nextSibling);

    pager.sentinel = sentinel;
    pager.foot = foot;
    pager.status = status;
    pager.btn = btn;
    pagerOrder.push(pager);
    return pager;
  }

  /** v17: 새로 붙인 카드의 data-src 이미지만 지연 로드 관찰에 더한다(기존 카드 관찰은 유지) */
  function armCardImages(cards) {
    if (!cards || !cards.length) return;
    var ob = lazyImgObserver();
    for (var i = 0; i < cards.length; i++) {
      var imgs = cards[i].querySelectorAll('img[data-src]');
      for (var j = 0; j < imgs.length; j++) {
        var img = imgs[j];
        if (img.dataset.loading === '1') continue;
        if (!ob) loadLazyImg(img);
        else ob.observe(img);
      }
    }
  }

  /** v17: pager.limit까지 남은 카드를 기존 카드 DOM 뒤에 이어 붙인다(전체 재렌더 없음) */
  function appendPagerBatch(pager, arm) {
    if (!pager || !pager.grid) return 0;
    var target = Math.min(pager.list.length, pager.limit);
    if (target <= pager.rendered) return 0;
    var frag = document.createDocumentFragment();
    var added = [];
    for (var i = pager.rendered; i < target; i++) {
      var card = createCard(pager.list[i], pager.mode);
      added.push(card);
      frag.appendChild(card);
    }
    pager.grid.appendChild(frag);
    pager.rendered = target;
    if (arm) armCardImages(added);
    return added.length;
  }

  /** v17: 목록을 처음부터 다시 그리되 첫 배치(48개)만 붙인다 */
  function resetPager(pager, list) {
    if (!pager) return;
    pager.list = list || [];
    pager.rendered = 0;
    pager.limit = PAGE_SIZE;
    if (pager.grid) pager.grid.textContent = '';
    appendPagerBatch(pager, pager.mode === state.mode);
    updatePagerUi(pager);
  }

  /** v17: '더보기' 버튼·센티널·상태 문구 갱신 (48개 이하 목록은 센티널·버튼 없이 전부 표시) */
  function updatePagerUi(pager) {
    if (!pager || !pager.foot) return;
    var total = pager.list.length;
    var shown = pager.rendered;
    var more = total - shown;
    if (total <= PAGE_SIZE) {
      pager.foot.hidden = true;
      pager.btn.hidden = true;
      pager.sentinel.hidden = true;
      unobserveSentinel(pager);
      return;
    }
    pager.foot.hidden = false;
    pager.status.textContent = more > 0 ? (total + '개 중 ' + shown + '개 표시') : '모든 상품을 표시했습니다.';
    if (more > 0) {
      pager.btn.hidden = false;
      pager.btn.textContent = '더보기 (' + more + '개 남음)';
      pager.btn.setAttribute('aria-label', '더보기 — 남은 ' + more + '개 중 ' + Math.min(PAGE_SIZE, more) + '개 더 보기');
      pager.sentinel.hidden = false;
      observeSentinel(pager);
    } else {
      pager.btn.hidden = true;
      pager.btn.textContent = '';
      pager.sentinel.hidden = true;
      unobserveSentinel(pager);
    }
  }

  function observeSentinel(pager) {
    if (!pager || !pager.sentinel || pager.mode !== state.mode) return;
    var ob = sentinelObserver();
    if (ob) ob.observe(pager.sentinel);
  }

  function unobserveSentinel(pager) {
    if (!pager || !pager.sentinel) return;
    var ob = SENTINEL_IO.observer;
    if (ob) ob.unobserve(pager.sentinel);
  }

  /** v17: 활성 슬라이드의 센티널만 관찰한다(다른 탭·숨김 센티널은 해제) */
  function armSentinelObservers(mode) {
    var ob = sentinelObserver();
    if (!ob) return;
    for (var i = 0; i < pagerOrder.length; i++) {
      var p = pagerOrder[i];
      if (!p.sentinel) continue;
      if (p.mode === mode && !p.sentinel.hidden) ob.observe(p.sentinel);
      else ob.unobserve(p.sentinel);
    }
  }

  /** v17: 48개씩 추가 렌더 (더보기 버튼 클릭 · 센티널 진입 공용) */
  function loadMorePager(pager) {
    if (!pager || !pager.grid) return false;
    if (pager.rendered >= pager.list.length) { updatePagerUi(pager); return false; }
    pager.limit = pager.rendered + PAGE_SIZE;
    var added = appendPagerBatch(pager, pager.mode === state.mode);
    updatePagerUi(pager);
    if (pager.mode === state.mode) {
      syncViewportHeight();
      // v17: 화면이 아주 길거나 짧은 목록이라 센티널이 여전히 가까우면 다음 프레임에 이어서 채운다
      window.requestAnimationFrame(function () { recheckSentinel(pager); });
    }
    return added > 0;
  }

  function recheckSentinel(pager) {
    if (!pager || !pager.sentinel || pager.sentinel.hidden) return;
    if (pager.mode !== state.mode || pager.rendered >= pager.list.length) return;
    if (pager.sentinel.getBoundingClientRect().top < window.innerHeight + 500) loadMorePager(pager);
  }

  /** 슬라이드 안에서 적용할 카테고리 — 카테고리 칩은 현재 활성 모드에만 반영된다 */
  function modeCategory(mode) {
    return (mode === state.mode) ? state.category : 'all';
  }

  /** v11: 정규화 카테고리(pcat)도 현재 활성 모드에만 반영한다 */
  function modePcat(mode) {
    return (mode === state.mode) ? state.pcat : 'all';
  }

  /** 이 슬라이드가 어떤 필터 조합으로 그려졌는지 비교하는 키 */
  function slideKey(mode) {
    return [state.query, state.rocketOnly ? '1' : '0', state.sort, modeCategory(mode), modePcat(mode),
      state.wishOnly ? 'w1' : 'w0', state.wishOnly ? state.wishlist.join(',') : '',
      state.price, mode === 'drops' ? state.dropsDir : ''].join('|');
  }

  /** 한 모드의 상품 목록을 필터·정렬한다 */
  function computeList(mode) {
    var category = modeCategory(mode);
    if (mode === 'drops') {
      // v13: 변동 탭 — 기본(전체)은 가격 내린 상품을 메인에 두고 아래에 오른 상품 섹션을 붙인다.
      //      '내림만'은 내린 상품만, '오름만'은 오른 상품을 메인 목록으로 보여 준다.
      if (state.dropsDir === 'up') return computeDropsUp();
      return computeDropsDown();
    }
    var filtered = filterProducts(state.products, {
      mode: mode,
      query: state.query,
      category: category,
      pcat: modePcat(mode),
      rocketOnly: state.rocketOnly,
      price: state.price,
      includeStale: state.wishOnly // v19: 찜 보기에서는 7일 이상 미노출 상품도 배지와 함께 표시(검색어는 filterProducts가 자동 포함)
    });
    if (state.wishOnly) {
      filtered = filtered.filter(function (p) { return isWished(p.id); });
    }
    return sortProducts(filtered, state.sort, { mode: mode, category: category });
  }

  /** v13: 가격 내린 상품 목록 (변동 탭 메인 · 내림만 필터용) */
  function computeDropsDown() {
    var tokens = tokenize(state.query);
    var showStale = tokens.length > 0 || state.wishOnly; // v19: 검색·찜 보기에서는 최근 미노출 상품도 표시
    var list = state.products.filter(function (p) {
      if (!showStale && isStaleProduct(p)) return false; // v19
      if (!(p._price && p._price.direction === 'down')) return false;
      if (isLikelyOptionShift(p)) return false;
      if (!matchesPriceRange(p, state.price)) return false;
      if (state.pcat !== 'all' && String(p.category || '') !== state.pcat) return false;
      if (state.rocketOnly && !p.is_rocket) return false;
      if (state.wishOnly && !isWished(p.id)) return false;
      for (var i = 0; i < tokens.length; i++) {
        if (p._hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
    return sortProducts(list, state.sort, { mode: 'drops', category: 'all' });
  }

  /** v7: 내림 탭 보완 — 가격 오른 상품 목록. 검색·로켓·찜 필터를 함께 적용한다 */
  function computeDropsUp() {
    var tokens = tokenize(state.query);
    var showStale = tokens.length > 0 || state.wishOnly; // v19: 검색·찜 보기에서는 최근 미노출 상품도 표시
    var list = state.products.filter(function (p) {
      if (!showStale && isStaleProduct(p)) return false; // v19
      if (!(p._price && p._price.direction === 'up')) return false;
      if (isLikelyOptionShift(p)) return false; // v10: 옵션·수량 변동 의심 상품은 별도 섹션으로 분리
      if (!matchesPriceRange(p, state.price)) return false; // v13
      if (state.pcat !== 'all' && String(p.category || '') !== state.pcat) return false; // v11
      if (state.rocketOnly && !p.is_rocket) return false;
      if (state.wishOnly && !isWished(p.id)) return false;
      for (var i = 0; i < tokens.length; i++) {
        if (p._hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
    // v16: 가격 오른 상품 섹션도 변동 탭에서 고른 정렬 기준을 그대로 적용한다
    return sortDropsItems(list, state.sort);
  }

  /** v10: 옵션·수량 변동 확인 필요 목록 — ±40% 이상 급변·이미지 변경 상품. 검색·로켓·찜 필터를 함께 적용한다 */
  function computeOptionShifts() {
    var tokens = tokenize(state.query);
    var showStale = tokens.length > 0 || state.wishOnly; // v19: 검색·찜 보기에서는 최근 미노출 상품도 표시
    var list = state.products.filter(function (p) {
      if (!showStale && isStaleProduct(p)) return false; // v19
      if (!isLikelyOptionShift(p)) return false;
      if (!matchesPriceRange(p, state.price)) return false; // v13
      if (state.pcat !== 'all' && String(p.category || '') !== state.pcat) return false; // v11
      if (state.rocketOnly && !p.is_rocket) return false;
      if (state.wishOnly && !isWished(p.id)) return false;
      for (var i = 0; i < tokens.length; i++) {
        if (p._hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
    // v16: 옵션·수량 변동 확인 섹션도 변동 탭에서 고른 정렬 기준을 따른다(게이지 없는 상품은 usual_diff에서 뒤로)
    return sortDropsItems(list, state.sort);
  }

  function renderOptionShifts() {
    if (!els.dropsOpt || !els.dropsOptGrid) return 0;
    var items = computeOptionShifts();
    els.dropsOpt.hidden = items.length === 0;
    if (els.dropsOptCount) els.dropsOptCount.textContent = String(items.length);
    resetPager(dropsOptPager, items); // v17: 첫 48개 배치 (+더보기)
    return items.length;
  }

  function renderDropsUp(downList) {
    if (!els.dropsUp || !els.dropsUpGrid) return 0;
    var ups = computeDropsUp();
    els.dropsUp.hidden = ups.length === 0;
    if (els.dropsUpCount) els.dropsUpCount.textContent = String(ups.length);
    if (els.dropsDownCount) els.dropsDownCount.textContent = String(downList.length);
    resetPager(dropsUpPager, ups); // v17: 첫 48개 배치 (+더보기)
    return ups.length;
  }

  /** v13: 변동 탭 방향 필터(전체/내림만/오름만) 선택·개수·소제목 갱신 */
  function updateDropsDirTabs(dir, downLen, upLen) {
    if (els.dropsDirCountAll) els.dropsDirCountAll.textContent = String(downLen + upLen);
    if (els.dropsDirCountDown) els.dropsDirCountDown.textContent = String(downLen);
    if (els.dropsDirCountUp) els.dropsDirCountUp.textContent = String(upLen);
    if (els.dropsDownLabel) els.dropsDownLabel.textContent = dir === 'up' ? '🏷️ 가격 오른 상품' : '🏷️ 가격 내린 상품';
    Array.prototype.forEach.call(document.querySelectorAll('#drops-dir-tabs .drops-dir-btn'), function (btn) {
      var on = btn.dataset.dir === dir;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
    });
  }

  /** 한 슬라이드의 카드 목록을 새로 그린다. 백그라운드 슬라이드에도 각자의 모드로 카드를 만든다. */
  function renderSlide(mode) {
    var s = slides[mode];
    if (!s) return 0;
    var list = computeList(mode);
    resetPager(s.main, list); // v17: 첫 48개만 먼저 그린다(결과 개수는 전체 list.length 그대로)
    s.empty.hidden = list.length > 0;
    if (s.emptyTitle) s.emptyTitle.textContent = '조건에 맞는 상품이 없습니다';
    if (s.emptyDesc) s.emptyDesc.textContent = '다른 검색어를 입력하거나, 카테고리를 ‘전체’로 바꿔 보세요.';
    if (mode === 'drops') {
      var dir = state.dropsDir;
      var downLen = dir === 'up' ? computeDropsDown().length : list.length;
      var upLen = computeDropsUp().length;
      updateDropsDirTabs(dir, downLen, upLen);
      if (els.dropsDownCount) els.dropsDownCount.textContent = String(dir === 'up' ? upLen : downLen);
      if (dir === 'all') {
        var upCount = renderDropsUp(list);
        var optCount = renderOptionShifts();
        if (list.length === 0 && (upCount > 0 || optCount > 0) && !tokenize(state.query).length) {
          if (s.emptyTitle) s.emptyTitle.textContent = '지금은 가격이 내린 상품이 없습니다';
          if (s.emptyDesc) s.emptyDesc.textContent = optCount > 0
            ? '아래 ‘⚠️ 옵션·수량 변동 확인 필요’와 ‘가격 오른 상품’에서 확인해 보세요.'
            : '아래 ‘가격 오른 상품’에서 확인해 보세요.';
        }
      } else {
        // v13: 방향 필터 중에는 반대 방향·옵션 변동 섹션을 숨기고 메인 목록만 보여 준다
        if (els.dropsUp) els.dropsUp.hidden = true;
        resetPager(dropsUpPager, []); // v17: 숨긴 섹션의 배치·더보기 상태도 비운다
        if (els.dropsUpCount) els.dropsUpCount.textContent = String(upLen);
        if (els.dropsOpt) els.dropsOpt.hidden = true;
        resetPager(dropsOptPager, []);
        if (els.dropsOptCount) els.dropsOptCount.textContent = String(computeOptionShifts().length);
        if (list.length === 0) {
          if (s.emptyTitle) s.emptyTitle.textContent = dir === 'up' ? '조건에 맞는 가격 오른 상품이 없습니다' : '조건에 맞는 가격 내린 상품이 없습니다';
          if (s.emptyDesc) s.emptyDesc.textContent = dir === 'up'
            ? '‘전체’로 바꾸면 내림·오름 상품을 함께 볼 수 있어요.'
            : '‘전체’나 ‘오름만’에서 다른 변동 상품을 확인해 보세요.';
        }
      }
    }
    s.key = slideKey(mode);
    s.count = list.length;
    if (mode === state.mode) {
      armSlideImages(s.slide); // v11: 활성 슬라이드만 이미지 지연 로드 시작
      armSentinelObservers(mode); // v17: 활성 슬라이드의 하단 센티널만 관찰
    }
    return list.length;
  }

  /** 슬라이드 내용이 현재 필터 상태와 다르면 다시 그린다(드래그 직전·전환 직전에 호출) */
  function ensureSlideFresh(mode) {
    var s = slides[mode];
    if (!s) return;
    if (s.key !== slideKey(mode)) renderSlide(mode);
  }

  /** 기존 DOM 호환: 활성 슬라이드의 그리드/빈 상태에만 기존 id(#product-grid, #empty-state)를 붙인다 */
  function syncLegacyIds(mode) {
    var active = slides[mode];
    if (!active) return;
    MODES.forEach(function (m) {
      var s = slides[m];
      if (!s) return;
      var btn = s.empty ? s.empty.querySelector('.btn-outline') : null;
      if (s === active) {
        s.grid.id = 'product-grid';
        s.empty.id = 'empty-state';
        if (btn) btn.id = 'reset-filters';
      } else {
        if (s.grid.id === 'product-grid') s.grid.removeAttribute('id');
        if (s.empty.id === 'empty-state') s.empty.removeAttribute('id');
        if (btn && btn.id === 'reset-filters') btn.removeAttribute('id');
      }
    });
    els.grid = active.grid;
    els.empty = active.empty;
    els.reset = active.empty ? active.empty.querySelector('.btn-outline') : null;
  }

  /** 활성 슬라이드만 content-visibility:visible · inert 해제, 나머지는 건너뛰기(스크린리더/탭 이동 제외) */
  function markActiveSlide(mode) {
    MODES.forEach(function (m) {
      var s = slides[m];
      if (!s) return;
      var on = (m === mode);
      s.slide.classList.toggle('is-active', on);
      s.slide.setAttribute('aria-hidden', on ? 'false' : 'true');
      if ('inert' in s.slide) s.slide.inert = !on;
    });
    // v11: 활성 슬라이드의 이미지만 관찰(비활성 슬라이드 이미지는 요청하지 않는다)
    if (slides[mode]) armSlideImages(slides[mode].slide);
    armSentinelObservers(mode); // v17: 활성 슬라이드의 하단 센티널만 관찰
  }

  /** 뷰포트 높이를 지금 보이는 슬라이드 높이에 맞춘다(안 보이는 긴 슬라이드가 페이지 높이를 늘리지 않게) */
  function syncViewportHeight() {
    if (!els.pagerViewport) return;
    var s = slides[state.mode];
    if (!s) return;
    var h = Math.ceil(s.slide.getBoundingClientRect().height);
    if (h > 0) els.pagerViewport.style.height = h + 'px';
  }

  var slideRefreshTimer = 0;

  /** 활성 슬라이드 밖의 슬라이드들을 조금씩 나눠 미리 최신 상태로 맞춰 둔다(스와이프 즉시 표시용) */
  function scheduleSlideRefresh(delay) {
    window.clearTimeout(slideRefreshTimer);
    slideRefreshTimer = window.setTimeout(refreshQueuedSlides, (delay === undefined) ? 250 : delay);
  }

  function refreshQueuedSlides() {
    var pending = MODES.filter(function (m) {
      return slides[m] && m !== state.mode && slides[m].key !== slideKey(m);
    });
    if (!pending.length) return;
    // 현재 슬라이드의 양옆을 먼저
    pending.sort(function (a, b) {
      return Math.abs(MODES.indexOf(a) - pager.idx) - Math.abs(MODES.indexOf(b) - pager.idx);
    });
    renderSlide(pending[0]);
    if (pending.length > 1) scheduleSlideRefresh(70);
  }

  function applyFilters() {
    if (!state.loaded) return;

    renderSlide(state.mode);
    var s = slides[state.mode];
    var count = s ? s.count : 0;
    var tokens = tokenize(state.query);

    els.results.setAttribute('aria-busy', 'false');
    syncLegacyIds(state.mode);
    renderPcatTabs();
    renderPriceTabs();
    renderRecentQueries();
    els.count.textContent = describeResult(count, tokens);
    refreshWishUi();
    updateQuickChips();
    renderCollectingNote(tokens.length);
    syncViewportHeight();
    scheduleSlideRefresh(250);
  }

  function syncUrl() {
    try {
      var sp = new URLSearchParams();
      if (state.mode !== 'goldbox') sp.set('mode', state.mode);
      if (state.query.trim()) sp.set('q', state.query.trim());
      if (state.category !== 'all') sp.set('cat', state.category);
      if (state.pcat !== 'all') sp.set('pcat', state.pcat);
      // v16: 탭별 기본 정렬(변동=내림률 큰 순 · 그 외=랭킹순)일 때만 주소에서 생략
      if (state.sort !== defaultSortFor(state.mode)) sp.set('sort', state.sort);
      if (state.rocketOnly) sp.set('rocket', '1');
      if (state.wishOnly) sp.set('wish', '1');
      if (state.price !== 'all') sp.set('price', state.price); // v13
      if (state.mode === 'drops' && state.dropsDir !== 'all') sp.set('dir', state.dropsDir); // v13
      if (priceSheet.open && priceSheet.productId) sp.set('pid', priceSheet.productId); // v13
      var qs = sp.toString();
      var base = location.pathname || '/';
      // v16: 현재 history entry의 state(가드·모달 state)를 보존한 채로 주소만 바꾼다
      history.replaceState(history.state, '', qs ? base + '?' + qs : base);
    } catch (e) { /* file:// 등에서 history 접근이 막히면 무시 */ }
  }

  function readUrlState() {
    try {
      var sp = new URLSearchParams(location.search);
      var mode = sp.get('mode');
      if (mode && MODES.indexOf(mode) !== -1) state.mode = mode;
      var q = sp.get('q');
      if (q) state.query = q;
      var cat = sp.get('cat');
      if (cat) state.category = cat;
      var pcat = sp.get('pcat');
      if (pcat) state.pcat = pcat;
      // v16: 현재 탭에 없는 정렬값(예: 변동 밖에서 ?sort=drop_won)이면 안전하게 기본값으로 폴백
      var sort = sp.get('sort');
      if (sort && isValidSortFor(state.mode, sort)) state.sort = sort;
      else state.sort = defaultSortFor(state.mode);
      if (sp.get('rocket') === '1') state.rocketOnly = true;
      if (sp.get('wish') === '1') state.wishOnly = true;
      var price = sp.get('price'); // v13
      if (price && priceRangeOf(price).id === price) state.price = price;
      var dir = sp.get('dir'); // v13
      if (dir === 'down' || dir === 'up') state.dropsDir = dir;
      var pid = sp.get('pid'); // v13: 공유 상품 딥링크
      if (pid) state.pid = String(pid).trim();
    } catch (e) { /* ignore */ }
  }

  function validCategoryForMode(mode, cat) {
    if (mode === 'goldbox' || mode === 'drops') return 'all';
    if (mode === 'best') {
      if (cat === 'all') return 'all';
      var ids = state.bestCategories.map(function (c) { return String(c.id); });
      return ids.indexOf(cat) !== -1 ? cat : 'all';
    }
    if (cat === 'all' || cat === 'goldbox' || cat === 'best') return cat;
    var bestIds = state.bestCategories.map(function (c) { return String(c.id); });
    var kwIds = state.categories.map(function (c) { return String(c.id); });
    return (bestIds.indexOf(cat) !== -1 || kwIds.indexOf(cat) !== -1) ? cat : 'all';
  }

  /** 모드 전환: 상단 탭·상태·슬라이드·트랙 위치를 함께 맞춘다(탭 클릭·스와이프·검색 자동 전환 공용) */
  function setMode(mode, opts) {
    if (MODES.indexOf(mode) === -1 || state.mode === mode) return;
    var o = opts || {};
    var prevMode = state.mode;
    state.mode = mode;
    state.category = 'all';
    state.pcat = 'all';
    state.dropsDir = 'all'; // v13: 모드 전환 시 방향 필터 초기화
    // v16: 탭마다 정렬 옵션이 다르다 — 변동 탭에 들어올 때 이전 탭의 기본 정렬(랭킹순)이면
    //      변동 탭 기본값(내림률 큰 순)으로, 나갈 때 변동 전용 정렬이면 랭킹순으로 안전하게 폴백
    if (mode === 'drops') {
      if (prevMode !== 'drops' && state.sort === defaultSortFor(prevMode)) state.sort = defaultSortFor('drops');
      if (!isValidSortFor('drops', state.sort)) state.sort = defaultSortFor('drops');
    } else if (!isValidSortFor(mode, state.sort)) {
      state.sort = defaultSortFor(mode);
    }
    pager.idx = MODES.indexOf(mode);
    syncUrl();
    renderModeTabs();
    renderTabs();
    renderModeInfo();
    markActiveSlide(mode);
    syncLegacyIds(mode);
    if (o.animate === false) {
      cancelPagerAnim();
      if (els.pagerTrack) els.pagerTrack.style.transform = pagerTransform(pager.idx, 0);
    } else {
      animatePagerTo(pager.idx);
    }
    applyFilters(); // 활성 슬라이드 렌더 + 개수/정보 칩 + 뷰포트 높이
    if (o.source === 'swipe') scrollModeTabsIntoView();
  }

  /* ───────────────────────── v6: 1:1 실시간 가로 캐러셀(뷰페이저) ───────────────────────── */

  var PAGER_SNAP_MS = 280;         // 스냅 애니메이션 시간
  var PAGER_DIST_RATIO = 0.22;     // 뷰포트 폭 대비 이 비율 이상 끌면 인접 슬라이드로 스냅
  var PAGER_FLICK_V = 0.35;        // 빠른 플릭 판정 속도 (px/ms)
  var PAGER_FLICK_MIN = 30;        // 플릭으로 인정할 최소 이동 거리 (px)
  var PAGER_AXIS_MIN = 8;          // 가로/세로 축 판정 최소 이동 (px)
  var PAGER_CLICK_GUARD_MS = 350;  // 드래그 직후 링크 클릭 차단 시간 (ms)
  var PAGER_CLICK_MIN = 10;        // 이만큼(px) 이상 끌었을 때만 클릭 차단
  var PAGER_EDGE_RUBBER = 0.25;    // 양끝 러버밴드 감쇠
  var PAGER_SAMPLE_WINDOW = 150;   // 속도 계산용 최근 이동 표본 창 (ms)

  var pager = {
    idx: 0,
    width: 0,
    animTimer: 0,
    suppressClickUntil: 0,
    displaced: false,
    drag: null
  };

  var PAGER_BLOCKED_SELECTOR = 'input, select, textarea, button, .tabs, #category-tabs, .mode-switch, .search-row, .quick-chips, .recent-bar, .wish-alert-wrap, .list-bar, .controls, .seo-foot, .load-more';

  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  /** 트랙을 idx번째 슬라이드 위치로: translate3d(calc(-idx*100% + dx px), 0, 0) */
  function pagerTransform(idx, dx) {
    var pct = -(idx * 100);
    if (!dx) return 'translate3d(' + pct + '%, 0, 0)';
    return 'translate3d(calc(' + pct + '% ' + (dx > 0 ? '+' : '-') + ' ' + Math.abs(dx).toFixed(1) + 'px), 0, 0)';
  }

  /** 입력창·버튼·가로 스크롤 영역 등 캐러셀 드래그에서 제외할 터치인지(내부 터치 오작동 방지) */
  function isPagerBlocked(target) {
    var node = (target && target.nodeType === 1) ? target : (target && target.parentElement);
    if (!node || !els.pagerViewport || !els.pagerViewport.contains(node)) return true;
    if (node.closest && node.closest(PAGER_BLOCKED_SELECTOR)) return true;
    for (var el = node; el && el !== els.pagerViewport; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2) {
        var ox = '';
        try { ox = window.getComputedStyle(el).overflowX; } catch (e) { /* ignore */ }
        if (ox === 'auto' || ox === 'scroll') return true;
      }
    }
    return false;
  }

  function cancelPagerAnim() {
    if (!els.pagerTrack) return;
    window.clearTimeout(pager.animTimer);
    els.pagerTrack.classList.remove('pager-anim');
  }

  /** 손가락 이동량 dx를 그대로 트랙에 반영. 양끝에서는 러버밴드 감쇠(dx * 0.25) */
  function applyPagerDrag(dx) {
    if (!els.pagerTrack) return;
    var idx = pager.idx;
    var eff = dx;
    if ((idx === 0 && dx > 0) || (idx === MODES.length - 1 && dx < 0)) {
      eff = dx * PAGER_EDGE_RUBBER;
    }
    pager.displaced = eff !== 0;
    els.pagerTrack.style.transform = pagerTransform(idx, eff);
  }

  function animatePagerTo(idx) {
    if (!els.pagerTrack) return;
    window.clearTimeout(pager.animTimer);
    void els.pagerTrack.offsetWidth; // 같은 프레임에 클래스·변형이 겹쳐도 트랜지션이 걸리게
    pager.displaced = false;
    els.pagerTrack.classList.add('pager-anim');
    els.pagerTrack.style.transform = pagerTransform(idx, 0);
    pager.animTimer = window.setTimeout(function () {
      if (els.pagerTrack) els.pagerTrack.classList.remove('pager-anim');
    }, PAGER_SNAP_MS + 60);
  }

  function snapPagerBack() {
    if (!els.pagerTrack || !pager.displaced) return;
    animatePagerTo(pager.idx);
  }

  /** 드래그 중 모인 이동 표본으로 손을 떼는 순간의 속도(px/ms)를 구한다 */
  function pagerVelocity(drag, endX, endT) {
    var s = drag.samples;
    if (!s.length) return 0;
    var last = s[s.length - 1];
    if (endT - last.t > 100) return 0; // 손을 대고 멈춘 뒤 떼면 플릭이 아니다
    s.push({ x: endX, t: endT });
    var ref = s[0];
    for (var i = s.length - 1; i >= 0; i--) {
      if (endT - s[i].t >= 80) { ref = s[i]; break; }
    }
    var dt = endT - ref.t;
    if (dt < 8) return 0;
    return (endX - ref.x) / dt;
  }

  function onPagerTouchStart(ev) {
    pager.drag = null;
    if (!state.loaded || !els.pagerTrack || !els.pagerViewport) return;
    if (!ev.touches || ev.touches.length !== 1) return;
    if (isPagerBlocked(ev.target)) return;
    var t = ev.touches[0];
    if (els.pagerTrack.classList.contains('pager-anim')) {
      // 스냅 애니메이션 도중 다시 잡으면 애니메이션을 끊고 목표 위치에서 이어 간다
      cancelPagerAnim();
      els.pagerTrack.style.transform = pagerTransform(pager.idx, 0);
    }
    pager.displaced = false;
    pager.width = els.pagerViewport.clientWidth || window.innerWidth;
    var t0 = nowMs();
    pager.drag = {
      startX: t.clientX,
      startY: t.clientY,
      axis: '',
      dx: 0,
      moved: false,
      samples: [{ x: t.clientX, t: t0 }]
    };
  }

  function onPagerTouchMove(ev) {
    var d = pager.drag;
    if (!d) return;
    if (!ev.touches || ev.touches.length !== 1) {
      pager.drag = null;
      snapPagerBack();
      return;
    }
    var t = ev.touches[0];
    var dx = t.clientX - d.startX;
    var dy = t.clientY - d.startY;
    if (!d.axis) {
      if (Math.abs(dx) < PAGER_AXIS_MIN && Math.abs(dy) < PAGER_AXIS_MIN) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        // 세로 스크롤 — 캐러셀 드래그를 포기하고 브라우저 pan-y에 맡긴다
        d.axis = 'y';
        pager.drag = null;
        snapPagerBack();
        return;
      }
      d.axis = 'x';
      // 끄는 방향의 이웃 슬라이드가 최신 내용인지 먼저 보장(드래그 중 빈 화면 방지)
      var dir = dx < 0 ? 1 : -1;
      var nb = MODES[pager.idx + dir];
      if (nb) ensureSlideFresh(nb);
      ensureSlideFresh(MODES[pager.idx]);
    }
    if (d.axis !== 'x') return;
    var now = nowMs();
    d.dx = dx;
    if (Math.abs(dx) > PAGER_CLICK_MIN) d.moved = true;
    d.samples.push({ x: t.clientX, t: now });
    while (d.samples.length > 2 && now - d.samples[0].t > PAGER_SAMPLE_WINDOW) d.samples.shift();
    applyPagerDrag(dx);
  }

  function onPagerTouchEnd(ev) {
    var d = pager.drag;
    if (!d) return;
    pager.drag = null;
    if (d.axis !== 'x') { snapPagerBack(); return; }
    var t = (ev.changedTouches && ev.changedTouches.length) ? ev.changedTouches[0] : null;
    if (!t) { snapPagerBack(); return; }
    var endT = nowMs();
    var dx = d.dx;
    var v = pagerVelocity(d, t.clientX, endT);
    if (d.moved) pager.suppressClickUntil = Date.now() + PAGER_CLICK_GUARD_MS;
    var width = pager.width || (els.pagerViewport ? els.pagerViewport.clientWidth : 0) || 1;
    var dir = dx < 0 ? 1 : -1;
    var next = pager.idx + dir;
    var distOk = Math.abs(dx) > width * PAGER_DIST_RATIO;
    var flickOk = Math.abs(v) > PAGER_FLICK_V && Math.abs(dx) > PAGER_FLICK_MIN && ((v < 0) === (dx < 0));
    if ((distOk || flickOk) && next >= 0 && next < MODES.length) {
      // 스냅과 동시에 상단 탭 활성 표시·상태를 즉시 동기화
      setMode(MODES[next], { dir: dir, animate: true, source: 'swipe' });
      return;
    }
    snapPagerBack();
  }

  function onPagerTouchCancel() {
    pager.drag = null;
    snapPagerBack();
  }

  function onPagerClick(ev) {
    if (Date.now() >= pager.suppressClickUntil) return;
    var target = ev.target;
    // 실제로 끌었을 때만(|dx| > 10px) 따라오는 카드 링크 클릭을 막는다(모드 탭 등은 그대로)
    if (target && target.closest && target.closest('#pager-viewport a')) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  /** 스와이프로 모드가 바뀌었을 때, 화면이 많이 내려가 있으면 상단 모드 탭 근처로 부드럽게 정돈 */
  function scrollModeTabsIntoView() {
    var tabsEl = $('mode-tabs');
    if (!tabsEl) return;
    var header = document.querySelector('.site-header');
    var headerH = header ? header.getBoundingClientRect().height : 0;
    var top = tabsEl.getBoundingClientRect().top;
    if (top >= headerH + 2) return; // 탭이 이미 화면 위쪽에 보이면 그대로 둔다
    var target = Math.max(0, Math.round(top + (window.pageYOffset || 0) - headerH - 6));
    try {
      window.scrollTo({ top: target, behavior: 'smooth' });
    } catch (e) {
      window.scrollTo(0, target);
    }
  }

  function setupPager() {
    els.pagerViewport = $('pager-viewport');
    els.pagerTrack = $('pager-track');
    els.main = document.querySelector('main');
    if (!els.pagerViewport || !els.pagerTrack) return;
    // passive: true — touch-action: pan-y 로 세로 스크롤을 가로채지 않는다
    els.pagerViewport.addEventListener('touchstart', onPagerTouchStart, { passive: true });
    els.pagerViewport.addEventListener('touchmove', onPagerTouchMove, { passive: true });
    els.pagerViewport.addEventListener('touchend', onPagerTouchEnd, { passive: true });
    els.pagerViewport.addEventListener('touchcancel', onPagerTouchCancel, { passive: true });
    // 드래그 뒤 따라오는 링크 클릭 차단(캡처 단계)
    document.addEventListener('click', onPagerClick, true);

    var resizeRaf = 0;
    window.addEventListener('resize', function () {
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(function () {
        resizeRaf = 0;
        if (!els.pagerViewport || !els.pagerTrack) return;
        pager.width = els.pagerViewport.clientWidth || window.innerWidth;
        if (!pager.drag) {
          pager.displaced = false;
          els.pagerTrack.style.transform = pagerTransform(pager.idx, 0);
        }
        syncViewportHeight();
      });
    });
  }

  function resetFilters() {
    state.query = '';
    state.category = 'all';
    state.pcat = 'all';
    state.price = 'all'; // v13
    state.dropsDir = 'all'; // v13
    state.rocketOnly = false;
    state.sort = defaultSortFor(state.mode); // v16: 현재 탭의 기본 정렬(변동=내림률 큰 순 · 그 외=랭킹순)
    state.wishOnly = false;
    els.input.value = '';
    els.rocket.checked = false;
    renderSortOptions();
    els.clear.hidden = true;
    syncUrl();
    renderTabs();
    applyFilters();
    if (els.input.focus) els.input.focus();
  }

  /** v13: 657개 긴 목록용 맨 위로 플로팅 버튼 — 600px 이상 내려가면 표시 */
  function setupToTop() {
    var btn = els.toTop;
    if (!btn) return;
    var ticking = false;
    var update = function () {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      btn.hidden = y < 600;
    };
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    btn.addEventListener('click', function () {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); }
      catch (e) { window.scrollTo(0, 0); }
    });
    update();
  }

  function showLoadError(err) {
    els.results.setAttribute('aria-busy', 'false');
    els.count.textContent = '상품 데이터를 불러오지 못했습니다';
    els.grid.textContent = '';
    els.empty.hidden = false;
    var title = els.empty.querySelector('.empty-title');
    var desc = els.empty.querySelector('.empty-desc');
    if (title) title.textContent = '상품 데이터를 불러오지 못했습니다';
    if (desc) {
      desc.textContent = 'index.html을 파일로 직접 연 경우 브라우저 보안 정책(CORS)으로 데이터를 읽지 못합니다. '
        + '이 폴더에서 python3 -m http.server 8000 을 실행한 뒤 http://localhost:8000 으로 접속해 주세요. ('
        + (err && err.message ? err.message : 'fetch error') + ')';
    }
    if (els.reset) els.reset.hidden = true;
  }

  /* ───────────────────────── 초기화 ───────────────────────── */

  function init() {
    els = {
      input: $('search-input'),
      clear: $('search-clear'),
      form: $('search-form'),
      count: $('result-count'),
      speed: $('search-speed'),
      tabs: $('category-tabs'),
      pcatTabs: $('pcategory-tabs'),
      grid: $('product-grid'),
      results: $('results'),
      empty: $('empty-state'),
      reset: $('reset-filters'),
      rocket: $('rocket-only'),
      sort: $('sort-select'),
      statLine: $('stat-line'),
      infoChip: $('mode-info-chip'),
      footerUpdated: $('footer-updated'),
      collecting: $('drops-collecting'),
      collectingTitle: $('drops-collecting-title'),
      collectingDesc: $('drops-collecting-desc'),
      quickChips: $('quick-chips'),
      recentBar: $('recent-bar'),
      recentTrack: $('recent-track'),
      wishChip: $('wish-chip'),
      wishCount: $('wish-count'),
      wishAlertWrap: $('wish-alert-wrap'),
      wishAlert: $('wish-alert'),
      dropsUp: $('drops-up'),
      dropsUpGrid: $('drops-up-grid'),
      dropsUpCount: $('drops-up-count'),
      dropsDownCount: $('drops-down-count'),
      dropsOpt: $('drops-opt'),
      dropsOptGrid: $('drops-opt-grid'),
      dropsOptCount: $('drops-opt-count'),
      dropsDirCountAll: $('drops-dir-count-all'),
      dropsDirCountDown: $('drops-dir-count-down'),
      dropsDirCountUp: $('drops-dir-count-up'),
      dropsDownLabel: $('drops-down-label'),
      priceTabs: $('price-tabs'),
      wishSummary: $('wish-summary'),
      wishSummaryText: $('wish-summary-text'),
      wishClear: $('wish-clear'),
      recentQueries: $('recent-queries'),
      toTop: $('to-top'),
      toast: $('toast'),
      scheduleNote: $('schedule-note')
    };

    collectSlides();
    // v17: 변동 탭의 '가격 오른 상품'·'옵션 확인' 섹션도 같은 배치 렌더(48개 + 더보기)를 쓴다
    dropsUpPager = createPager('drops-up', els.dropsUpGrid, 'drops');
    dropsOptPager = createPager('drops-opt', els.dropsOptGrid, 'drops');
    setupPager();
    setupToTop();

    state.wishlist = loadWishlist();
    state.recent = loadRecent();
    state.recentQueries = loadRecentQueries(); // v13

    readUrlState();
    setupBackGuard(); // v16: 뒤로가기 1회로 앱이 바로 꺼지지 않게 가드 entry를 세운다(이미 있으면 재사용)
    window.addEventListener('popstate', onPopState);
    pager.idx = Math.max(0, MODES.indexOf(state.mode));
    markActiveSlide(state.mode);
    syncLegacyIds(state.mode);
    if (els.pagerTrack) els.pagerTrack.style.transform = pagerTransform(pager.idx, 0);
    els.input.value = state.query;
    els.rocket.checked = state.rocketOnly;
    renderSortOptions();
    els.clear.hidden = !state.query;

    Array.prototype.forEach.call(document.querySelectorAll('#mode-tabs .mode-btn'), function (btn) {
      btn.addEventListener('click', function () { setMode(btn.dataset.mode); });
    });

    els.input.addEventListener('input', function () {
      state.query = els.input.value;
      els.clear.hidden = state.query.length === 0;
      if (state.query.trim() && state.mode !== 'all') {
        // 통합 검색: 검색어를 입력하면 '전체' 슬라이드로 부드럽게 이동하며 검색
        setMode('all', { animate: true, source: 'search' });
        return;
      }
      syncUrl();
      applyFilters();
    });

    els.clear.addEventListener('click', function () {
      saveQuery(state.query); // v13: 지우기 전에 검색어를 최근 기록에 남긴다
      state.query = '';
      els.input.value = '';
      els.clear.hidden = true;
      syncUrl();
      applyFilters();
      els.input.focus();
    });

    els.form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      saveQuery(state.query); // v13
      els.input.blur();
    });

    // v13: 입력을 마치고 포커스가 떠날 때도 검색어를 최근 기록에 저장
    els.input.addEventListener('blur', function () {
      if (String(state.query || '').trim()) saveQuery(state.query);
    });

    els.rocket.addEventListener('change', function () {
      state.rocketOnly = els.rocket.checked;
      syncUrl();
      applyFilters();
    });

    els.sort.addEventListener('change', function () {
      state.sort = els.sort.value;
      syncUrl();
      applyFilters();
    });

    if (els.wishChip) {
      els.wishChip.addEventListener('click', function () { setWishOnly(!state.wishOnly); });
    }
    if (els.wishAlert) {
      els.wishAlert.addEventListener('click', openDroppedWishes);
    }
    if (els.wishClear) {
      els.wishClear.addEventListener('click', clearWishlist); // v13
    }
    // v13: 변동 탭 방향 필터 (전체 / 내림만 / 오름만)
    Array.prototype.forEach.call(document.querySelectorAll('#drops-dir-tabs .drops-dir-btn'), function (btn) {
      btn.addEventListener('click', function () {
        var d = btn.dataset.dir;
        if ((d !== 'all' && d !== 'down' && d !== 'up') || state.dropsDir === d) return;
        state.dropsDir = d;
        syncUrl();
        applyFilters();
      });
    });

    // 슬라이드마다 빈 상태가 하나씩 있다 — 모두 같은 초기화 버튼이 연결된다
    Array.prototype.forEach.call(document.querySelectorAll('#pager-track [data-reset-filters]'), function (btn) {
      btn.addEventListener('click', resetFilters);
    });

    loadData().then(function () {
      state.category = validCategoryForMode(state.mode, state.category);
      if (state.pcat !== 'all') {
        var pcatIds = state.coupangCategories.map(function (c) { return String(c.id); });
        if (pcatIds.indexOf(state.pcat) === -1) state.pcat = 'all';
      }
      if (state.wishOnly && wishProducts().length === 0) state.wishOnly = false;
      pager.idx = Math.max(0, MODES.indexOf(state.mode));
      markActiveSlide(state.mode);
      syncLegacyIds(state.mode);
      updateHeader();
      renderQuickChips();
      renderRecentBar();
      renderModeTabs();
      renderTabs();
      renderModeInfo();
      applyFilters();
      updateScheduleNote(); // v13: 다음 자동 갱신 시각
      // v13: ?pid= 공유 링크로 들어오면 해당 상품 바텀시트를 자동으로 연다
      if (state.pid) {
        var pidProduct = productById(state.pid);
        var pidToOpen = state.pid;
        state.pid = '';
        if (pidProduct) openPriceSheet(pidToOpen);
        else { showToast('공유된 상품을 찾을 수 없어요'); syncUrl(); }
      }
    }).catch(function (err) {
      showLoadError(err);
    });
  }

  /* ───────────────────────── v4/v6: PWA (앱 설치 · 서비스 워커) ───────────────────────── */

  function isStandaloneMode() {
    if (window.navigator.standalone === true) return true; // iOS 홈 화면 앱
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  function isIOSDevice() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    // iPadOS 13+ 데스크톱 UA
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  }

  function isInAppBrowser() {
    var ua = navigator.userAgent || '';
    return /KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps|everytime|Snapchat/i.test(ua);
  }

  var installSheet = { el: null, closeBtn: null, open: false, lastFocus: null };

  function setInstallGuideText() {
    var ios = isIOSDevice();
    var android = !ios && /Android/i.test(navigator.userAgent || '');
    var show = function (id, on) { var el = $(id); if (el) el.hidden = !on; };
    show('install-steps-ios', ios);
    show('install-steps-android', android);
    show('install-steps-desktop', !ios && !android);
    var desc = $('install-sheet-desc');
    if (desc) {
      desc.textContent = ios
        ? '사파리에서 3단계면 홈 화면에 앱처럼 추가돼요.'
        : (android ? '크롬 메뉴에서 3단계면 홈 화면에 추가돼요.' : '주소창·메뉴에서 3단계면 앱처럼 설치돼요.');
    }
    // 카카오톡 등 iOS 인앱브라우저에서만 'Safari로 열기' 팁을 덧붙인다
    show('install-sheet-tip', ios && isInAppBrowser());
  }

  function openInstallSheet() {
    if (!installSheet.el) return;
    setInstallGuideText();
    installSheet.lastFocus = document.activeElement;
    installSheet.el.hidden = false;
    installSheet.open = true;
    document.body.classList.add('sheet-open');
    pushModalHistory('ios'); // v16: 뒤로가기로 안내 모달만 닫히게 모달 entry를 1회 쌓는다
    var btn = $('install-sheet-close');
    if (btn && btn.focus) {
      try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); }
    }
  }

  /** opts.fromHistory: 뒤로가기(popstate)로 닫히는 경우 — history.back()을 다시 부르지 않는다 */
  function closeInstallSheet(opts) {
    if (!installSheet.el || !installSheet.open) return;
    var fromHistory = !!(opts && opts.fromHistory);
    installSheet.el.hidden = true;
    installSheet.open = false;
    document.body.classList.remove('sheet-open');
    var lf = installSheet.lastFocus;
    if (lf && lf.focus) {
      try { lf.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    if (!fromHistory) releaseModalHistory(); // v16: 직접 닫으면 쌓아 둔 모달 entry 정리
  }

  function setupPwa() {
    // 서비스 워커는 보안 컨텍스트(https / localhost)에서만 등록한다.
    var secure = (typeof window.isSecureContext === 'boolean') ? window.isSecureContext
      : (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    if ('serviceWorker' in navigator && secure) {
      var register = function () {
        navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(function () { /* 등록 실패는 조용히 무시 */ });
      };
      if (document.readyState === 'complete') register();
      else window.addEventListener('load', register);
    }

    var installBtn = $('install-btn');
    var deferred = null;   // Android/Chrome 네이티브 설치 프롬프트(beforeinstallprompt)
    var installed = false;

    installSheet.el = $('install-sheet');

    function refreshInstallButton() {
      if (!installBtn) return;
      // 이미 홈 화면 앱(standalone)으로 실행 중이거나 설치를 마쳤으면 숨김
      installBtn.hidden = installed || isStandaloneMode();
    }

    if (installSheet.el) {
      var closeBtn = $('install-sheet-close');
      if (closeBtn) closeBtn.addEventListener('click', function () { closeInstallSheet(); });
      Array.prototype.forEach.call(installSheet.el.querySelectorAll('[data-install-close]'), function (node) {
        node.addEventListener('click', function () { closeInstallSheet(); });
      });
      document.addEventListener('keydown', function (ev) {
        if (!installSheet.open) return;
        if (ev.key === 'Escape' || ev.key === 'Esc') {
          ev.preventDefault();
          closeInstallSheet();
        }
      });
    }

    window.addEventListener('beforeinstallprompt', function (ev) {
      // iOS(Safari·인앱브라우저)에는 네이티브 설치 프롬프트가 없으므로 항상 안내 모달을 쓴다
      if (isIOSDevice()) return;
      ev.preventDefault();
      deferred = ev;
      refreshInstallButton();
    });

    if (installBtn) {
      installBtn.addEventListener('click', function () {
        if (!isIOSDevice() && deferred) {
          var d = deferred;
          deferred = null;
          try {
            d.prompt();
            var choice = d.userChoice;
            if (choice && choice.then) {
              choice.then(function (res) {
                if (res && res.outcome === 'accepted') installed = true;
                refreshInstallButton();
              }, function () { refreshInstallButton(); });
            }
          } catch (e) {
            openInstallSheet();
          }
          return;
        }
        // iOS Safari, 또는 beforeinstallprompt가 없는 브라우저(인앱브라우저 등) → 3단계 안내
        openInstallSheet();
      });
    }

    window.addEventListener('appinstalled', function () {
      deferred = null;
      installed = true;
      closeInstallSheet();
      refreshInstallButton();
    });

    try {
      var mq = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
      if (mq) {
        var onChange = function () { refreshInstallButton(); };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
      }
    } catch (e) { /* ignore */ }

    refreshInstallButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  setupPwa();
  setupPriceSheet();
})();
