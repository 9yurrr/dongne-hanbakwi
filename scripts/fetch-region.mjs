#!/usr/bin/env node
/**
 * GenRank API v2 → 평택(gg-pyeongtaek) 스냅샷 생성기
 *
 * - 키는 환경변수 GENRANK_API_KEY 로만 읽는다. 출력·파일 어디에도 남기지 않는다.
 * - 원본 응답은 data/raw/ (gitignore) 에만 저장하고,
 *   공개 스냅샷 data/pyeongtaek.json 에는 '상위 3곳 미션 카드 + AI 배지 + 출처 요약'만 담는다.
 * - 호출 수: /regions 1 + /runs 1 + /models 1 + 업종 수 × 2 (results + history).
 *
 * 사용:
 *   GENRANK_API_KEY=... node scripts/fetch-region.mjs
 *   GENRANK_API_KEY=... node scripts/fetch-region.mjs --reuse-raw   # 새 호출 없이 재가공
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const OUT_FILE = path.join(ROOT, 'data', 'pyeongtaek.json');

const API_BASE = 'https://www.genrank.com/api/v2';
const LANGUAGE = 'ko';
const REGION_SLUG = 'gg-pyeongtaek';

/** 이번 배포에서 수집할 평택 대표 업종 23개 (주말 외출 테마별 묶음) */
const CATEGORIES = [
  // 카페·맛집
  { key: 'places-cafes', name: '카페 및 베이커리', short: '카페·베이커리', group: 'taste' },
  { key: 'places-dining', name: '식당', short: '맛집·식당', group: 'taste' },
  { key: 'places-study-cafes', name: '스터디카페 및 독서실', short: '스터디카페', group: 'taste' },
  // 뷰티·관리
  { key: 'services-beauty-hair', name: '미용실', short: '미용실', group: 'beauty' },
  { key: 'services-beauty-nails', name: '네일샵', short: '네일샵', group: 'beauty' },
  { key: 'services-beauty-skincare', name: '에스테틱 및 피부관리샵', short: '에스테틱·피부관리', group: 'beauty' },
  { key: 'services-beauty-spa', name: '스파 및 마사지', short: '스파·마사지', group: 'beauty' },
  { key: 'services-beauty-barber', name: '바버샵', short: '바버샵', group: 'beauty' },
  // 건강·운동
  { key: 'services-fitness-gyms', name: '헬스장', short: '헬스장', group: 'active' },
  { key: 'services-fitness-yoga', name: '요가 및 필라테스 스튜디오', short: '요가·필라테스', group: 'active' },
  { key: 'services-fitness-pt', name: 'PT 스튜디오', short: 'PT 스튜디오', group: 'active' },
  { key: 'services-health-dental', name: '치과', short: '치과', group: 'active' },
  { key: 'services-health-oriental', name: '한의원', short: '한의원', group: 'active' },
  { key: 'services-health-dermatology', name: '피부과', short: '피부과', group: 'active' },
  // 나들이·체험
  { key: 'places-campsites', name: '캠핑장 및 글램핑', short: '캠핑장·글램핑', group: 'outing' },
  { key: 'places-golf-courses', name: '골프장', short: '골프장', group: 'outing' },
  { key: 'services-fitness-golf', name: '골프연습장 및 스크린골프', short: '스크린골프', group: 'outing' },
  { key: 'services-events-photography', name: '사진 스튜디오', short: '사진 스튜디오', group: 'outing' },
  { key: 'services-events-florists', name: '꽃집', short: '꽃집', group: 'outing' },
  { key: 'services-education-art', name: '미술학원', short: '미술학원', group: 'outing' },
  // 생활
  { key: 'services-pets-grooming', name: '반려동물 미용', short: '반려동물 미용', group: 'life' },
  { key: 'services-pets-vets', name: '동물병원', short: '동물병원', group: 'life' },
  { key: 'services-auto-wash', name: '세차 및 디테일링', short: '세차·디테일링', group: 'life' },
];

