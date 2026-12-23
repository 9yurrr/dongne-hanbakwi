/**
 * /api/genrank — GenRank API v2 실시간 서버 함수 (Netlify Functions v2, Node 22 ESM)
 *
 *  · GET /api/genrank                → 연결 상태(resource=status): GenRank /runs 실시간 확인
 *  · GET /api/genrank?with=&theme=&seed=&budget=&transport=
 *                                    → 주말 3곳 미션 코스를 GenRank API v2 응답으로 서버에서 계산
 *
 *  · API 키는 환경변수 GENRANK_API_KEY 로만 읽는다 (코드·응답·로그에 절대 쓰지 않음).
 *  · 키가 없거나, GenRank API가 느리거나(시간 초과 5.5초) 오류·한도 초과를 내면
 *    저장된 스냅샷 data/pyeongtaek.json 으로 안전하게 폴백한다.
 *    응답의 source 가 "live" | "snapshot" 으로 어느 쪽인지 알려 준다.
 *  · 응답에는 업종별 상위 3곳(미션 카드)만 담는다 — GenRank 지수 전체를 재배포하지 않는다.
 */

import snapshot from '../../data/pyeongtaek.json' with { type: 'json' };
import {
  API_BASE,
  LANGUAGE,
  REGION_SLUG,
  CATEGORIES,
  COMPANIONS,
  THEMES,
  aggregateCategory,
  buildCourse,
  candidateCategoryKeys,
  normalizeBudget,
  normalizeTransport,
} from '../../lib/genrank-core.mjs';

export const config = { path: '/api/genrank' };

const API_TIMEOUT_MS = 5500;
const REGION_TTL_MS = 6 * 60 * 60 * 1000;
const CATEGORY_TTL_MS = 10 * 60 * 1000;
const STATUS_TTL_MS = 60 * 1000;

/** 함수 인스턴스가 살아 있는 동안만 쓰는 메모리 캐시 (쿼터 보호) */
const memory = {
  region: null,
  regionAt: 0,
  status: null,
  statusAt: 0,
  categories: new Map(), // key → { at, cat, edition }
};

const SNAPSHOT_EDITION = snapshot.meta.edition;
const SNAPSHOT_NOTICE = `지금은 저장된 스냅샷(${SNAPSHOT_EDITION} 에디션)으로 보여 드려요. GenRank.com API가 응답하면 실시간 응답으로 다시 계산합니다.`;
const NO_KEY_NOTICE = `서버에 GENRANK_API_KEY가 설정되지 않아 저장된 스냅샷(${SNAPSHOT_EDITION} 에디션)으로 만들었어요.`;

function jsonResponse(body, init = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status || 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': init.cacheControl || 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(init.headers || {}),
    },
  });
}

class ApiError extends Error {
  constructor(message, kind) {
    super(message);
    this.kind = kind; // 'timeout' | 'http' | 'network' | 'parse'
  }
}

/** GenRank API v2 GET (인증 헤더에만 키 사용, 오류 메시지에 키를 넣지 않음) */
async function genrankGet(apiKey, route, query = {}) {
  const qs = new URLSearchParams({ language: LANGUAGE, ...query }).toString();
  const url = `${API_BASE}${route}?${qs}`;
  let res;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new ApiError(timedOut ? `timeout ${route}` : `network ${route}`, timedOut ? 'timeout' : 'network');
  }
  if (!res.ok) {
    throw new ApiError(`HTTP ${res.status} ${route}`, res.status === 429 ? 'rate_limit' : 'http');
  }
  try {
    return await res.json();
  } catch {
    throw new ApiError(`parse ${route}`, 'parse');
  }
}

async function getRegion(apiKey) {
  const now = Date.now();
  if (memory.region && now - memory.regionAt < REGION_TTL_MS) return { region: memory.region, calls: 0 };
  const regions = await genrankGet(apiKey, '/regions');
  const region = (regions.regions || []).find((r) => r.slug === REGION_SLUG);
  if (!region) throw new ApiError('region not found', 'http');
  memory.region = region;
  memory.regionAt = now;
  return { region, calls: 1 };
}

/**
 * 업종 하나를 실시간으로 받아 집계한다.
 * GET /questions/{leaf}--gg-pyeongtaek/results?region_id=…
 * GET /questions/{leaf}--gg-pyeongtaek/history?region_id=…&weeks=6
 */
