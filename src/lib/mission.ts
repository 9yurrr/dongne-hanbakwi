import { getCategory, mapSearchUrls, placePath, snapshot } from './data';
import type { Category, Place } from './types';

export type CompanionId = 'solo' | 'couple' | 'friends' | 'family';

export interface CompanionDef {
  id: CompanionId;
  name: string;
  withLabel: string;
  line: string;
}

export const COMPANIONS: CompanionDef[] = [
  { id: 'solo', name: '혼자', withLabel: '혼자 떠나는', line: '내 속도대로 천천히, 한 곳에 오래 머무는 주말' },
  { id: 'couple', name: '연인', withLabel: '연인과 함께하는', line: '둘이 걷기 좋고, 사진 남기기 좋은 곳' },
  { id: 'friends', name: '친구', withLabel: '친구와 함께하는', line: '수다 떨고 웃을 곳, 같이 가야 재밌는 곳' },
  { id: 'family', name: '가족', withLabel: '가족과 함께하는', line: '아이도 부모님도 함께 편한 곳' },
];

export type ThemeId = 'taste' | 'beauty' | 'active' | 'outing' | 'life';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  line: string;
  picks: Record<CompanionId, [string, string, string]>;
}

/**
 * 동행(누구와) × 테마(어떤 하루) → 3개 업종 코스.
 * 업종 순서가 '가는 순서'이고, 장소는 시드 해시로 상위 3곳 중 하나를 고른다.
 * (같은 사람에게 늘 같은 결과를 주지 않도록, 다시 뽑으면 시드가 바뀐다)
 */
export const THEMES: ThemeDef[] = [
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
  },
];

export interface MissionStop {
  order: number;
  categoryKey: string;
  categoryName: string;
  categoryShort: string;
  published: boolean;
  placeId: string;
  slug: string;
  name: string;
  aiCount: number;
  aiOutOf: number;
  aiLabels: string[];
  weeklySummary: string;
  citations: { domain: string; count: number }[];
  entityUrl: string;
  localUrl: string;
  mapNaver: string;
  mapKakao: string;
  genrankCategoryUrl: string;
  questionText: string;
}

export interface Mission {
  id: string;
  companion: CompanionId;
  theme: ThemeId;
  seed: number;
  title: string;
  subtitle: string;
  edition: string;
  stops: MissionStop[];
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function toStop(cat: Category, place: Place, order: number): MissionStop {
  const maps = mapSearchUrls(place.name);
  return {
    order,
    categoryKey: cat.key,
    categoryName: cat.name,
    categoryShort: cat.short,
    published: cat.published,
    placeId: place.id,
    slug: place.slug,
    name: place.name,
    aiCount: place.aiCount,
    aiOutOf: place.aiOutOf,
    aiLabels: place.aiModels.map((m) => m.label),
    weeklySummary: place.weekly.summary,
    citations: place.citations,
    entityUrl: place.entityUrl,
    localUrl: placePath(cat, place),
    mapNaver: maps.naver,
    mapKakao: maps.kakao,
    genrankCategoryUrl: cat.genrankUrl,
    questionText: cat.question.text,
  };
}

function pickIndex(seedText: string, length: number): number {
  if (length <= 1) return 0;
  return hashString(seedText) % length;
}

export function buildMission(companion: CompanionId, themeId: ThemeId, seed: number): Mission {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const companionDef = COMPANIONS.find((c) => c.id === companion) ?? COMPANIONS[0];

  const picked = theme.picks[companionDef.id]
    .map((key) => getCategory(key))
    .filter((c): c is Category => Boolean(c && c.places.length > 0));

  // 데이터가 빠진 업종이 있으면 같은 묶음의 다른 업종으로 채운다.
  if (picked.length < 3) {
    for (const c of snapshot.categories) {
      if (picked.length >= 3) break;
      if (!c.places.length) continue;
      if (picked.some((p) => p.key === c.key)) continue;
      picked.push(c);
    }
  }

  const stops: MissionStop[] = [];
  const usedNames = new Set<string>();
  picked.slice(0, 3).forEach((cat, i) => {
    const n = cat.places.length;
    let idx = pickIndex(`${snapshot.meta.edition}|${companionDef.id}|${theme.id}|${seed}|${cat.key}`, n);
    let guard = 0;
    while (n > 1 && usedNames.has(cat.places[idx].name) && guard < n) {
      idx = (idx + 1) % n;
      guard += 1;
    }
    const place = cat.places[idx];
    usedNames.add(place.name);
    stops.push(toStop(cat, place, i + 1));
  });

  return {
    id: `${theme.id}-${companionDef.id}-${seed}`,
    companion: companionDef.id,
    theme: theme.id,
    seed,
    title: `${companionDef.withLabel} ${theme.name}`,
    subtitle: theme.line,
    edition: snapshot.meta.edition,
    stops,
  };
}

export function missionSignature(m: Mission): string {
  return m.stops.map((s) => s.slug).join('|');
}

/** '다른 코스 다시 뽑기': 지금 코스와 다른 조합이 나올 때까지 시드를 올린다. */
export function rerollMission(current: Mission): Mission {
  const sig = missionSignature(current);
  for (let add = 1; add <= 40; add += 1) {
    const next = buildMission(current.companion, current.theme, current.seed + add);
    if (missionSignature(next) !== sig) return next;
  }
  return buildMission(current.companion, current.theme, current.seed + 1);
}

export function defaultSeed(now = new Date()): number {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return hashString(`${y}-${m}-${d}`) % 1000;
}

export function parseMissionQuery(params: {
  with?: string | null;
  theme?: string | null;
  seed?: string | null;
}): { companion: CompanionId; theme: ThemeId; seed: number } | null {
  const companion = COMPANIONS.find((c) => c.id === params.with)?.id;
  const theme = THEMES.find((t) => t.id === params.theme)?.id;
  if (!companion || !theme) return null;
  const seedNum = Number(params.seed);
  const seed = Number.isFinite(seedNum) && seedNum >= 0 ? Math.floor(seedNum) : 0;
  return { companion, theme, seed };
}

export function missionQuery(m: Pick<Mission, 'companion' | 'theme' | 'seed'>): string {
  return `with=${m.companion}&theme=${m.theme}&seed=${m.seed}`;
}