const GROUPS = [
  { id: 'taste', name: '카페·맛집', line: '커피 한 잔, 그리고 한 끼' },
  { id: 'beauty', name: '뷰티·관리', line: '주말에 몸과 머리를 정비하는 곳' },
  { id: 'active', name: '건강·운동', line: '몸을 깨우고 컨디션을 챙기는 곳' },
  { id: 'outing', name: '나들이·체험', line: '평택 밖으로 아닌 평택 안에서 노는 곳' },
  { id: 'life', name: '생활', line: '주말에 끝내 두면 좋은 집안일·반려동물' },
];

/** 모델 표시용 짧은 이름 (API의 models[].name을 사람이 읽기 쉬운 한국어로) */
const MODEL_LABELS = {
  'openai/gpt-6-luna': 'GPT',
  'serpapi/naver-ai-overview': '네이버 AI 브리핑',
  'anthropic/claude-haiku-5.5': 'Claude',
  'google/gemini-3.5-flash-lite': 'Gemini',
  'serpapi/google-ai-overview': '구글 AI 개요',
  'serpapi/naver-ai-mode': '네이버 AI탭',
};

const args = new Set(process.argv.slice(2));
const REUSE_RAW = args.has('--reuse-raw');

function log(...parts) {
  console.log(...parts);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// API 호출 (간격·한도 보호)
// ---------------------------------------------------------------------------
let apiKey = '';
if (!REUSE_RAW) {
  apiKey = process.env.GENRANK_API_KEY || '';
  if (!apiKey) {
    console.error('GENRANK_API_KEY 환경변수가 없습니다. 키는 파일에 저장하지 말고 환경변수로만 넘겨 주세요.');
    process.exit(2);
  }
}

const calls = { total: 0 };
const rateState = { remainingMinute: 30, resetEpochSec: 0 };

async function apiGet(route, query, rawName) {
  const file = path.join(RAW_DIR, rawName);
  if (REUSE_RAW) {
    try {
      return JSON.parse(await fs.readFile(file, 'utf8'));
    } catch {
      throw new Error(`--reuse-raw: ${rawName} 이 없습니다`);
    }
  }

  const qs = new URLSearchParams({ language: LANGUAGE, ...query }).toString();
  const url = `${API_BASE}${route}?${qs}`;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    // 분당 한도(30/분) 슬롯 보호: 남은 슬롯이 1 이하면 리셋 시각까지 대기
    if (rateState.remainingMinute <= 1 && rateState.resetEpochSec) {
      const waitMs = Math.max(0, rateState.resetEpochSec * 1000 - Date.now()) + 700;
      log(`  · 분당 한도 보호를 위해 ${Math.ceil(waitMs / 1000)}초 대기`);
      await sleep(waitMs);
      rateState.remainingMinute = 30;
    }

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    });
    calls.total += 1;

    const rl = res.headers.get('x-ratelimit-remaining');
    const rlReset = res.headers.get('x-ratelimit-reset');
    if (rl !== null) rateState.remainingMinute = Number(rl);
    if (rlReset !== null) rateState.resetEpochSec = Number(rlReset);

    if (res.status === 429) {
      let retryAfter = Number(res.headers.get('retry-after') || 5);
      let body = {};
      try {
        body = await res.json();
      } catch {
        /* ignore */
      }
      if (body && body.code === 'QUOTA_EXCEEDED') {
        throw new Error(`QUOTA_EXCEEDED: ${body.error || '일일/월간 한도 소진'}`);
      }
      log(`  · 429 RATE_LIMITED — ${retryAfter}초 후 재시도`);
      await sleep((retryAfter + 1) * 1000);
      continue;
    }

    if (!res.ok) {
      let detail = '';
      try {
        const body = await res.json();
        detail = `${body.code || ''} ${body.error || ''}`.trim();
      } catch {
        /* ignore */
      }
      const err = new Error(`HTTP ${res.status} ${route} ${detail}`);
      err.status = res.status;
      throw err;
    }

    const json = await res.json();
    await fs.writeFile(file, JSON.stringify(json));
    return json;
  }
  throw new Error(`재시도 초과: ${route}`);
}

// ---------------------------------------------------------------------------
// 집계
// ---------------------------------------------------------------------------
function labelOfModel(model) {
  return MODEL_LABELS[model.model_id] || model.name;
}