async function getLiveCategory(apiKey, cfg, region) {
  const now = Date.now();
  const cached = memory.categories.get(cfg.key);
  if (cached && now - cached.at < CATEGORY_TTL_MS) {
    return { cat: cached.cat, edition: cached.edition, calls: 0, cached: true };
  }
  const qSlug = `${cfg.key}--${REGION_SLUG}`;
  const [results, history] = await Promise.all([
    genrankGet(apiKey, `/questions/${encodeURIComponent(qSlug)}/results`, { region_id: region.id }),
    genrankGet(apiKey, `/questions/${encodeURIComponent(qSlug)}/history`, {
      region_id: region.id,
      weeks: '6',
    }),
  ]);
  const cat = aggregateCategory(cfg, results, history, region);
  const edition = results.week_start || history?.meta?.week_start || SNAPSHOT_EDITION;
  memory.categories.set(cfg.key, { at: now, cat, edition });
  return { cat, edition, calls: 2, cached: false };
}

// ---------------------------------------------------------------------------
// resource=status — 첫 화면의 "실시간 연결" 표시가 부르는 가벼운 확인 (GenRank /runs 1콜)
// ---------------------------------------------------------------------------
async function handleStatus(apiKey) {
  const base = {
    ok: true,
    resource: 'status',
    service: '동네 한 바퀴 — 평택 AI 추천 원정대',
    apiBase: API_BASE,
    apiPath: 'GET /runs?language=ko&weeks=2',
    regionSlug: REGION_SLUG,
    snapshotEdition: SNAPSHOT_EDITION,
    checkedAt: new Date().toISOString(),
  };

  if (!apiKey) {
    return {
      body: { ...base, source: 'snapshot', degraded: true, edition: SNAPSHOT_EDITION, calls: 0, notice: NO_KEY_NOTICE },
      cacheControl: 'no-store',
    };
  }

  const now = Date.now();
  if (memory.status && now - memory.statusAt < STATUS_TTL_MS) {
    return { body: { ...memory.status, cached: true }, cacheControl: 'no-store' };
  }

  const started = Date.now();
  try {
    const runs = await genrankGet(apiKey, '/runs', { weeks: '2' });
    const latest = (runs.runs || []).find((r) => r.status === 'completed') || runs.runs?.[0] || null;
    const body = {
      ...base,
      source: 'live',
      degraded: false,
      edition: latest?.week_start || SNAPSHOT_EDITION,
      methodologyVersion: runs.meta?.methodology_version || null,
      latencyMs: Date.now() - started,
      calls: 1,
      notice: null,
    };
    memory.status = body;
    memory.statusAt = Date.now();
    return { body, cacheControl: 'no-store' };
  } catch (err) {
    console.error('[genrank status] live call failed:', err?.message || 'error');
    return {
      body: {
        ...base,
        source: 'snapshot',
        degraded: true,
        edition: SNAPSHOT_EDITION,
        latencyMs: Date.now() - started,
        calls: 1,
        reason: err?.kind || 'error',
        notice: SNAPSHOT_NOTICE,
      },
      cacheControl: 'no-store',
    };
  }
}

// ---------------------------------------------------------------------------
// resource=mission — 주말 3곳 미션 코스 (실시간 응답으로 서버에서 집계)
// ---------------------------------------------------------------------------
function snapshotFallbackMission(query) {
  const mission = buildCourse({
    companion: query.companion,
    theme: query.theme,
    seed: query.seed,
    budget: query.budget,
    transport: query.transport,
    edition: SNAPSHOT_EDITION,
    categories: snapshot.categories,
  });
  return mission;
}

