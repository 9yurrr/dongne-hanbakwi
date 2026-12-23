/**
 * 동네 한 바퀴 — GenRank API v2 공용 코어 (Node 스크립트 · Netlify Function · 브라우저 공용, 의존성 없음)
 *
 *  - API 호출은 하지 않는다. 호출은 scripts/fetch-region.mjs(배치)와
 *    netlify/functions/genrank.mjs(서버 함수 /api/genrank, 실시간)가 맡는다.
 *  - 여기에는 ① 평택 23개 업종·테마·동행/예산/이동수단 설정 ② GenRank 응답 집계(자체 점수)
 *    ③ 코스(3곳 미션) 선택 로직이 들어 있다. 앱과 서버가 같은 규칙을 쓰도록 한곳에 모았다.
 */

export const API_BASE = 'https://www.genrank.com/api/v2';
export const LANGUAGE = 'ko';
export const REGION_SLUG = 'gg-pyeongtaek';

/**
 * 이번 배포에서 수집·표시할 평택 대표 업종 23개 (주말 외출 테마별 묶음).
 * budget: 'light'(가볍게) | 'hearty'(든든하게) — 업종 성격에 따른 편집 분류(실제 가격 조회 아님)
 * mobility: 'walk'(걸어서·대중교통으로 갈 만한 동네 업종) | 'car'(차가 편한 나들이·근교 업종)
 */
