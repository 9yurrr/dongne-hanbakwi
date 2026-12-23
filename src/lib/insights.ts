import { categoryPath, placePath, snapshot } from './data';
import type { Category, Place, Snapshot } from './types';

export interface InsightLink {
  href: string;
  label: string;
  external?: boolean;
}

export interface InsightCard {
  id: string;
  kicker: string;
  title: string;
  body: string;
  /** 이 문장이 어떤 값에서 계산됐는지 — 화면에 그대로 적는다 (지어낸 수치 없음) */
  basis: string;
  links: InsightLink[];
}

export interface MoverRow {
  category: Category;
  place: Place;
  delta: number;
  prevAi: number;
  latestAi: number;
}

export interface WeeklyMovers {
  total: number;
  up: number;
  down: number;
  flat: number;
  risers: MoverRow[];
  fallers: MoverRow[];
  prevWeek: string | null;
  latestWeek: string | null;
}

interface Row {
  category: Category;
  place: Place;
}

function allRows(snap: Snapshot): Row[] {
  const rows: Row[] = [];
  for (const category of snap.categories) {
    for (const place of category.places) rows.push({ category, place });
  }
  return rows;
}

export function buildWeeklyMovers(snap: Snapshot = snapshot): WeeklyMovers {
  const rows = allRows(snap);
  const withDelta = rows.filter(
    (r) => r.place.weekly?.available && r.place.weekly.delta !== null && r.place.weekly.delta !== undefined,
  );
  const up = withDelta.filter((r) => (r.place.weekly.delta as number) > 0).length;
  const down = withDelta.filter((r) => (r.place.weekly.delta as number) < 0).length;
  const flat = withDelta.filter((r) => (r.place.weekly.delta as number) === 0).length;

  const toRow = (r: Row): MoverRow => ({
    category: r.category,
    place: r.place,
    delta: r.place.weekly.delta as number,
    prevAi: (r.place.weekly.prevAi as number) ?? 0,
    latestAi: (r.place.weekly.latestAi as number) ?? 0,
  });

  const risers = withDelta
    .filter((r) => (r.place.weekly.delta as number) > 0)
    .sort(
      (a, b) =>
        (b.place.weekly.delta as number) - (a.place.weekly.delta as number) ||
        b.place.mentions - a.place.mentions ||
        a.place.name.localeCompare(b.place.name, 'ko'),
    )
    .slice(0, 5)
    .map(toRow);

  const fallers = withDelta
    .filter((r) => (r.place.weekly.delta as number) < 0)
    .sort(
      (a, b) =>
        (a.place.weekly.delta as number) - (b.place.weekly.delta as number) ||
        b.place.mentions - a.place.mentions ||
        a.place.name.localeCompare(b.place.name, 'ko'),
    )
    .slice(0, 3)
    .map(toRow);

  let prevWeek: string | null = null;
  let latestWeek: string | null = null;
  for (const r of rows) {
    prevWeek = prevWeek ?? r.place.weekly?.prevWeek ?? null;
    latestWeek = latestWeek ?? r.place.weekly?.latestWeek ?? null;
  }

  return { total: rows.length, up, down, flat, risers, fallers, prevWeek, latestWeek };
}

/**
 * "이번 주 평택에서 발견한 의외의 사실" — 모두 data/pyeongtaek.json(GenRank API v2 응답을 집계한 스냅샷)에서
 * 자동 계산한다. 수치를 손으로 적지 않고 계산식(basis)을 함께 화면에 보여 준다.
 */
