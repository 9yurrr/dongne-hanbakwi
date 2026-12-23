import type { InsightCard } from '@/lib/insights';

interface Props {
  cards: InsightCard[];
  edition: string;
  prevWeek: string | null;
  windowFrom?: string;
  windowTo?: string;
  panelSize: number;
}

export function InsightCards({ cards, edition, prevWeek, windowFrom, windowTo, panelSize }: Props) {
  if (cards.length === 0) return null;
  return (
    <section className="section insights" id="insights" aria-labelledby="insights-title">
      <div className="wrap">
        <p className="section-kicker">이번 주 발견</p>
        <h2 className="section-title" id="insights-title">
          이번 주 평택에서 발견한 의외의 사실
        </h2>
        <p className="section-lede">
          모두 GenRank API v2 응답을 집계한 <code>data/pyeongtaek.json</code>에서 자동 계산했습니다. 어떤 값을 어떻게
          계산했는지 근거를 카드마다 함께 적었어요.
        </p>

        <ol className="insight-grid">
          {cards.map((card, i) => (
            <li key={card.id} className={`insight-card insight-card-${card.id}`} data-insight={card.id}>
              <p className="insight-kicker">
                <span className="insight-no" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {card.kicker}
              </p>
              <h3 className="insight-title">{card.title}</h3>
              <p className="insight-body">{card.body}</p>
              <p className="insight-basis">
                <span className="insight-basis-mark">계산 근거</span>
                {card.basis}
              </p>
              <div className="insight-links">
                {card.links.map((l) =>
                  l.external ? (
                    <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="insight-link">
                      {l.label}
                    </a>
                  ) : (
                    <a key={l.href} href={l.href} className="insight-link">
                      {l.label}
                    </a>
                  ),
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className="fine-note">
          * 모든 수치는 측정 주 {edition} 에디션
          {windowFrom && windowTo ? `(최근 4주 창 ${windowFrom} ~ ${windowTo}, 평택 지역 패널 AI ${panelSize}곳)` : ''} 기준입니다.
          {prevWeek ? ` 지난주 비교는 직전 측정 주 ${prevWeek}과 비교한 값이에요.` : ''} 출처: GenRank.com.
        </p>
      </div>
    </section>
  );
}
