/** Type declarations for lib/genrank-core.mjs (shared by scripts, Netlify Function, and Next app). */

export const API_BASE: string;
export const LANGUAGE: string;
export const REGION_SLUG: string;

export interface CoreCategoryConfig {
  key: string;
  name: string;
  short: string;
  group: string;
  budget: ('light' | 'hearty')[];
  mobility: ('walk' | 'car')[];
}
export interface CoreGroupDef {
  id: string;
  name: string;
  line: string;
}
export interface CoreCompanionDef {
  id: 'solo' | 'couple' | 'friends' | 'family';
  name: string;
  withLabel: string;
  line: string;
}
export interface CoreThemeDef {
  id: 'taste' | 'beauty' | 'active' | 'outing' | 'life';
  name: string;
  line: string;
  picks: Record<'solo' | 'couple' | 'friends' | 'family', string[]>;
  pool: string[];
}
export interface CoreFilterDef {
  id: string;
  name: string;
  line: string;
}

export const CATEGORIES: CoreCategoryConfig[];
export const GROUPS: CoreGroupDef[];
export const MODEL_LABELS: Record<string, string>;
export const COMPANIONS: CoreCompanionDef[];
export const BUDGETS: CoreFilterDef[];
export const TRANSPORTS: CoreFilterDef[];
export const THEMES: CoreThemeDef[];

export function categoryConfig(key: string): CoreCategoryConfig | null;
export function companionDef(id: string): CoreCompanionDef;
export function themeDef(id: string): CoreThemeDef;
export function normalizeBudget(value: string | null | undefined): string;
export function normalizeTransport(value: string | null | undefined): string;
export function labelOfModel(model: { model_id?: string; name?: string }): string;
export function hashString(input: string): number;
export function pickIndex(seedText: string, length: number): number;
export function mapSearchUrls(name: string, regionName?: string): { naver: string; kakao: string };
export function candidateCategoryKeys(args: {
  companion: string;
  theme: string;
  budget?: string;
  transport?: string;
}): string[];

export interface CoreCourseArgs {
  companion: string;
  theme: string;
  seed?: number;
  budget?: string;
  transport?: string;
  edition?: string;
  categories: unknown[];
}

export function buildCourse(args: CoreCourseArgs): {
  id: string;
  companion: string;
  theme: string;
  seed: number;
  budget: string;
  transport: string;
  title: string;
  subtitle: string;
  edition: string;
  stops: unknown[];
  empty: boolean;
  shortened: boolean;
  requestedStops: number;
  matchedCategories: number;
};

export function nextCourseSeed(args: CoreCourseArgs, currentSignature: string): number;
export function aggregateCategory(
  cfg: CoreCategoryConfig,
  results: unknown,
  history: unknown,
  region: unknown,
): unknown;
export function weeklyTrend(entityId: string, history: unknown, panelIds: Set<string>): unknown;