async function handleMission(apiKey, params) {
  const companion = COMPANIONS.find((c) => c.id === params.get('with'))?.id || 'couple';
  const theme = THEMES.find((t) => t.id === params.get('theme'))?.id || 'taste';
  const seedNum = Number(params.get('seed'));
  const seed = Number.isFinite(seedNum) && seedNum >= 0 ? Math.floor(seedNum) : 0;
  const budget = normalizeBudget(params.get('budget') || 'any');
  const transport = normalizeTransport(params.get('transport') || 'any');
  const query = { companion, theme, seed, budget, transport };

  const base = {
    ok: true,
    resource: 'mission',
    service: '동네 한 바퀴 — 평택 AI 추천 원정대',
    apiBase: API_BASE,
    apiPaths: [
      `GET /questions/{leaf}--${REGION_SLUG}/results?language=ko&region_id={id}`,
      `GET /questions/{leaf}--${REGION_SLUG}/history?language=ko&region_id={id}&weeks=6`,
    ],
    query,
    snapshotEdition: SNAPSHOT_EDITION,
    requestedAt: new Date().toISOString(),
  };

  const fallback = (notice, extra = {}) => ({
    ...base,
    source: 'snapshot',
    degraded: true,
    partial: false,
    edition: SNAPSHOT_EDITION,
    calls: 0,
    notice,
    mission: snapshotFallbackMission(query),
    ...extra,
  });

  if (!apiKey) {
    return { body: fallback(NO_KEY_NOTICE), cacheControl: 'no-store' };
  }

  const started = Date.now();
  const candidateKeys = candidateCategoryKeys(query);

  // 예산·이동수단 필터로 후보 업종이 아예 없으면 API를 부를 필요가 없다 (정직한 0건 결과).
  if (candidateKeys.length === 0) {
    return {
      body: {
        ...base,
        source: 'live',
        degraded: false,
        partial: false,
        edition: SNAPSHOT_EDITION,
        calls: 0,
        reason: 'no_matching_category',
        notice: null,
        mission: snapshotFallbackMission(query),
      },
      cacheControl: 'no-store',
    };
  }

  let calls = 0;
  let edition = null;
  const liveCats = [];
  const failedKeys = [];
  let cachedCategories = 0;

  try {
    const regionResult = await getRegion(apiKey);
    const region = regionResult.region;
    calls += regionResult.calls;

    // 후보 업종을 순서대로 실시간 조회 → 상위 3곳이 있는 업종을 3개 모을 때까지 (최대 5개 업종 시도)
    let attempts = 0;
    for (const key of candidateKeys) {
      if (liveCats.length >= 3 || attempts >= 5) break;
      attempts += 1;
      const cfg = CATEGORIES.find((c) => c.key === key);
      if (!cfg) continue;
      try {
        const live = await getLiveCategory(apiKey, cfg, region);
        calls += live.calls;
        if (live.cached) cachedCategories += 1;
        if (live.cat.places.length > 0) {
          liveCats.push(live.cat);
          edition = edition || live.edition;
        } else {
          failedKeys.push(`${key}:empty`);
        }
      } catch (err) {
        failedKeys.push(`${key}:${err?.kind || 'error'}`);
      }
    }

    if (liveCats.length === 0) {
      console.error('[genrank mission] all live category calls failed:', failedKeys.join(', '));
      return {
        body: fallback(SNAPSHOT_NOTICE, {
          calls,
          latencyMs: Date.now() - started,
          reason: 'live_unavailable',
          notice: `GenRank.com API가 지금 응답하지 않아 저장된 스냅샷(${SNAPSHOT_EDITION} 에디션)으로 만들었어요. 잠시 뒤 다시 시도해 주세요.`,
        }),
        cacheControl: 'no-store',
      };
    }

    // 실시간 업종이 3개에 못 미치면 스냅샷의 같은 후보 업종으로 남은 자리를 채운다 (부분 실시간).
    let usedCats = [...liveCats];
    let partial = false;
    if (usedCats.length < 3) {
      for (const fallbackCat of snapshot.categories) {
        if (usedCats.length >= 3) break;
        if (!candidateKeys.includes(fallbackCat.key)) continue;
        if (usedCats.some((c) => c.key === fallbackCat.key)) continue;
        if (!fallbackCat.places.length) continue;
        usedCats.push(fallbackCat);
        partial = true;
      }
    }

    const liveEdition = edition || SNAPSHOT_EDITION;
    const mission = buildCourse({ ...query, edition: liveEdition, categories: usedCats });

    // 실시간 응답이 필터에 맞는 곳을 하나도 못 내면 → 스냅샷 기준으로 다시(0건이면 그대로 0건).
    const finalMission = mission.stops.length > 0 || partial ? mission : snapshotFallbackMission(query);
    const snapshotUsed = partial || finalMission !== mission || finalMission.stops.length === 0;

    const body = {
      ...base,
      source: snapshotUsed ? 'snapshot' : 'live',
      degraded: snapshotUsed,
      partial,
      edition: finalMission.edition || liveEdition,
      latencyMs: Date.now() - started,
      calls,
      cachedCategories,
      liveCategories: liveCats.map((c) => c.key),
      snapshotCategories: usedCats.filter((c) => !liveCats.some((l) => l.key === c.key)).map((c) => c.key),
      failedKeys: failedKeys.length ? failedKeys : undefined,
      notice: snapshotUsed
        ? partial
          ? `일부 업종만 실시간 응답을 받아 저장된 스냅샷(${SNAPSHOT_EDITION} 에디션)으로 모자란 자리를 채웠어요. 다시 시도하면 실시간으로 계산합니다.`
          : SNAPSHOT_NOTICE
        : null,
      mission: finalMission,
    };
    return { body, cacheControl: 'no-store' };
  } catch (err) {
    console.error('[genrank mission] live failed:', err?.message || 'error');
    return {
      body: fallback(`GenRank.com API가 지금 응답하지 않아 저장된 스냅샷(${SNAPSHOT_EDITION} 에디션)으로 만들었어요. 잠시 뒤 다시 시도해 주세요.`, {
        calls,
        latencyMs: Date.now() - started,
        reason: err?.kind || 'error',
      }),
      cacheControl: 'no-store',
    };
  }
}

