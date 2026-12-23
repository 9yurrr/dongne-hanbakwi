import type { Mission } from './mission';

export const STORAGE_KEYS = {
  activeMission: 'dongne-hanbakwi.v1.activeMission',
  stamps: 'dongne-hanbakwi.v1.stamps',
  completions: 'dongne-hanbakwi.v1.completions',
  lastCompletion: 'dongne-hanbakwi.v1.lastCompletion',
  lastSeenEdition: 'dongne-hanbakwi.v1.lastSeenEdition',
} as const;

export interface Stamp {
  placeId: string;
  name: string;
  categoryShort: string;
  visitedAt: string;
  memo?: string;
  photo?: string;
}

export type StampMap = Record<string, Stamp>;

export interface CompletionStop {
  placeId: string;
  name: string;
  categoryShort: string;
  aiCount: number;
  aiOutOf: number;
  visitedAt?: string;
}

export interface Completion {
  id: string;
  missionId: string;
  title: string;
  subtitle: string;
  companion: string;
  theme: string;
  edition: string;
  completedAt: string;
  stops: CompletionStop[];
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function readActiveMission(): Mission | null {
  if (typeof window === 'undefined') return null;
  return safeParse<Mission>(window.localStorage.getItem(STORAGE_KEYS.activeMission));
}

export function saveActiveMission(mission: Mission): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEYS.activeMission, JSON.stringify(mission));
}

export function clearActiveMission(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEYS.activeMission);
}

export function readStamps(): StampMap {
  if (typeof window === 'undefined') return {};
  return safeParse<StampMap>(window.localStorage.getItem(STORAGE_KEYS.stamps)) ?? {};
}

export function writeStamps(map: StampMap): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEYS.stamps, JSON.stringify(map));
}

export function saveStamp(stamp: Stamp): StampMap {
  const map = readStamps();
  map[stamp.placeId] = stamp;
  writeStamps(map);
  return map;
}

export function removeStamp(placeId: string): StampMap {
  const map = readStamps();
  delete map[placeId];
  writeStamps(map);
  return map;
}

export function readCompletions(): Completion[] {
  if (typeof window === 'undefined') return [];
  return safeParse<Completion[]>(window.localStorage.getItem(STORAGE_KEYS.completions)) ?? [];
}

export function writeCompletions(list: Completion[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEYS.completions, JSON.stringify(list));
}

export function readLastCompletion(): Completion | null {
  if (typeof window === 'undefined') return null;
  return safeParse<Completion>(window.localStorage.getItem(STORAGE_KEYS.lastCompletion));
}

export function saveLastCompletion(c: Completion): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEYS.lastCompletion, JSON.stringify(c));
}

export function upsertCompletion(c: Completion): Completion[] {
  const list = readCompletions().filter((x) => x.missionId !== c.missionId);
  list.unshift(c);
  writeCompletions(list.slice(0, 30));
  saveLastCompletion(c);
  return list;
}

export function makeCompletion(mission: Mission, stamps: StampMap): Completion {
  const completedAt = new Date().toISOString();
  return {
    id: `c_${Date.now().toString(36)}`,
    missionId: mission.id,
    title: mission.title,
    subtitle: mission.subtitle,
    companion: mission.companion,
    theme: mission.theme,
    edition: mission.edition,
    completedAt,
    stops: mission.stops.map((s) => ({
      placeId: s.placeId,
      name: s.name,
      categoryShort: s.categoryShort,
      aiCount: s.aiCount,
      aiOutOf: s.aiOutOf,
      visitedAt: stamps[s.placeId]?.visitedAt,
    })),
  };
}

// ---------------------------------------------------------------------------
// 완주 카드 공유 링크 (?c=...) — 짧은 키로 압축한 base64url
// ---------------------------------------------------------------------------
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

interface CompactCompletion {
  i: string;
  m: string;
  t: string;
  s: string;
  e: string;
  d: string;
  p: [string, string, number, number, string][];
}

export function encodeCompletion(c: Completion): string {
  const compact: CompactCompletion = {
    i: c.id,
    m: c.missionId,
    t: c.title,
    s: c.subtitle,
    e: c.edition,
    d: c.completedAt,
    p: c.stops.map((s) => [s.placeId, s.name, s.aiCount, s.aiOutOf, s.categoryShort] as [string, string, number, number, string]),
  };
  return toBase64Url(JSON.stringify(compact));
}

export function decodeCompletion(param: string): Completion | null {
  try {
    const raw = JSON.parse(fromBase64Url(param)) as CompactCompletion;
    if (!raw || !Array.isArray(raw.p)) return null;
    return {
      id: raw.i || 'shared',
      missionId: raw.m || 'shared',
      title: raw.t || '평택 주말 원정',
      subtitle: raw.s || '',
      companion: '',
      theme: '',
      edition: raw.e || '',
      completedAt: raw.d || new Date().toISOString(),
      stops: raw.p.map((row) => ({
        placeId: row[0],
        name: row[1],
        aiCount: row[2],
        aiOutOf: row[3],
        categoryShort: row[4],
        visitedAt: undefined,
      })),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 사진 인증: 기기 안에서만 줄여서 저장 (최대 640px, JPEG)
// ---------------------------------------------------------------------------
export async function resizePhotoToDataUrl(file: File, maxSide = 640): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('사진을 읽지 못했어요'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('사진을 열지 못했어요'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas를 만들지 못했어요');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${week}) ${hh}:${mm}`;
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${week})`;
}
