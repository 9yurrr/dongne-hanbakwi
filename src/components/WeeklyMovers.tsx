import { placePath } from '@/lib/data';
import type { WeeklyMovers as Movers } from '@/lib/insights';

export function WeeklyMovers({ movers, edition }: { movers: Movers; edition: string }) {
  return (
    <section className="section movers" id="weekly-movers" aria-labelledby="movers-title">
      <div className="wrap">
        <p className="section-kicker">지난 주 대비 변동</p>
        <h2 className="section-title" id="movers-title">
          지난주와 이번 주, 이름을 부른 AI 수가 바뀐 곳
        </h2>
        <p className="section-lede">
          {movers.prevWeek ? `${movers.prevWeek} → ${movers.latestWeek ?? edition}` : edition} 주간 히스토리에서
          이름을 부른 AI 수(평택 지역 패널 6곳 기준)를 비교했어요. {movers.total}곳 중 <strong>{movers.up}곳 ▲</strong> ·{' '}
          <strong>{movers.down}곳 ▼</strong> · {movers.flat}곳 그대로.
        </p>

        <div className="movers-grid">
          <div className="movers-col movers-up">
            <h3>이번 주 더 많이 불린 곳</h3>
            <ol className="mover-list">
              {movers.risers.map((m) => (
                <li key={m.place.id} className="mover-item">
                  <a href={placePath(m.category, m.place)} className="mover-link">
                    <span className="mover-name">{m.place.name}</span>
                    <span className="mover-cat">{m.category.short}</span>
                    <span className="mover-delta is-up">
                      {m.prevAi} → {m.latestAi}곳 <strong>▲{m.delta}</strong>
                    </span>
                  </a>
                  <a
                    className="mover-genrank"
                    href={m.place.entityUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${m.place.name} GenRank.com 페이지 (새 창)`}
                  >
                    GenRank ↗
                  </a>
                </li>
              ))}
            </ol>
          </div>

          <div className="movers-col movers-down">
            <h3>이번 주 덜 불린 곳</h3>
            <ol className="mover-list">
              {movers.fallers.map((m) => (
                <li key={m.place.id} className="mover-item">
                  <a href={placePath(m.category, m.place)} className="mover-link">
                    <span className="mover-name">{m.place.name}</span>
                    <span className="mover-cat">{m.category.short}</span>
                    <span className="mover-delta is-down">
                      {m.prevAi} → {m.latestAi}곳 <strong>▼{Math.abs(m.delta)}</strong>
                    </span>
                  </a>
                  <a
                    className="mover-genrank"
                    href={m.place.entityUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${m.place.name} GenRank.com 페이지 (새 창)`}
                  >
                    GenRank ↗
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <p className="fine-note">
          * 계산 근거: <code>data/pyeongtaek.json</code> 각 가게의 <code>weekly.prevAi</code> →{' '}
          <code>weekly.latestAi</code> 차이(상승 {movers.up}곳, 하락 {movers.down}곳, 변동 없음 {movers.flat}곳, 합계{' '}
          {movers.total}곳). 측정 주 {edition} 에디션 · 출처: GenRank.com.
        </p>
      </div>
    </section>
  );
}
