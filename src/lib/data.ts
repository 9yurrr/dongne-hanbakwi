import raw from '../../data/pyeongtaek.json';
import type { Category, Place, Snapshot } from './types';

export const snapshot = raw as unknown as Snapshot;

export const REGION_SLUG = snapshot.meta.region.slug;

export function getCategory(key: string): Category | undefined {
  return snapshot.categories.find((c) => c.key === key);
}

export function getPlace(leaf: string, entitySlug: string): { category: Category; place: Place } | undefined {
  const category = getCategory(leaf);
  if (!category) return undefined;
  const place = category.places.find((p) => p.slug === entitySlug);
  if (!place) return undefined;
  return { category, place };
}

export function getCategoryForSlug(entitySlug: string): Category | undefined {
  return snapshot.categories.find((c) => c.places.some((p) => p.slug === entitySlug));
}

export function categoriesInGroup(groupId: string): Category[] {
  return snapshot.categories.filter((c) => c.group === groupId);
}

export function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export function formatWindow(c: Category): string {
  if (!c.window) return '';
  return `${c.window.from} ~ ${c.window.to}`;
}

export function mapSearchUrls(name: string, regionName = snapshot.meta.region.name.replace('시', '')) {
  const q = `${name} ${regionName}`;
  return {
    naver: `https://map.naver.com/p/search/${encodeURIComponent(q)}`,
    kakao: `https://map.kakao.com/link/search/${encodeURIComponent(q)}`,
  };
}

export function placePath(category: Category, place: Place): string {
  return `/r/${REGION_SLUG}/${category.key}/${encodeURIComponent(place.slug)}/`;
}

export function categoryPath(category: Category): string {
  return `/r/${REGION_SLUG}/${category.key}/`;
}

/** 'YYYY-MM-DD' 에 일수를 더한다 (UTC 달력 기준) */
export function addDays(dateText: string, days: number): string {
  const d = new Date(`${dateText}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateText;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 다음 측정 주(에디션) 날짜 — 현재 에디션 + 7일 (일요일 측정 주) */
export function nextEditionOf(edition: string): string {
  return addDays(edition, 7);
}