export const CATEGORIES = [
  // 카페·맛집
  { key: 'places-cafes', name: '카페 및 베이커리', short: '카페·베이커리', group: 'taste', budget: ['light'], mobility: ['walk', 'car'] },
  { key: 'places-dining', name: '식당', short: '맛집·식당', group: 'taste', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'places-study-cafes', name: '스터디카페 및 독서실', short: '스터디카페', group: 'taste', budget: ['light'], mobility: ['walk', 'car'] },
  // 뷰티·관리
  { key: 'services-beauty-hair', name: '미용실', short: '미용실', group: 'beauty', budget: ['light', 'hearty'], mobility: ['walk', 'car'] },
  { key: 'services-beauty-nails', name: '네일샵', short: '네일샵', group: 'beauty', budget: ['light'], mobility: ['walk', 'car'] },
  { key: 'services-beauty-skincare', name: '에스테틱 및 피부관리샵', short: '에스테틱·피부관리', group: 'beauty', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-beauty-spa', name: '스파 및 마사지', short: '스파·마사지', group: 'beauty', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-beauty-barber', name: '바버샵', short: '바버샵', group: 'beauty', budget: ['light'], mobility: ['walk', 'car'] },
  // 건강·운동
  { key: 'services-fitness-gyms', name: '헬스장', short: '헬스장', group: 'active', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-fitness-yoga', name: '요가 및 필라테스 스튜디오', short: '요가·필라테스', group: 'active', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-fitness-pt', name: 'PT 스튜디오', short: 'PT 스튜디오', group: 'active', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-health-dental', name: '치과', short: '치과', group: 'active', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-health-oriental', name: '한의원', short: '한의원', group: 'active', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-health-dermatology', name: '피부과', short: '피부과', group: 'active', budget: ['hearty'], mobility: ['walk', 'car'] },
  // 나들이·체험
  { key: 'places-campsites', name: '캠핑장 및 글램핑', short: '캠핑장·글램핑', group: 'outing', budget: ['hearty'], mobility: ['car'] },
  { key: 'places-golf-courses', name: '골프장', short: '골프장', group: 'outing', budget: ['hearty'], mobility: ['car'] },
  { key: 'services-fitness-golf', name: '골프연습장 및 스크린골프', short: '스크린골프', group: 'outing', budget: ['hearty'], mobility: ['car'] },
  { key: 'services-events-photography', name: '사진 스튜디오', short: '사진 스튜디오', group: 'outing', budget: ['hearty'], mobility: ['walk', 'car'] },
  { key: 'services-events-florists', name: '꽃집', short: '꽃집', group: 'outing', budget: ['light'], mobility: ['walk', 'car'] },
  { key: 'services-education-art', name: '미술학원', short: '미술학원', group: 'outing', budget: ['light', 'hearty'], mobility: ['walk', 'car'] },
  // 생활
  { key: 'services-pets-grooming', name: '반려동물 미용', short: '반려동물 미용', group: 'life', budget: ['light'], mobility: ['walk', 'car'] },
  { key: 'services-pets-vets', name: '동물병원', short: '동물병원', group: 'life', budget: ['light', 'hearty'], mobility: ['walk', 'car'] },
  { key: 'services-auto-wash', name: '세차 및 디테일링', short: '세차·디테일링', group: 'life', budget: ['light'], mobility: ['car'] },
];

export const GROUPS = [
  { id: 'taste', name: '카페·맛집', line: '커피 한 잔, 그리고 한 끼' },
  { id: 'beauty', name: '뷰티·관리', line: '주말에 몸과 머리를 정비하는 곳' },
  { id: 'active', name: '건강·운동', line: '몸을 깨우고 컨디션을 챙기는 곳' },
  { id: 'outing', name: '나들이·체험', line: '평택 밖으로 아닌 평택 안에서 노는 곳' },
  { id: 'life', name: '생활', line: '주말에 끝내 두면 좋은 집안일·반려동물' },
];

/** 모델 표시용 짧은 이름 (API의 models[].name을 사람이 읽기 쉬운 한국어로) */
export const MODEL_LABELS = {
  'openai/gpt-6-luna': 'GPT',
  'serpapi/naver-ai-overview': '네이버 AI 브리핑',
  'anthropic/claude-haiku-5.5': 'Claude',
  'google/gemini-3.5-flash-lite': 'Gemini',
  'serpapi/google-ai-overview': '구글 AI 개요',
  'serpapi/naver-ai-mode': '네이버 AI탭',
};

export const COMPANIONS = [
  { id: 'solo', name: '혼자', withLabel: '혼자 떠나는', line: '내 속도대로 천천히, 한 곳에 오래 머무는 주말' },
  { id: 'couple', name: '연인', withLabel: '연인과 함께하는', line: '둘이 걷기 좋고, 사진 남기기 좋은 곳' },
  { id: 'friends', name: '친구', withLabel: '친구와 함께하는', line: '수다 떨고 웃을 곳, 같이 가야 재밌는 곳' },
  { id: 'family', name: '가족', withLabel: '가족과 함께하는', line: '아이도 부모님도 함께 편한 곳' },
];

export const BUDGETS = [
  { id: 'any', name: '상관없음', line: '업종을 가리지 않아요' },
  { id: 'light', name: '가볍게', line: '커피·소품·간단한 정비처럼 가볍게 나가는 코스' },
  { id: 'hearty', name: '든든하게', line: '한 끼·관리·체험처럼 제대로 시간을 쓰는 코스' },
];

export const TRANSPORTS = [
  { id: 'any', name: '상관없음', line: '걸어서 갈 곳도, 차로 갈 곳도' },
  { id: 'walk', name: '걸어서·대중교통', line: '동네 안에서 걸어 다닐 수 있는 업종 위주' },
  { id: 'car', name: '차로 이동', line: '차가 있어야 편한 나들이·근교 업종도 포함' },
];

/**
 * 동행(누구와) × 테마(어떤 하루) → 3개 업종 코스.
 * picks: 동행별 기본 순서(예산·이동수단 '상관없음'일 때 쓰는 순서이자 우선순위).
 * pool: 예산·이동수단 필터로 picks가 걸러질 때 이어서 보는 같은 테마의 후보 업종.
 */
export const THEMES = [
  {
    id: 'taste',
    name: '카페 & 맛집 산책',
    line: '커피 한 잔과 한 끼로 주말을 천천히 여는 코스',
    picks: {
      solo: ['places-cafes', 'places-study-cafes', 'places-dining'],
      couple: ['places-cafes', 'places-dining', 'services-events-florists'],
      friends: ['places-dining', 'places-cafes', 'places-study-cafes'],
      family: ['places-dining', 'places-cafes', 'services-events-photography'],
    },
    pool: ['places-cafes', 'places-dining', 'places-study-cafes', 'services-events-florists', 'services-events-photography', 'services-beauty-nails', 'services-beauty-hair'],
  },
  {
    id: 'beauty',
    name: '뷰티 리프레시',
    line: '머리부터 손끝까지, 주말 반나절 정비 코스',
    picks: {
      solo: ['services-beauty-hair', 'services-beauty-skincare', 'services-beauty-spa'],
      couple: ['services-beauty-hair', 'services-beauty-nails', 'services-beauty-spa'],
      friends: ['services-beauty-nails', 'services-beauty-hair', 'services-beauty-skincare'],
      family: ['services-beauty-barber', 'services-beauty-hair', 'services-beauty-spa'],
    },
    pool: ['services-beauty-hair', 'services-beauty-nails', 'services-beauty-skincare', 'services-beauty-spa', 'services-beauty-barber', 'services-health-dermatology', 'services-health-oriental'],
  },
  {
    id: 'active',
    name: '건강 충전',
    line: '몸을 깨우고 컨디션을 챙기는 주말',
    picks: {
      solo: ['services-fitness-gyms', 'services-fitness-yoga', 'services-health-oriental'],
      couple: ['services-fitness-yoga', 'services-fitness-pt', 'services-health-dermatology'],
      friends: ['services-fitness-gyms', 'services-fitness-pt', 'services-fitness-golf'],
      family: ['services-health-dental', 'services-health-oriental', 'services-fitness-gyms'],
    },
    pool: ['services-fitness-gyms', 'services-fitness-yoga', 'services-fitness-pt', 'services-health-dental', 'services-health-oriental', 'services-health-dermatology', 'services-beauty-spa', 'services-fitness-golf'],
  },
  {
    id: 'outing',
    name: '주말 나들이',
    line: '평택 밖으로 나가지 않아도 노는 곳만 모은 코스',
    picks: {
      solo: ['places-cafes', 'services-events-photography', 'services-education-art'],
      couple: ['services-events-photography', 'places-cafes', 'services-events-florists'],
      friends: ['places-campsites', 'services-fitness-golf', 'places-golf-courses'],
      family: ['places-campsites', 'places-golf-courses', 'services-education-art'],
    },
    pool: ['places-campsites', 'services-fitness-golf', 'places-golf-courses', 'services-events-photography', 'services-events-florists', 'services-education-art', 'places-cafes'],
  },
  {
    id: 'life',
    name: '생활 한 바퀴',
    line: '주말에 끝내 두면 좋은 집안일과 반려동물',
    picks: {
      solo: ['services-auto-wash', 'services-pets-grooming', 'services-pets-vets'],
      couple: ['services-pets-grooming', 'services-pets-vets', 'services-auto-wash'],
      friends: ['services-auto-wash', 'services-pets-grooming', 'services-events-florists'],
      family: ['services-pets-vets', 'services-pets-grooming', 'services-auto-wash'],
    },
    pool: ['services-auto-wash', 'services-pets-grooming', 'services-pets-vets', 'services-events-florists', 'places-cafes', 'services-beauty-barber', 'services-events-photography'],
  },
];

const CATEGORY_BY_KEY = new Map(CATEGORIES.map((c) => [c.key, c]));

export function categoryConfig(key) {
  return CATEGORY_BY_KEY.get(key) || null;
}

export function companionDef(id) {
  return COMPANIONS.find((c) => c.id === id) || COMPANIONS[0];
}

export function themeDef(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function normalizeBudget(value) {
  return BUDGETS.some((b) => b.id === value) ? value : 'any';
}

export function normalizeTransport(value) {
  return TRANSPORTS.some((t) => t.id === value) ? value : 'any';
}

export function labelOfModel(model) {
  return MODEL_LABELS[model.model_id] || model.name || model.model_id;
}

export function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickIndex(seedText, length) {
  if (length <= 1) return 0;
  return hashString(seedText) % length;
}

export function mapSearchUrls(name, regionName = '평택') {
  const q = `${name} ${regionName}`;
  return {
    naver: `https://map.naver.com/p/search/${encodeURIComponent(q)}`,
    kakao: `https://map.kakao.com/link/search/${encodeURIComponent(q)}`,
  };
}

/**
 * 테마·동행·예산·이동수단으로 후보 업종 순서를 만든다.
 * ① 동행별 picks(3개) → ② 같은 테마 pool의 나머지 → ③ 예산·이동수단 태그로 거른다.
 * (picks가 필터로 빠지면 pool의 다른 업종이 그 자리를 채운다)
 */
export function candidateCategoryKeys({ companion, theme, budget, transport }) {
  const t = themeDef(theme);
  const c = companionDef(companion);
  const b = normalizeBudget(budget);
  const m = normalizeTransport(transport);
  const ordered = [];
  const push = (key) => {
    if (key && !ordered.includes(key)) ordered.push(key);
  };
  for (const key of t.picks[c.id] || []) push(key);
  for (const key of t.pool || []) push(key);
  return ordered.filter((key) => {
    const cfg = CATEGORY_BY_KEY.get(key);
    if (!cfg) return false;
    if (b !== 'any' && !cfg.budget.includes(b)) return false;
    if (m !== 'any' && !cfg.mobility.includes(m)) return false;
    return true;
  });
}

function toStop(cat, place, order) {
  const maps = mapSearchUrls(place.name);
  return {
    order,
    categoryKey: cat.key,
    categoryName: cat.name,
    categoryShort: cat.short,
    categoryGroup: cat.group,
    published: cat.published !== false,
    placeId: place.id,
    slug: place.slug,
    name: place.name,
    aiCount: place.aiCount,
    aiOutOf: place.aiOutOf,
    aiLabels: (place.aiModels || []).map((m) => m.label),
    mentions: place.mentions ?? 0,
    weeklySummary: place.weekly?.summary || '',
    weekly: place.weekly || { available: false, summary: '' },
    citations: place.citations || [],
    entityUrl: place.entityUrl,
    localUrl: `/r/${REGION_SLUG}/${cat.key}/${encodeURIComponent(place.slug)}/`,
    mapNaver: maps.naver,
    mapKakao: maps.kakao,
    genrankCategoryUrl: cat.genrankCategoryUrl || `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cat.key)}`,
    genrankCategoryRankUrl: cat.genrankUrl || `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cat.key)}/r/${REGION_SLUG}`,
    questionUrl: cat.question?.url || `https://www.genrank.com/ko-kr/q/${encodeURIComponent(`${cat.key}--${REGION_SLUG}`)}`,
    questionText: cat.question?.text || '',
  };
}

/**
 * 코스(3곳 미션) 만들기.
 * categories: 스냅샷 또는 실시간 API 집계에서 나온 업종 배열 (각 항목에 places[]).
 * seed로 상위 3곳 중 하나를 골라, 같은 조건이라도 '다시 뽑기'·필터에 따라 달라진다.
 */
export function buildCourse({ companion, theme, seed = 0, budget = 'any', transport = 'any', edition = '', categories = [] }) {
  const c = companionDef(companion);
  const t = themeDef(theme);
  const b = normalizeBudget(budget);
  const m = normalizeTransport(transport);
  const seedNum = Number.isFinite(Number(seed)) && Number(seed) >= 0 ? Math.floor(Number(seed)) : 0;

  const keys = candidateCategoryKeys({ companion: c.id, theme: t.id, budget: b, transport: m });
  const byKey = new Map(categories.map((cat) => [cat.key, cat]));
  const available = keys.filter((key) => {
    const cat = byKey.get(key);
    return cat && Array.isArray(cat.places) && cat.places.length > 0;
  });

  const editionText = edition || '';
  const stops = [];
  const usedNames = new Set();
  for (const key of available) {
    if (stops.length >= 3) break;
    const cat = byKey.get(key);
    const n = cat.places.length;
    let idx = pickIndex(`${editionText}|${c.id}|${t.id}|${seedNum}|${b}|${m}|${key}`, n);
    let guard = 0;
    while (n > 1 && usedNames.has(cat.places[idx].name) && guard < n) {
      idx = (idx + 1) % n;
      guard += 1;
    }
    const place = cat.places[idx];
    usedNames.add(place.name);
    stops.push(toStop(cat, place, stops.length + 1));
  }

  const budgetDef = BUDGETS.find((x) => x.id === b) || BUDGETS[0];
  const transportDef = TRANSPORTS.find((x) => x.id === m) || TRANSPORTS[0];
  const filterBits = [];
  if (b !== 'any') filterBits.push(budgetDef.name);
  if (m !== 'any') filterBits.push(transportDef.name);

  return {
    id: `${t.id}-${c.id}-${seedNum}`,
    companion: c.id,
    theme: t.id,
    seed: seedNum,
    budget: b,
    transport: m,
    title: `${c.withLabel} ${t.name}`,
    subtitle: filterBits.length ? `${t.line} · ${filterBits.join(' · ')}` : t.line,
    edition: editionText,
    stops,
    empty: stops.length === 0,
    shortened: stops.length > 0 && stops.length < 3,
    requestedStops: 3,
    matchedCategories: available.length,
  };
}

/**
 * 미션 시드로 다른 조합이 나올 때까지 시드를 올린다 (클라이언트 '다시 뽑기').
 */
export function nextCourseSeed(args, currentSignature) {
  const base = Number(args.seed) || 0;
  for (let add = 1; add <= 40; add += 1) {
    const next = buildCourse({ ...args, seed: base + add });
    const sig = next.stops.map((s) => s.slug).join('|');
    if (sig !== currentSignature) return base + add;
  }
  return base + 1;
}

// ---------------------------------------------------------------------------
// GenRank API v2 응답 집계 (스크립트 · 서버 함수 공용)
// ---------------------------------------------------------------------------

function weeklyTrend(entityId, history, panelIds) {
  const ent = (history?.entities || []).find((e) => e.id === entityId);
  const allPoints = history?.points || [];
  const entPoints = allPoints.filter((p) => p.entity_id === entityId);
  if (!ent || entPoints.length === 0) {
    return {
      available: false,
      latestWeek: history?.meta?.week_start || null,
      summary: '지난주 상위 10곳 기록엔 없던 곳 · 이번 주 미션 카드에 새로 올랐어요',
    };
  }
  const byWeek = new Map();
  for (const p of entPoints) {
    if (!panelIds.has(p.model_id)) continue;
    if (!byWeek.has(p.week_start)) byWeek.set(p.week_start, new Set());
    if (p.mentioned) byWeek.get(p.week_start).add(p.model_id);
  }
  const weeks = [...byWeek.keys()].sort();
  if (weeks.length === 0) {
    return { available: false, latestWeek: null, summary: '주간 변화를 기록하지 못했어요' };
  }
  const latestWeek = weeks[weeks.length - 1];
  const prevWeek = weeks.length >= 2 ? weeks[weeks.length - 2] : null;
  const latestAi = byWeek.get(latestWeek).size;
  const prevAi = prevWeek ? byWeek.get(prevWeek).size : null;
  const delta = prevAi === null ? null : latestAi - prevAi;
  let summary;
  if (prevAi === null) {
    summary = `이번 주 ${latestAi}개 AI가 언급했어요`;
  } else if (prevAi === 0 && latestAi > 0) {
    summary = `지난주엔 없던 곳 · 이번 주 ${latestAi}개 AI가 새로 언급`;
  } else if (latestAi === 0 && prevAi > 0) {
    summary = `이번 주 응답에선 안 보여요 · 지난주 ${prevAi}개 AI가 언급`;
  } else if (latestAi === 0 && prevAi === 0) {
    summary = '이번 주에도 지난주에도 AI 응답에 안 보였어요';
  } else if (delta > 0) {
    summary = `지난주 ${prevAi}개 → 이번 주 ${latestAi}개 AI 언급 (▲${delta})`;
  } else if (delta < 0) {
    summary = `지난주 ${prevAi}개 → 이번 주 ${latestAi}개 AI 언급 (▼${Math.abs(delta)})`;
  } else {
    summary = `지난주와 같은 ${latestAi}개 AI가 이번 주에도 언급`;
  }
  return { available: true, latestWeek, prevWeek, latestAi, prevAi, delta, summary };
}

/**
 * 업종 하나의 GenRank 응답(results + history)을 공개 스냅샷 형식으로 집계한다.
 * 자체 점수: Σ (모델 가중치 × mentions × (11 − mean_rank)) — 점수는 화면에 내보내지 않고 상위 3곳만 담는다.
 */
export function aggregateCategory(cfg, results, history, region) {
  const panel = results.models || [];
  const panelIds = new Set(panel.map((m) => m.model_id));
  const weightById = new Map(panel.map((m) => [m.model_id, Number(m.weight) || 0]));

  const cells = (results.cells_4w?.cells || []).filter((c) => panelIds.has(c.model_id));
  const cellByEntity = new Map();
  for (const c of cells) {
    let row = cellByEntity.get(c.entity_id);
    if (!row) {
      row = { byModel: new Map() };
      cellByEntity.set(c.entity_id, row);
    }
    row.byModel.set(c.model_id, c);
  }

  const okResponses = (results.responses || []).filter((r) => r.status === 'ok');
  const entityRows = (results.entities || []).map((e) => {
    const row = cellByEntity.get(e.id) || { byModel: new Map() };
    let aiCount = 0;
    let mentions = 0;
    let score = 0;
    const aiModels = [];
    for (const m of panel) {
      const cell = row.byModel.get(m.model_id);
      if (cell && cell.mentions > 0) {
        aiCount += 1;
        mentions += cell.mentions;
        const meanRank = cell.mean_rank ?? 10;
        score += weightById.get(m.model_id) * cell.mentions * (11 - meanRank);
        aiModels.push({
          modelId: m.model_id,
          label: labelOfModel(m),
          mentions: cell.mentions,
          meanRank: cell.mean_rank,
        });
      }
    }
    aiModels.sort((a, b) => b.mentions - a.mentions || (a.meanRank ?? 99) - (b.meanRank ?? 99));

    // 인용 출처: 이 가게를 'answer' 엔티티로 언급한 AI 답변들이 함께 인용한 도메인
    const domainCount = new Map();
    let citedAnswers = 0;
    for (const r of okResponses) {
      const mentioned = (r.entities || []).some((x) => x.id === e.id);
      if (!mentioned) continue;
      citedAnswers += 1;
      for (const c of r.citations || []) {
        if (!c.domain) continue;
        domainCount.set(c.domain, (domainCount.get(c.domain) || 0) + 1);
      }
    }
    const citations = [...domainCount.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 3)
      .map(([domain, count]) => ({ domain, count }));

    return {
      id: e.id,
      slug: e.slug,
      name: e.name,
      aiCount,
      aiModels,
      mentions,
      citations,
      citedAnswers,
      _score: Number(score.toFixed(4)),
    };
  });

  entityRows.sort(
    (a, b) =>
      b._score - a._score ||
      b.aiCount - a.aiCount ||
      b.mentions - a.mentions ||
      a.name.localeCompare(b.name, 'ko'),
  );

  const top = entityRows.slice(0, 3).map((row, index) => {
    const weekly = weeklyTrend(row.id, history, panelIds);
    return {
      cardNo: index + 1,
      id: row.id,
      slug: row.slug,
      name: row.name,
      aiCount: row.aiCount,
      aiOutOf: panel.length,
      aiModels: row.aiModels,
      mentions: row.mentions,
      citations: row.citations,
      citedAnswers: row.citedAnswers,
      weekly,
      entityUrl: `https://www.genrank.com/ko-kr/e/${encodeURIComponent(row.slug)}`,
      localUrl: `/r/${REGION_SLUG}/${cfg.key}/${encodeURIComponent(row.slug)}`,
    };
  });

  const q = results.question || {};
  const gate = region?.leaves?.find((l) => l.key === cfg.key) || null;

  return {
    key: cfg.key,
    name: cfg.name,
    short: cfg.short,
    group: cfg.group,
    published: gate ? Boolean(gate.published) : true,
    weeksMeasured: gate?.weeks_measured ?? null,
    question: {
      slug: q.slug || `${cfg.key}--${REGION_SLUG}`,
      text: q.text || '',
      url: `https://www.genrank.com/ko-kr/q/${encodeURIComponent(q.slug || `${cfg.key}--${REGION_SLUG}`)}`,
    },
    genrankUrl: `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cfg.key)}/r/${REGION_SLUG}`,
    genrankCategoryUrl: `https://www.genrank.com/ko-kr/c/${encodeURIComponent(cfg.key)}`,
    entityTotal: (results.entities || []).length,
    answeredModels: okResponses.length,
    panelSize: panel.length,
    window: results.cells_4w ? { from: results.cells_4w.from_week, to: results.cells_4w.to_week } : null,
    places: top,
  };
}

export { weeklyTrend };