function aggregateCategory(cfg, results, history, region, panelMeta) {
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
  const gate = region.leaves?.find((l) => l.key === cfg.key) || null;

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

/**
 * 주간 변화: history의 모델별 points(mentioned)에서 현재 패널 6곳만 골라
 * 최신 주 vs 직전 주의 '언급한 AI 수'를 센다.
 */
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

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main() {
  await fs.mkdir(RAW_DIR, { recursive: true });
  const started = Date.now();

  log('1) /regions — 평택 지역 확인');
  const regions = await apiGet('/regions', {}, 'regions.json');
  const region = (regions.regions || []).find((r) => r.slug === REGION_SLUG);
  if (!region) throw new Error(`지역 ${REGION_SLUG} 을 찾지 못했습니다`);

  log('2) /runs — 최신 완료 에디션 확인');
  const runs = await apiGet('/runs', { weeks: '2' }, 'runs.json');
  const latestRun = (runs.runs || []).find((r) => r.status === 'completed') || runs.runs?.[0] || null;
  const edition = latestRun?.week_start || null;

  log('3) /models scope=regional — 지역 패널 확인');
  const models = await apiGet('/models', { scope: 'regional' }, 'models_regional.json');

  const panel = (models.models || []).map((m) => ({
    modelId: m.model_id,
    name: m.name,
    label: MODEL_LABELS[m.model_id] || m.name,
    provider: m.provider,
    weight: m.weight,
  }));

  const built = [];
  const missing = [];

  for (let i = 0; i < CATEGORIES.length; i += 1) {
    const cfg = CATEGORIES[i];
    const qSlug = `${cfg.key}--${REGION_SLUG}`;
    log(`4.${i + 1}/${CATEGORIES.length}) ${cfg.key} (${cfg.short})`);
    try {
      const results = await apiGet(
        `/questions/${encodeURIComponent(qSlug)}/results`,
        { region_id: region.id },
        `results__${cfg.key}.json`,
      );
      const history = await apiGet(
        `/questions/${encodeURIComponent(qSlug)}/history`,
        { region_id: region.id, weeks: '6' },
        `history__${cfg.key}.json`,
      );
      built.push(aggregateCategory(cfg, results, history, region, panel));
    } catch (err) {
      missing.push({ key: cfg.key, error: String(err.message || err) });
      log(`   ✗ ${cfg.key}: ${err.message}`);
    }
  }

  const snapshot = {
    meta: {
      schema: 1,
      region: { id: region.id, slug: region.slug, name: region.name_ko || '평택시' },
      edition,
      editionLabel: edition ? `${edition} 에디션` : '',
      methodologyVersion: runs.meta?.methodology_version || null,
      window: built[0]?.window || null,
      source: 'GenRank.com',
      sourceLine: edition ? `출처: GenRank.com · ${edition} 에디션` : '출처: GenRank.com',
      disclaimer: 'AI 추천은 품질·판매 순위가 아닙니다. 화면의 순서는 공개된 API 응답을 자체 집계한 것이며, 공식 순위는 GenRank.com에서 확인하세요.',
      generatedAt: new Date().toISOString(),
      panel,
      groups: GROUPS,
      categories: CATEGORIES.map((c) => ({ key: c.key, name: c.name, short: c.short, group: c.group })),
      counts: {
        categories: built.length,
        apiCallsThisRun: REUSE_RAW ? 0 : calls.total,
      },
      note: '공개 스냅샷에는 업종별 상위 3곳의 미션 카드 정보(언급 AI 배지·인용 출처 요약·주간 변화)만 담습니다. 지수 전체는 재배포하지 않습니다.',
    },
    categories: built,
    missing,
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(snapshot, null, 2) + '\n');
  log(`\n완료: ${built.length}/${CATEGORIES.length} 업종 · API 호출 ${calls.total}회 · ${Math.round((Date.now() - started) / 1000)}초`);
  log(`출력: ${path.relative(ROOT, OUT_FILE)}`);
  if (missing.length) log('실패:', JSON.stringify(missing));
}

main().catch((err) => {
  console.error('실패:', err.message);
  process.exit(1);
});