export default async function handler(request) {
  const url = new URL(request.url);
  const params = url.searchParams;

  if (request.method && request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse(
      { ok: false, error: 'method_not_allowed', notice: 'GET 요청만 지원합니다.' },
      { status: 405, headers: { Allow: 'GET, HEAD' } },
    );
  }

  const apiKey = process.env.GENRANK_API_KEY || '';
  const wantsMission =
    params.get('resource') === 'mission' ||
    params.has('with') ||
    params.has('theme') ||
    params.has('seed') ||
    params.has('budget') ||
    params.has('transport');
  const resource = params.get('resource') || (wantsMission ? 'mission' : 'status');

  try {
    let result;
    if (resource === 'status') {
      result = await handleStatus(apiKey);
    } else if (resource === 'mission') {
      result = await handleMission(apiKey, params);
    } else {
      return jsonResponse(
        {
          ok: false,
          error: 'unknown_resource',
          notice: 'resource 는 status 또는 mission 만 지원합니다.',
          endpoints: {
            status: '/api/genrank',
            mission: '/api/genrank?with=couple&theme=taste&seed=7&budget=any&transport=any',
          },
        },
        { status: 400 },
      );
    }
    return jsonResponse(result.body, { cacheControl: result.cacheControl });
  } catch (err) {
    // 어떤 예외가 나도 화면이 멈추지 않도록 스냅샷으로 최종 폴백한다.
    console.error('[genrank] unexpected handler failure:', err?.message || 'error');
    const isMission = resource === 'mission';
    const body = {
      ok: true,
      resource,
      service: '동네 한 바퀴 — 평택 AI 추천 원정대',
      apiBase: API_BASE,
      source: 'snapshot',
      degraded: true,
      edition: SNAPSHOT_EDITION,
      snapshotEdition: SNAPSHOT_EDITION,
      calls: 0,
      notice: `일시적인 오류가 있어 저장된 스냅샷(${SNAPSHOT_EDITION} 에디션)으로 보여 드려요. 다시 시도해 주세요.`,
      checkedAt: new Date().toISOString(),
    };
    if (isMission) {
      const companion = COMPANIONS.find((c) => c.id === params.get('with'))?.id || 'couple';
      const theme = THEMES.find((t) => t.id === params.get('theme'))?.id || 'taste';
      const seedNum = Number(params.get('seed'));
      const seed = Number.isFinite(seedNum) && seedNum >= 0 ? Math.floor(seedNum) : 0;
      body.query = {
        companion,
        theme,
        seed,
        budget: normalizeBudget(params.get('budget') || 'any'),
        transport: normalizeTransport(params.get('transport') || 'any'),
      };
      body.mission = snapshotFallbackMission(body.query);
    }
    return jsonResponse(body);
  }
}
