/* 픽랭크 PickRank 서비스 워커 (v21)
 *  - 정적 셸(index.html, styles.css, app.js, manifest.webmanifest, 아이콘): stale-while-revalidate
 *  - data/products.json: network-first — 온라인이면 항상 최신 가격을 먼저 받고, 오프라인일 때만 캐시 폴백
 *  - admin.html / admin.js / data/quota.json: 절대 캐시하지 않음(요청에 개입하지 않고 그대로 통과)
 *  - v5: 좌우 스와이프 모드 전환용 app.js/styles.css 반영을 위해 캐시 버전 올림
 *  - v6: 1:1 가로 캐러셀(뷰페이저) + iOS 앱 설치 안내 모달 반영을 위해 캐시 버전 올림
 *  - v7: 찜·인기 검색어 칩·최근 본 상품·관측 최저 배지 반영을 위해 캐시 버전 올림
 *  - v8: 가격 변동 문구를 쇼핑 용어(내림/오름)로 다듬은 화면 반영을 위해 캐시 버전 올림
 *  - v9: 상품별 가격 추이 바텀시트/모달 + 카드 '추이' 버튼 반영을 위해 캐시 버전 올림
 *  - v10: 옵션·묶음 변동 의심 상품 분리(내림 메인 목록·관측 최저 배지·찜 알림 제외)와 수량·옵션 안내 1줄 반영을 위해 캐시 버전 올림
 *  - v11: 이미지 300×300 썸네일·뷰포트 지연 로드·자리표시, 동명 상품 ID 구분, 정규화 카테고리 필터 칩,
 *         가격 추이 일별/최근 시간대별 토글(price_history_intraday) 반영을 위해 캐시 버전 올림
 *  - v12: 베스트 전체 보기 순위 리본 카테고리명 표시·내림 탭 → 변동 탭(내림+오름 합계) 개편 반영을 위해 캐시 버전 올림
 *  - v13: 가격 위치 게이지·가격대 필터·상품 공유(?pid= 딥링크)·찜 요약/전체 비우기·맨 위로 버튼·변동 방향(내림만/오름만) 필터·
 *         최근 검색어·SEO 메타(og:image·twitter·canonical) 반영을 위해 캐시 버전 올림
 *  - v14: 골드박스 카드 리본의 '위' 제거(⚡ 골드박스 1, 2, … 숫자 순서만)와
 *         하단 안내의 와우회원 전용·하루 특가·한정 수량·노출 순서 문구 반영을 위해 캐시 버전 올림
 *  - v15: ads-partners 리다이렉트 이미지 주소 228개를 최종 coupangcdn 주소로 해소한 데이터(products.json)와
 *         세타필 image_changed 오탐 정리 반영을 위해 캐시 버전 올림
 *  - v16: '평소가' 계산(30일 이상 중앙값·30일 미만 절사평균/중앙값)·변동 탭 정렬 6개·모바일 뒤로가기 UX(모달만 닫기·두 번 눌러 종료)
 *         반영을 위해 캐시 버전 올림
 *  - v17: 배치 렌더링(처음 48개 + 무한 스크롤·더보기 버튼으로 48개씩 추가, 필터·정렬·탭 전환 시 48개 초기화)
 *         반영을 위해 캐시 버전 올림
 *  - v18: 🏆 관측 최저 배지 기준 강화(가격이 한 번도 변하지 않은 flat 상품 제외 — 관측 이력 중 현재가보다
 *         높은 가격이 있었을 때만 배지 표시, allTimeLow·pricePosition.isLowest) 반영을 위해 캐시 버전 올림
 *  - v19: 7일 이상 미노출 상품 숨김(삭제 X · 기본 목록·랭킹에서만 제외, 검색·찜·공유 링크에서는
 *         '⏳ 최근 미노출' 배지·안내와 함께 가격 추이 이력 유지) 반영을 위해 캐시 버전 올림
 *  - v20: '관측 최저' 표현(기준일 12/25~ 표시) · 변동률과 원화 변동폭 병기 배지 · 골드박스 탭 안내 1줄
 *         반영을 위해 캐시 버전 올림
 *  - v21: 상품 상세 모달 가격 바로 아래 와우 할인가·쿠폰·카드 할인 안내 1줄 + 하단 도움말에
 *         '로켓와우 할인가·쿠폰·카드 할인은 반영되지 않습니다.' 문구 반영을 위해 캐시 버전 올림
 */
var VERSION = 'v21';
var SHELL_CACHE = 'pickrank-shell-' + VERSION;
var DATA_CACHE = 'pickrank-data-' + VERSION;

var SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png'
];

/* 운영자 전용(비공개) 파일 — 캐시 금지 */
var PRIVATE_RE = /(?:^|\/)(?:admin\.html|admin\.js|quota\.json)$/i;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(function (cache) { return cache.addAll(SHELL_ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('pickrank-') === 0 && k !== SHELL_CACHE && k !== DATA_CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function offlineResponse() {
  return new Response('오프라인 상태입니다. 연결을 확인한 뒤 다시 시도해 주세요.', {
    status: 503,
    statusText: 'Offline',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

function isShellAsset(url) {
  return /\.(?:html|css|js|webmanifest)$/.test(url.pathname)
    || /\/icons\/[^/]+\.png$/i.test(url.pathname);
}

/* 정적 셸: 캐시를 즉시 주고, 백그라운드에서 최신본으로 갱신(다음 방문에 반영) */
function staleWhileRevalidate(event, cacheKey) {
  var req = event.request;
  var key = cacheKey || req;
  return caches.open(SHELL_CACHE).then(function (cache) {
    return cache.match(key, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          cache.put(key, res.clone());
        }
        return res;
      }).catch(function () { return null; });
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network.then(function (res) { return res || offlineResponse(); });
    });
  });
}

/* 상품 데이터: 네트워크 우선(최신 가격), 실패(오프라인) 시에만 캐시 사용 */
function networkFirst(event) {
  var req = event.request;
  return caches.open(DATA_CACHE).then(function (cache) {
    return fetch(req).then(function (res) {
      if (res && res.ok) cache.put('./data/products.json', res.clone());
      return res;
    }).catch(function () {
      return cache.match(req, { ignoreSearch: true }).then(function (cached) {
        return cached || offlineResponse();
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;            // 쿠팡 이미지·파트너스 링크 등 외부 요청은 그대로 통과
  if (PRIVATE_RE.test(url.pathname)) return;                  // admin.html · admin.js · quota.json 은 캐시 금지

  if (/\/data\/products\.json$/.test(url.pathname)) {
    event.respondWith(networkFirst(event));
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith(staleWhileRevalidate(event, './index.html'));
    return;
  }
  if (isShellAsset(url)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
