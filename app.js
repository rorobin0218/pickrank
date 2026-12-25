/* 픽랭크 PickRank v4 — 정적 프런트엔드 (방문자용 쇼핑 페이지)
 * data/products.json (골드박스 + 베스트 랭킹 + 키워드 검색 통합 캐시 + price_history)만 읽어
 * 브라우저 안에서 즉시 검색·필터·정렬한다. 방문자 검색은 외부 API를 호출하지 않는다.
 *
 * v3에서 분리: 운영용 API 사용량(quota.json)은 admin.html / admin.js 에서만 읽는다.
 *
 * v5: 상품 영역에서 좌우 스와이프(터치)로 모드 탭(goldbox ↔ best ↔ drops ↔ all)을 전환한다.
 *
 * 모드
 *   goldbox : ⚡ 골드박스 특가 (매일 오전 7:30 갱신)
 *   best    : 🏆 베스트 랭킹 (쿠팡 공식 bestcategories 순위, 카테고리 필터)
 *   drops   : 📉 가격 하락 (직전 기록가보다 내려간 상품, 하락률순 + 스파크라인)
 *   all     : 🔎 전체 검색 (골드박스+베스트+키워드 통합 로컬 검색)
 */
(function () {
  'use strict';

  var DATA_URL = 'data/products.json';
  var SORTS = ['popular', 'price_asc', 'price_desc'];
  var MODES = ['goldbox', 'best', 'drops', 'all'];
  var SEARCH_LIMIT_HINT = 10;
  var GOLDBOX_SCORE_BASE = 30;
  var BEST_SCORE_BASE = 20;
  var MEDAL_CLASSES = ['gold', 'silver', 'bronze'];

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

  function formatPrice(value) {
    if (value === null || value === undefined || value === '') return '가격 정보 없음';
    var n = Math.round(Number(value));
    if (!isFinite(n) || n <= 0) return '가격 정보 없음';
    return String(n).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',') + '원';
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

    var hayParts = [p.name, p.coupang_category];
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
      return !!(p._price && p._price.direction === 'down');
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
    var rocketOnly = !!opts.rocketOnly;

    return products.filter(function (p) {
      if (!matchesMode(p, mode, category)) return false;
      if (rocketOnly && !p.is_rocket) return false;
      if (tokens.length) {
        for (var i = 0; i < tokens.length; i++) {
          if (p._hay.indexOf(tokens[i]) === -1) return false;
        }
      }
      return true;
    });
  }

  function sortProducts(products, sort, ctx) {
    var c = ctx || {};
    var mode = MODES.indexOf(c.mode) !== -1 ? c.mode : 'all';
    var category = c.category || 'all';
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

    // popular = 랭킹순 (모드별 공식 순위). drops 모드는 하락률순.
    if (mode === 'drops') {
      var pctOf = function (p) { return (p._price && p._price.price_change_pct) || 0; };
      var diffOf = function (p) { return Math.abs((p._price && p._price.price_change) || 0); };
      list.sort(function (a, b) {
        return (pctOf(a) - pctOf(b)) || (diffOf(b) - diffOf(a)) || tie(a, b);
      });
    } else if (mode === 'goldbox') {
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
    return {
      direction: st.direction,
      diff: Math.abs(st.price_change),
      pct: Math.abs(st.price_change_pct),
      prev: st.ref_price,
      ref_source: st.ref_source,
      text: (down ? '▼ ' : '▲ ') + formatPrice(Math.abs(st.price_change))
        + ' (' + (down ? '-' : '+') + Math.abs(st.price_change_pct).toFixed(1) + '%)'
    };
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

  var PickRank = {
    normalizeText: normalizeText,
    tokenize: tokenize,
    prepareProduct: prepareProduct,
    filterProducts: filterProducts,
    sortProducts: sortProducts,
    buildPopularityRanks: buildPopularityRanks,
    normalizePriceHistory: normalizePriceHistory,
    priceStats: priceStats,
    priceChangeInfo: priceChangeInfo,
    sparklineSvg: sparklineSvg,
    formatPrice: formatPrice,
    isBestProduct: isBestProduct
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
    query: '',
    category: 'all',
    sort: 'popular',
    rocketOnly: false,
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
      state.products = rawProducts.map(prepareProduct);
      state.categories = Array.isArray(doc.categories) ? doc.categories : [];
      state.bestCategories = Array.isArray(doc.best_categories) ? doc.best_categories : [];
      state.goldboxMeta = (doc.goldbox && typeof doc.goldbox === 'object') ? doc.goldbox : {};
      state.updatedAt = doc.updated_at || '';
      state.priceHistorySince = doc.price_history_since || '';
      state.popRanks = buildPopularityRanks(state.products);
      state.loaded = true;
    });
  }

  /* ───────────────────────── 렌더링: 헤더/모드/배너 ───────────────────────── */

  function countGoldbox() {
    return state.products.filter(function (p) { return !!p._goldbox; }).length;
  }

  function countBest() {
    return state.products.filter(isBestProduct).length;
  }

  function countBestCategory(cid) {
    return state.products.filter(function (p) { return !!p._best[cid]; }).length;
  }

  function countKeywordCategory(cid) {
    return state.products.filter(function (p) { return inKeywordCategory(p, cid); }).length;
  }

  function countDrops() {
    return state.products.filter(function (p) { return p._price && p._price.direction === 'down'; }).length;
  }

  function countComparable() {
    return state.products.filter(function (p) { return p._price && p._price.series.length >= 2; }).length;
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

  function updateHeader() {
    var total = state.products.length;
    // 방문자 화면에는 내부 API 사용량을 표시하지 않는다(관리자 대시보드 admin.html 전용).
    els.statLine.textContent = total + '개 · ' + shortDateTime(state.updatedAt);
    els.footerUpdated.textContent = state.updatedAt || '–';
  }

  function renderModeTabs() {
    var counts = {
      goldbox: countGoldbox(),
      best: countBest(),
      drops: countDrops(),
      all: state.products.length
    };
    Array.prototype.forEach.call(document.querySelectorAll('#mode-tabs .mode-btn'), function (btn) {
      var m = btn.dataset.mode;
      btn.setAttribute('aria-selected', state.mode === m ? 'true' : 'false');
      var c = $('mode-count-' + m);
      if (c) c.textContent = String(counts[m] || 0);
    });
    if (els.sort && els.sort.options && els.sort.options.length) {
      els.sort.options[0].textContent = state.mode === 'drops' ? '하락률순' : '랭킹순';
    }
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
    items.push({ id: 'all', label: '전체', emoji: '✨', count: state.products.length });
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

  /* ───────────────────────── 렌더링: 카드 ───────────────────────── */

  function createChip(cls, text) {
    var span = document.createElement('span');
    span.className = 'chip ' + cls;
    span.textContent = text;
    return span;
  }

  function relevantBest(p) {
    if (!isBestProduct(p)) return null;
    if (state.mode === 'best' && state.category !== 'all' && p._best[state.category]) {
      var b = p._best[state.category];
      return { id: state.category, rank: b.rank, label: b.label || state.category };
    }
    return minBestRankInfo(p);
  }

  function getRankBadge(p) {
    if (state.mode === 'goldbox' && p._goldbox) {
      return { kind: 'goldbox', rank: p._goldbox.rank, label: '골드박스' };
    }
    if (state.mode === 'best') {
      var b = relevantBest(p);
      if (b) return { kind: 'best', rank: b.rank, label: b.label };
    }
    var r = state.popRanks[p.id];
    if (r) return { kind: 'pop', rank: r, label: '인기' };
    return null;
  }

  function appendRankRibbon(thumb, badge) {
    var ribbon = document.createElement('span');
    if (badge.kind === 'best' && badge.rank <= 3) {
      ribbon.className = 'rank-ribbon rank-medal ' + MEDAL_CLASSES[badge.rank - 1];
      var medal = badge.rank === 1 ? '🥇' : (badge.rank === 2 ? '🥈' : '🥉');
      ribbon.textContent = medal + ' ' + badge.rank + '위';
    } else if (badge.kind === 'goldbox') {
      ribbon.className = 'rank-ribbon rank-goldbox';
      ribbon.textContent = '⚡ 골드박스 ' + badge.rank + '위';
    } else if (badge.kind === 'best') {
      ribbon.className = 'rank-ribbon rank-best';
      ribbon.textContent = '🏆 ' + badge.rank + '위';
    } else {
      ribbon.className = 'rank-ribbon';
      ribbon.textContent = '인기 ' + badge.rank + '위';
    }
    thumb.appendChild(ribbon);
  }

  function createCard(p) {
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
      img.src = p.image;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 300;
      img.height = 300;
      img.addEventListener('error', function () { thumb.classList.add('no-image'); }, { once: true });
      thumb.appendChild(img);
    } else {
      thumb.classList.add('no-image');
    }

    var badge = getRankBadge(p);
    if (badge) appendRankRibbon(thumb, badge);
    card.appendChild(thumb);

    /* 본문 */
    var body = document.createElement('div');
    body.className = 'card-body';

    /* v4: 카드 안 군더더기는 빼고 — 순위 칩 · 로켓배송 · (하락 모드) 하락 배지만 남긴다 */
    var topline = document.createElement('div');
    topline.className = 'card-topline';
    if (p._goldbox && state.mode !== 'goldbox') topline.appendChild(createChip('chip-goldbox', '⚡ 골드박스'));
    if (isBestProduct(p) && state.mode !== 'best') {
      var rb = relevantBest(p);
      if (rb) topline.appendChild(createChip('chip-best', '🏆 ' + rb.label + ' ' + rb.rank + '위'));
    }
    var change = priceChangeInfo(p);
    if (change && state.mode === 'drops') {
      var dropBadge = document.createElement('span');
      dropBadge.className = 'drop-badge ' + change.direction;
      dropBadge.textContent = (change.direction === 'down' ? '▼ ' : '▲ ')
        + Math.abs(change.pct).toFixed(1) + '% ' + (change.direction === 'down' ? '하락' : '상승');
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

    var st = p._price;
    if (state.mode === 'drops') {
      body.appendChild(createSparkBlock(st));
    }

    var cta = document.createElement('a');
    cta.className = 'cta';
    cta.href = p.url || '#';
    cta.target = '_blank';
    cta.rel = 'sponsored noopener noreferrer';
    cta.setAttribute('aria-label', '쿠팡에서 보기 — ' + (p.name || '') + ' (새 창)');
    cta.appendChild(document.createTextNode('쿠팡에서 보기 '));
    var arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    cta.appendChild(arrow);
    body.appendChild(cta);

    card.appendChild(body);
    return card;
  }

  /** 하락 배지·스파크라인 블록 (drops 모드 카드, 그리고 관측 점이 2개 이상인 카드) */
  function createSparkBlock(st) {
    var wrap = document.createElement('div');
    wrap.className = 'spark-wrap';
    var series = (st && st.series) ? st.series : [];
    if (series.length >= 2) {
      var holder = document.createElement('span');
      holder.className = 'spark-svg';
      holder.innerHTML = sparklineSvg(series, st.direction);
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
    } else {
      var note = document.createElement('span');
      note.className = 'spark-collecting';
      note.textContent = '📈 가격 이력 수집 중';
      wrap.appendChild(note);
    }
    return wrap;
  }

  /* ───────────────────────── 필터/렌더 ───────────────────────── */

  /** 가격 하락 모드 아래에 ‘가격 이력 수집 중’ 상품 수를 정직하게 표시한다. */
  function renderCollectingNote(tokenCount) {
    if (!els.collecting) return;
    var show = state.mode === 'drops' && !tokenCount;
    els.collecting.hidden = !show;
    if (!show) return;
    var total = state.products.length;
    var comparable = countComparable();
    var collecting = total - comparable;
    els.collectingTitle.textContent = '📈 가격 이력 수집 중 ' + collecting + '개';
    els.collectingDesc.textContent = '관측 이력이 1개뿐이라 아직 비교할 수 없습니다. 하루 1번 가격을 기록해 다음 수집부터 비교합니다. (비교 가능 ' + comparable + '개)';
  }

  function describeResult(count, tokens) {
    if (tokens.length) return '‘' + state.query.trim() + '’ 검색 결과 ' + count + '개';
    var extra = state.rocketOnly ? ' (로켓배송만)' : '';
    if (state.mode === 'goldbox') return '골드박스 특가 ' + count + '개' + extra;
    if (state.mode === 'drops') return '가격 하락 상품 ' + count + '개' + extra;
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

  function applyFilters() {
    if (!state.loaded) return;

    var filtered = filterProducts(state.products, {
      mode: state.mode,
      query: state.query,
      category: state.category,
      rocketOnly: state.rocketOnly
    });
    var sorted = sortProducts(filtered, state.sort, { mode: state.mode, category: state.category });
    var tokens = tokenize(state.query);

    var frag = document.createDocumentFragment();
    for (var i = 0; i < sorted.length; i++) {
      frag.appendChild(createCard(sorted[i]));
    }
    els.grid.textContent = '';
    els.grid.appendChild(frag);

    els.results.setAttribute('aria-busy', 'false');
    els.empty.hidden = sorted.length > 0;
    els.count.textContent = describeResult(sorted.length, tokens);
    renderCollectingNote(tokens.length);
  }

  function syncUrl() {
    try {
      var sp = new URLSearchParams();
      if (state.mode !== 'goldbox') sp.set('mode', state.mode);
      if (state.query.trim()) sp.set('q', state.query.trim());
      if (state.category !== 'all') sp.set('cat', state.category);
      if (state.sort !== 'popular') sp.set('sort', state.sort);
      if (state.rocketOnly) sp.set('rocket', '1');
      var qs = sp.toString();
      var base = location.pathname || '/';
      history.replaceState(null, '', qs ? base + '?' + qs : base);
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
      var sort = sp.get('sort');
      if (sort && SORTS.indexOf(sort) !== -1) state.sort = sort;
      if (sp.get('rocket') === '1') state.rocketOnly = true;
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

  function setMode(mode, opts) {
    if (MODES.indexOf(mode) === -1 || state.mode === mode) return;
    var o = opts || {};
    var prevIdx = MODES.indexOf(state.mode);
    var nextIdx = MODES.indexOf(mode);
    var dir = o.dir || (nextIdx > prevIdx ? 1 : -1);
    state.mode = mode;
    state.category = 'all';
    syncUrl();
    renderModeTabs();
    renderTabs();
    renderModeInfo();
    applyFilters();
    settleResults();
    if (o.animate !== false) playSlideIn(dir);
    if (o.source === 'swipe') scrollModeTabsIntoView();
  }

  /* ───────────────────────── v5: 좌우 스와이프 모드 전환 ───────────────────────── */

  var SWIPE_THRESHOLD = 60;      // 이만큼 이상 가로로 끌면 전환 (px)
  var SWIPE_DIR_RATIO = 1.4;     // |dx| > |dy| * 1.4 여야 가로 스와이프로 인정
  var SWIPE_AXIS_MIN = 10;       // 방향 잠금 최소 이동 (px)
  var SWIPE_DRAG_MAX = 26;       // 손가락을 따라 미리 밀려나는 최대 거리 (px)
  var SWIPE_DRAG_FACTOR = 0.28;  // 손가락 이동 대비 미리보기 이동 비율
  var SWIPE_CLICK_GUARD_MS = 300;
  var SWIPE_ANIM_MS = 200;

  var swipe = {
    active: false,
    axis: '',
    startX: 0,
    startY: 0,
    suppressClickUntil: 0,
    settleTimer: 0,
    animTimer: 0
  };

  var SWIPE_BLOCKED_SELECTOR = 'input, select, textarea, button, .tabs, #category-tabs, .mode-switch, .search-row, .list-bar, .controls, .seo-foot';

  /** 안쪽 가로 스크롤 영역(카테고리 탭 줄 등)·입력창·컨트롤에서 시작한 터치는 스와이프에서 제외 */
  function isSwipeBlocked(target) {
    var node = (target && target.nodeType === 1) ? target : (target && target.parentElement);
    if (!node || !els.main || !els.main.contains(node)) return true;
    if (node.closest && node.closest(SWIPE_BLOCKED_SELECTOR)) return true;
    for (var el = node; el && el !== els.main; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth + 2) {
        var ox = '';
        try { ox = window.getComputedStyle(el).overflowX; } catch (e) { /* ignore */ }
        if (ox === 'auto' || ox === 'scroll') return true;
      }
    }
    return false;
  }

  function canSwipeStep(dir) {
    var idx = MODES.indexOf(state.mode);
    if (idx === -1) return false;
    var next = idx + dir;
    return next >= 0 && next < MODES.length;
  }

  function clearSwipeClasses() {
    if (!els.results) return;
    els.results.classList.remove('swipe-snap', 'slide-in-next', 'slide-in-prev', 'edge-bounce-next', 'edge-bounce-prev');
  }

  /** 끌던 미리보기 변형을 원래대로 되돌린다(전환 실패·취소·세로 스크롤 시). */
  function settleResults() {
    if (!els.results) return;
    window.clearTimeout(swipe.settleTimer);
    if (els.results.style.transform) {
      els.results.classList.add('swipe-snap');
      els.results.style.transform = '';
      swipe.settleTimer = window.setTimeout(function () {
        if (els.results && !els.results.style.transform) els.results.classList.remove('swipe-snap');
      }, 220);
    } else {
      els.results.classList.remove('swipe-snap');
    }
  }

  function setSwipeDrag(dx) {
    if (!els.results) return;
    var dir = dx < 0 ? 1 : -1;
    var offset;
    if (canSwipeStep(dir)) {
      offset = Math.max(-SWIPE_DRAG_MAX, Math.min(SWIPE_DRAG_MAX, dx * SWIPE_DRAG_FACTOR));
    } else {
      // 더 갈 탭이 없는 가장자리에서는 살짝만 따라온다(되튕김 느낌)
      offset = Math.max(-6, Math.min(6, dx * 0.08));
    }
    els.results.style.transform = offset ? 'translate3d(' + offset.toFixed(1) + 'px, 0, 0)' : '';
  }

  /** 새 모드 내용을 방향에 맞춰 살짝 밀려 들어오게 한다(200ms). */
  function playSlideIn(dir) {
    if (!els.results) return;
    window.clearTimeout(swipe.animTimer);
    window.clearTimeout(swipe.settleTimer);
    els.results.classList.remove('swipe-snap', 'slide-in-next', 'slide-in-prev', 'edge-bounce-next', 'edge-bounce-prev');
    void els.results.offsetWidth; // 같은 애니메이션이 연달아 재생되도록 리플로우
    els.results.classList.add(dir > 0 ? 'slide-in-next' : 'slide-in-prev');
    swipe.animTimer = window.setTimeout(function () {
      els.results.classList.remove('slide-in-next', 'slide-in-prev');
    }, SWIPE_ANIM_MS + 40);
  }

  /** 가장자리에서 더 밀었을 때의 짧은 되튕김 피드백 */
  function playEdgeBounce(dir) {
    if (!els.results) return;
    window.clearTimeout(swipe.animTimer);
    window.clearTimeout(swipe.settleTimer);
    els.results.classList.remove('swipe-snap', 'slide-in-next', 'slide-in-prev', 'edge-bounce-next', 'edge-bounce-prev');
    void els.results.offsetWidth;
    els.results.classList.add(dir > 0 ? 'edge-bounce-next' : 'edge-bounce-prev');
    swipe.animTimer = window.setTimeout(function () {
      els.results.classList.remove('edge-bounce-next', 'edge-bounce-prev');
    }, SWIPE_ANIM_MS + 40);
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

  function swipeSwitchMode(dir) {
    var idx = MODES.indexOf(state.mode);
    if (idx === -1) return;
    var next = idx + dir;
    if (next < 0 || next >= MODES.length) {
      settleResults();
      playEdgeBounce(dir);
      return;
    }
    swipe.suppressClickUntil = Date.now() + SWIPE_CLICK_GUARD_MS;
    setMode(MODES[next], { dir: dir, animate: true, source: 'swipe' });
  }

  function onSwipeTouchStart(ev) {
    swipe.active = false;
    swipe.axis = '';
    if (!state.loaded || !els.results) return;
    if (!ev.touches || ev.touches.length !== 1) return;
    if (isSwipeBlocked(ev.target)) return;
    var t = ev.touches[0];
    swipe.active = true;
    swipe.startX = t.clientX;
    swipe.startY = t.clientY;
    els.results.classList.remove('swipe-snap');
  }

  function onSwipeTouchMove(ev) {
    if (!swipe.active) return;
    if (!ev.touches || ev.touches.length !== 1) {
      swipe.active = false;
      swipe.axis = '';
      settleResults();
      return;
    }
    var t = ev.touches[0];
    var dx = t.clientX - swipe.startX;
    var dy = t.clientY - swipe.startY;
    if (!swipe.axis) {
      if (Math.abs(dx) < SWIPE_AXIS_MIN && Math.abs(dy) < SWIPE_AXIS_MIN) return;
      // 세로 이동이 더 크면 스크롤로 보고 스와이프를 포기한다
      if (Math.abs(dy) >= Math.abs(dx)) {
        swipe.axis = 'y';
        swipe.active = false;
        settleResults();
        return;
      }
      swipe.axis = 'x';
    }
    if (swipe.axis === 'x') setSwipeDrag(dx);
  }

  function onSwipeTouchEnd(ev) {
    if (!swipe.active) {
      if (swipe.axis === 'y') settleResults();
      return;
    }
    swipe.active = false;
    var t = (ev.changedTouches && ev.changedTouches.length) ? ev.changedTouches[0] : null;
    if (!t) {
      swipe.axis = '';
      settleResults();
      return;
    }
    var dx = t.clientX - swipe.startX;
    var dy = t.clientY - swipe.startY;
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      // 스와이프 뒤에 카드 링크가 잘못 눌리지 않게 잠깐 클릭을 막는다
      swipe.suppressClickUntil = Date.now() + SWIPE_CLICK_GUARD_MS;
    }
    if (swipe.axis === '' && Math.abs(dy) >= Math.abs(dx)) {
      // move 이벤트 없이 끝난 세로 드래그 — 전환하지 않는다
      swipe.axis = '';
      settleResults();
      return;
    }
    swipe.axis = '';
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy) * SWIPE_DIR_RATIO) {
      swipeSwitchMode(dx < 0 ? 1 : -1); // 왼쪽으로 밀면 다음 탭, 오른쪽으로 밀면 이전 탭
      return;
    }
    settleResults();
  }

  function onSwipeTouchCancel() {
    swipe.active = false;
    swipe.axis = '';
    settleResults();
  }

  function onSwipeClick(ev) {
    if (Date.now() >= swipe.suppressClickUntil) return;
    var target = ev.target;
    // 스와이프 뒤 따라오는 카드 링크 클릭만 막는다(모드 탭 버튼 등은 바로 누를 수 있게)
    if (target && target.closest && target.closest('#results a')) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  function setupSwipe() {
    els.main = document.querySelector('main');
    if (!els.main) return;
    // passive: true → 세로 스크롤 성능을 막지 않는다(스크롤을 가로채지 않음)
    els.main.addEventListener('touchstart', onSwipeTouchStart, { passive: true });
    els.main.addEventListener('touchmove', onSwipeTouchMove, { passive: true });
    els.main.addEventListener('touchend', onSwipeTouchEnd, { passive: true });
    els.main.addEventListener('touchcancel', onSwipeTouchCancel, { passive: true });
    els.main.addEventListener('click', onSwipeClick, true);
  }

  function resetFilters() {
    state.query = '';
    state.category = 'all';
    state.rocketOnly = false;
    state.sort = 'popular';
    els.input.value = '';
    els.rocket.checked = false;
    els.sort.value = 'popular';
    els.clear.hidden = true;
    syncUrl();
    renderTabs();
    applyFilters();
    if (els.input.focus) els.input.focus();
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
      collectingDesc: $('drops-collecting-desc')
    };

    setupSwipe();

    readUrlState();
    els.input.value = state.query;
    els.rocket.checked = state.rocketOnly;
    els.sort.value = state.sort;
    els.clear.hidden = !state.query;

    Array.prototype.forEach.call(document.querySelectorAll('#mode-tabs .mode-btn'), function (btn) {
      btn.addEventListener('click', function () { setMode(btn.dataset.mode); });
    });

    els.input.addEventListener('input', function () {
      state.query = els.input.value;
      els.clear.hidden = state.query.length === 0;
      if (state.query.trim() && state.mode !== 'all') {
        // 통합 검색: 검색어를 입력하면 자동으로 '전체 검색' 모드로 전환
        state.mode = 'all';
        state.category = 'all';
        renderModeTabs();
        renderTabs();
        renderModeInfo();
      }
      syncUrl();
      applyFilters();
    });

    els.clear.addEventListener('click', function () {
      state.query = '';
      els.input.value = '';
      els.clear.hidden = true;
      syncUrl();
      applyFilters();
      els.input.focus();
    });

    els.form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      els.input.blur();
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

    els.reset.addEventListener('click', resetFilters);

    loadData().then(function () {
      state.category = validCategoryForMode(state.mode, state.category);
      updateHeader();
      renderModeTabs();
      renderTabs();
      renderModeInfo();
      applyFilters();
    }).catch(function (err) {
      showLoadError(err);
    });
  }

  /* ───────────────────────── v4: PWA (앱 설치 · 서비스 워커) ───────────────────────── */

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

    // 앱 설치 버튼: 브라우저가 설치를 제안할 때만 조용히 1개 노출(큰 배너 없음)
    var installBtn = $('install-btn');
    var deferred = null;
    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      deferred = ev;
      if (installBtn) installBtn.hidden = false;
    });
    if (installBtn) {
      installBtn.addEventListener('click', function () {
        if (!deferred) { installBtn.hidden = true; return; }
        deferred.prompt();
        var choice = deferred.userChoice;
        deferred = null;
        installBtn.hidden = true;
        if (choice && choice.then) choice.then(function () {}, function () {});
      });
    }
    window.addEventListener('appinstalled', function () {
      deferred = null;
      if (installBtn) installBtn.hidden = true;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  setupPwa();
})();
