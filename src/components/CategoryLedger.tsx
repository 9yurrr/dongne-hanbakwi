'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

export interface LedgerItem {
  key: string;
  name: string;
  short: string;
  group: string;
  published: boolean;
  topName: string | null;
  topAiCount?: number;
  topAiOut?: number;
  href: string;
  genrankUrl: string;
}

export interface LedgerGroup {
  id: string;
  name: string;
  line: string;
}

/**
 * 홈의 업종 원장(ledger) + 업종·가게 이름 찾기 필터.
 * 첫 HTML에는 23개 업종이 그대로 렌더(SSG)되고, 검색어는 브라우저에서 거른다.
 * 검색 결과가 0건이면 안내와 함께 "검색어 지우기" 초기화 버튼을 보여 준다.
 */
export function CategoryLedger({ groups, items }: { groups: LedgerGroup[]; items: LedgerItem[] }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const matched = useMemo(() => {
    if (!q) return items;
    return items.filter((it) => {
      const hay = `${it.short} ${it.name} ${it.topName ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, q]);

  const matchedKeys = useMemo(() => new Set(matched.map((m) => m.key)), [matched]);

  return (
    <div className="ledger-wrap" data-ledger>
      <div className="ledger-search">
        <label className="ledger-search-label" htmlFor="ledger-q">
          업종·가게 이름으로 찾기
        </label>
        <div className="ledger-search-row">
          <input
            id="ledger-q"
            type="search"
            className="ledger-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 카페, 캠핑장, 메인스트리트"
            autoComplete="off"
            enterKeyHint="search"
          />
          {query ? (
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setQuery('')}>
              검색어 지우기
            </button>
          ) : null}
        </div>
        <p className="ledger-search-count" aria-live="polite">
          {q ? `${matched.length} / ${items.length}개 업종` : `평택 ${items.length}개 업종`}
        </p>
      </div>

      {q && matched.length === 0 ? (
        <div className="empty-state ledger-empty" role="status" data-ledger-empty>
          <p>
            <strong>&lsquo;{query.trim()}&rsquo;</strong>에 맞는 업종이나 대표 가게를 찾지 못했어요.
          </p>
          <p className="empty-sub">업종 이름(카페·캠핑장·미용실…)이나 대표 가게 이름으로 다시 찾아보세요.</p>
          <button type="button" className="btn btn-primary" onClick={() => setQuery('')}>
            검색어 지우기 (전체 {items.length}개 업종 보기)
          </button>
        </div>
      ) : (
        <div className="ledger-groups">
          {groups.map((group, gi) => {
            const cats = items.filter((it) => it.group === group.id && matchedKeys.has(it.key));
            if (cats.length === 0) return null;
            return (
              <section className="ledger-group" key={group.id} aria-labelledby={`group-${group.id}`}>
                <header className="ledger-head">
                  <span className="ledger-part">Part {String(gi + 1).padStart(2, '0')}</span>
                  <h3 id={`group-${group.id}`}>{group.name}</h3>
                  <p>{group.line}</p>
                </header>
                <ul className="ledger">
                  {cats.map((c) => (
                    <li key={c.key} className="ledger-item">
                      <Link href={c.href} className="ledger-row">
                        <span className="ledger-cat">
                          {c.short}
                          {!c.published ? <span className="tag tag-temp">임시 집계</span> : null}
                        </span>
                        <span className="ledger-leader" aria-hidden="true" />
                        <span className="ledger-top">{c.topName ?? '준비 중'}</span>
                        {c.topName ? (
                          <span
                            className="ledger-ai"
                            aria-label={`AI ${c.topAiOut ?? 0}곳 중 ${c.topAiCount ?? 0}곳 언급`}
                          >
                            AI {c.topAiCount ?? 0}/{c.topAiOut ?? 0}
                          </span>
                        ) : null}
                        <span className="ledger-arrow" aria-hidden="true">
                          →
                        </span>
                      </Link>
                      <a
                        className="ledger-genrank"
                        href={c.genrankUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${c.short} GenRank.com 공식 순위 보기 (새 창)`}
                      >
                        GenRank ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