export function buildInsights(snap: Snapshot = snapshot): InsightCard[] {
  const rows = allRows(snap);
  const total = rows.length;
  const cards: InsightCard[] = [];

  // 1) 주간 상승폭 1위
  const risers = rows
    .filter((r) => r.place.weekly?.available && (r.place.weekly.delta ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.place.weekly.delta as number) - (a.place.weekly.delta as number) ||
        b.place.mentions - a.place.mentions ||
        a.place.name.localeCompare(b.place.name, 'ko'),
    );
  if (risers.length > 0) {
    const top = risers[0];
    const w = top.place.weekly;
    const ties = risers.filter((r) => r.place.weekly.delta === w.delta).length;
    cards.push({
      id: 'top-riser',
      kicker: '이번 주 최대 상승',
      title: `${top.place.name}, 지난주보다 ${w.delta}곳 더 불렸어요`,
      body: `평택 ${top.category.short} · 지난주 ${w.prevAi}곳 → 이번 주 ${w.latestAi}곳의 AI가 이 가게 이름을 불렀어요. 최근 4주 언급 ${top.place.mentions}회, AI ${top.place.aiOutOf}곳 중 ${top.place.aiCount}곳이 언급했어요.`,
      basis: `weekly.prevAi → latestAi 차이(▲${w.delta})가 ${total}곳 중 가장 큼${ties > 1 ? ` (공동 ${ties}곳)` : ''} · ${w.prevWeek} → ${w.latestWeek} 주간 히스토리`,
      links: [
        { href: placePath(top.category, top.place), label: '가게 상세 보기 →' },
        { href: top.category.genrankUrl, label: 'GenRank 업종 순위 ↗', external: true },
      ],
    });
  }

  // 2) AI끼리 의견이 가장 갈린 업종 vs 가장 한목소리인 업종
  const catStats = snap.categories
    .filter((c) => c.published && c.places.length > 0)
    .map((c) => {
      const avg = c.places.reduce((acc, p) => acc + p.aiCount, 0) / c.places.length;
      return { category: c, avg };
    })
    .sort((a, b) => a.avg - b.avg || a.category.short.localeCompare(b.category.short, 'ko'));
  if (catStats.length > 0) {
    const low = catStats[0];
    const high = catStats[catStats.length - 1];
    cards.push({
      id: 'most-split-category',
      kicker: 'AI끼리 가장 갈린 업종',
      title: `'${low.category.short}' — AI끼리 가장 갈렸어요 (평균 ${low.avg.toFixed(1)}/6곳)`,
      body: `상위 3곳의 이름을 부른 AI가 평균 ${low.avg.toFixed(1)}/6곳뿐이에요. 반대로 가장 한목소리인 업종 '${high.category.short}' 쪽은 평균 ${high.avg.toFixed(1)}/6곳이 이름을 불렀어요.`,
      basis: `정식 공개 업종 ${catStats.length}개의 상위 3곳 aiCount 평균(cells_4w·평택 지역 패널 6곳) 최솟값과 최댓값`,
      links: [
        { href: categoryPath(low.category), label: `${low.category.short} 카드 보기 →` },
        { href: low.category.genrankUrl, label: 'GenRank 업종 순위 ↗', external: true },
      ],
    });
  }

  // 3) 숨은 강자 — AI 수는 적은데 언급 횟수가 많은 곳 (mentions ÷ aiCount)
  const hidden = rows
    .filter((r) => r.place.aiCount > 0 && r.place.aiCount < r.place.aiOutOf)
    .map((r) => ({ ...r, perAi: r.place.mentions / r.place.aiCount }))
    .sort(
      (a, b) =>
        b.perAi - a.perAi || b.place.mentions - a.place.mentions || a.place.name.localeCompare(b.place.name, 'ko'),
    );
  if (hidden.length > 0) {
    const h = hidden[0];
    cards.push({
      id: 'hidden-strong',
      kicker: '숨은 강자',
      title: `${h.place.name}, AI ${h.place.aiCount}곳만 불렀는데 ${h.place.mentions}회 언급`,
      body: `평택 ${h.category.short} · 이름을 부른 AI는 ${h.place.aiOutOf}곳 중 ${h.place.aiCount}곳뿐이지만, 답변 안에서는 ${h.place.mentions}번 불렸어요. 한 AI가 평균 ${h.perAi.toFixed(1)}번 꼽은 셈이에요.`,
      basis: `mentions ÷ aiCount = ${h.place.mentions}÷${h.place.aiCount}=${h.perAi.toFixed(2)} · 만장일치(aiCount=${h.place.aiOutOf})가 아닌 ${total}곳 중 최댓값 · cells_4w.mentions`,
      links: [
        { href: placePath(h.category, h.place), label: '가게 상세 보기 →' },
        { href: h.place.entityUrl, label: 'GenRank 가게 페이지 ↗', external: true },
      ],
    });
  }

  // 4) AI 답변이 가장 많이 함께 인용한 도메인
  const domainTotals = new Map<string, { count: number; places: number }>();
  for (const r of rows) {
    for (const c of r.place.citations) {
      const cur = domainTotals.get(c.domain) ?? { count: 0, places: 0 };
      cur.count += c.count;
      cur.places += 1;
      domainTotals.set(c.domain, cur);
    }
  }
  const domains = [...domainTotals.entries()].sort(
    (a, b) => b[1].count - a[1].count || b[1].places - a[1].places || a[0].localeCompare(b[0]),
  );
  if (domains.length > 0) {
    const [firstDomain, first] = domains[0];
    const second = domains[1];
    cards.push({
      id: 'citation-lead',
      kicker: 'AI 답변의 인용 1위',
      title: `AI 답변은 '${firstDomain}'을 가장 많이 함께 인용했어요`,
      body: `${first.places}곳을 언급한 답변의 함께 인용 상위 3개 도메인을 모두 합치면 ${first.count}회로 1위${second ? `, 2위 ${second[0]} ${second[1].count}회` : ''}예요.`,
      basis: `data/pyeongtaek.json 의 citations(가게별 함께 인용 상위 3개 도메인)를 도메인별로 합산 · 상위 ${Math.min(3, domains.length)}개: ${domains
        .slice(0, 3)
        .map(([d, v]) => `${d} ${v.count}회`)
        .join(', ')}`,
      links: [{ href: '/#categories', label: '업종별 가게 보기 →' }],
    });
  }

  // 5) 이번 주 변동 요약 (상승·하락·그대로 개수)
  const movers = buildWeeklyMovers(snap);
  const worst = movers.fallers[0];
  cards.push({
    id: 'weekly-mood',
    kicker: '지난 주와 비교하면',
    title: `${total}곳 중 ${movers.up}곳이 더 많이 불렸어요`,
    body: `지난주보다 이름을 부른 AI 수가 늘어난 곳 ${movers.up}곳, 줄어든 곳 ${movers.down}곳, 그대로인 곳 ${movers.flat}곳.${worst ? ` 이번 주 가장 크게 내린 곳은 ${worst.place.name}(${worst.prevAi} → ${worst.latestAi}곳)이에요.` : ''}`,
    basis: `weekly.delta > 0 / < 0 / = 0 개수 · ${movers.prevWeek ?? '지난주'} → ${movers.latestWeek ?? snap.meta.edition} · ${total}곳`,
    links: [
      { href: '#weekly-movers', label: '지난 주 대비 변동 자세히 보기 →' },
      { href: '#categories', label: '평택 23개 업종 보기' },
    ],
  });

  return cards;
}
