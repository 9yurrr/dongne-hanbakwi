import {
  COMPANIONS as CORE_COMPANIONS,
  THEMES as CORE_THEMES,
  BUDGETS as CORE_BUDGETS,
  TRANSPORTS as CORE_TRANSPORTS,
  buildCourse,
  candidateCategoryKeys,
  hashString,
  nextCourseSeed,
} from '../../lib/genrank-core.mjs';
import { snapshot } from './data';
import type { WeeklyTrend } from './types';

export type CompanionId = 'solo' | 'couple' | 'friends' | 'family';
export type ThemeId = 'taste' | 'beauty' | 'active' | 'outing' | 'life';
export type BudgetId = 'any' | 'light' | 'hearty';
export type TransportId = 'any' | 'walk' | 'car';

export interface CompanionDef {
  id: CompanionId;
  name: string;
  withLabel: string;
  line: string;
}

export const COMPANIONS: CompanionDef[] = CORE_COMPANIONS as unknown as CompanionDef[];

export interface ThemeDef {
  id: ThemeId;
  name: string;
  line: string;
  picks: Record<CompanionId, [string, string, string]>;
  pool?: string[];
}

/**
 * 동행(누구와) × 테마(어떤 하루) → 3개 업종 코스.
 * 예산·이동수단 필터까지 더하면 같은 테마에서도 후보 업종과 장소가 달라진다.
 * (정의는 lib/genrank-core.mjs — 서버 함수 /api/genrank 와 같은 코어를 쓴다)
 */
export const THEMES: ThemeDef[] = CORE_THEMES as unknown as ThemeDef[];

export interface BudgetDef {
  id: BudgetId;
  name: string;
  line: string;
}

export const BUDGETS: BudgetDef[] = CORE_BUDGETS as unknown as BudgetDef[];

export interface TransportDef {
  id: TransportId;
  name: string;
  line: string;
}

export const TRANSPORTS: TransportDef[] = CORE_TRANSPORTS as unknown as TransportDef[];

export interface MissionStop {
  order: number;
  categoryKey: string;
  categoryName: string;
  categoryShort: string;
  categoryGroup?: string;
  published: boolean;
  placeId: string;
  slug: string;
  name: string;
  aiCount: number;
  aiOutOf: number;
  aiLabels: string[];
  mentions?: number;
  weeklySummary: string;
  weekly?: WeeklyTrend;
  citations: { domain: string; count: number }[];
  entityUrl: string;
  localUrl: string;
  mapNaver: string;
  mapKakao: string;
  genrankCategoryUrl: string;
  genrankCategoryRankUrl?: string;
  questionUrl?: string;
  questionText: string;
}

export interface Mission {
  id: string;
  companion: CompanionId;
  theme: ThemeId;
  seed: number;
  budget?: BudgetId;
  transport?: TransportId;
  title: string;
  subtitle: string;
  edition: string;
  stops: MissionStop[];
  /** 필터에 맞는 업종이 하나도 없을 때 true (빈 결과 안내 + 필터 초기화) */
  empty?: boolean;
  /** 필터 때문에 3곳을 못 채웠을 때 true */
  shortened?: boolean;
  matchedCategories?: number;
}

export function missionSignature(m: Mission): string {
  return m.stops.map((s) => s.slug).join('|');
}

/**
 * 스냅샷 기준 코스 만들기 (API를 부를 수 없을 때의 클라이언트 폴백 · 공유 링크 즉시 표시용).
 * 실시간 경로는 /api/genrank 가 같은 코어로 만든 코스를 돌려준다.
 */
export function buildMission(
  companion: CompanionId,
  themeId: ThemeId,
  seed: number,
  budget: BudgetId = 'any',
  transport: TransportId = 'any',
): Mission {
  return buildCourse({
    companion,
    theme: themeId,
    seed,
    budget,
    transport,
    edition: snapshot.meta.edition,
    categories: snapshot.categories,
  }) as unknown as Mission;
}

/** '다른 코스 다시 뽑기': 지금 코스와 다른 조합이 나올 때까지 시드를 올린다. */
export function rerollMission(current: Mission): Mission {
  const sig = missionSignature(current);
  const budget = current.budget ?? 'any';
  const transport = current.transport ?? 'any';
  const nextSeed = nextCourseSeed(
    {
      companion: current.companion,
      theme: current.theme,
      seed: current.seed,
      budget,
      transport,
      edition: snapshot.meta.edition,
      categories: snapshot.categories,
    },
    sig,
  );
  return buildMission(current.companion, current.theme, nextSeed, budget, transport);
}

export function defaultSeed(now = new Date()): number {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return hashString(`${y}-${m}-${d}`) % 1000;
}

export interface ParsedMissionQuery {
  companion: CompanionId;
  theme: ThemeId;
  seed: number;
  budget: BudgetId;
  transport: TransportId;
}

export function parseMissionQuery(params: {
  with?: string | null;
  theme?: string | null;
  seed?: string | null;
  budget?: string | null;
  transport?: string | null;
}): ParsedMissionQuery | null {
  const companion = COMPANIONS.find((c) => c.id === params.with)?.id;
  const theme = THEMES.find((t) => t.id === params.theme)?.id;
  if (!companion || !theme) return null;
  const seedNum = Number(params.seed);
  const seed = Number.isFinite(seedNum) && seedNum >= 0 ? Math.floor(seedNum) : 0;
  const budget = (BUDGETS.find((b) => b.id === params.budget)?.id ?? 'any') as BudgetId;
  const transport = (TRANSPORTS.find((t) => t.id === params.transport)?.id ?? 'any') as TransportId;
  return { companion, theme, seed, budget, transport };
}

export function missionQuery(
  m: Pick<Mission, 'companion' | 'theme' | 'seed' | 'budget' | 'transport'>,
): string {
  const budget = m.budget ?? 'any';
  const transport = m.transport ?? 'any';
  return `with=${m.companion}&theme=${m.theme}&seed=${m.seed}&budget=${budget}&transport=${transport}`;
}

/** /api/genrank 미션 요청 주소 (같은 조건이면 실시간·스냅샷 모두 같은 코스) */
export function missionApiUrl(m: Pick<Mission, 'companion' | 'theme' | 'seed' | 'budget' | 'transport'>): string {
  return `/api/genrank?${missionQuery(m)}`;
}

/** 예산·이동수단까지 반영한 후보 업종 순서 (미리보기 문구용) */
export function previewCategoryKeys(
  companion: CompanionId,
  theme: ThemeId,
  budget: BudgetId,
  transport: TransportId,
): string[] {
  return candidateCategoryKeys({ companion, theme, budget, transport });
}
