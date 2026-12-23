#!/usr/bin/env node
/**
 * GenRank API v2 → 평택(gg-pyeongtaek) 스냅샷 생성기
 *
 * - 키는 환경변수 GENRANK_API_KEY 로만 읽는다. 출력·파일 어디에도 남기지 않는다.
 * - 원본 응답은 data/raw/ (gitignore) 에만 저장하고,
 *   공개 스냅샷 data/pyeongtaek.json 에는 '상위 3곳 미션 카드 + AI 배지 + 출처 요약'만 담는다.
 * - 호출 수: /regions 1 + /runs 1 + /models 1 + 업종 수 × 2 (results + history).
 * - 집계·업종·테마 정의는 lib/genrank-core.mjs (서버 함수 /api/genrank 와 공용) 에서 가져온다.
 *
 * 사용:
 *   GENRANK_API_KEY=... node scripts/fetch-region.mjs
 *   GENRANK_API_KEY=... node scripts/fetch-region.mjs --reuse-raw   # 새 호출 없이 재가공
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  API_BASE,
  LANGUAGE,
  REGION_SLUG,
  CATEGORIES,
  GROUPS,
  MODEL_LABELS,
  aggregateCategory,
} from '../lib/genrank-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const OUT_FILE = path.join(ROOT, 'data', 'pyeongtaek.json');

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
      built.push(aggregateCategory(cfg, results, history, region));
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
