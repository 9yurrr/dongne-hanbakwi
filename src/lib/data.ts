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
