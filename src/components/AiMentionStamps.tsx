import { snapshot } from '@/lib/data';

interface AiModelDetail {
  modelId: string;
  label: string;
  mentions: number;
  meanRank: number | null;
}

/**
 * 이 가게를 언급한 AI 서비스 배지.
 * 지역 패널 6곳 중 언급한 곳은 잉크 도장처럼, 언급이 없는 곳은 옅은 점선으로 보여 준다.
 */
export function AiMentionStamps({
  labels,
  details,
  size = 'sm',
}: {
  labels: string[];
  details?: AiModelDetail[];
  size?: 'sm' | 'md';
}) {
  const panel = snapshot.meta.panel;
  return (
    <ul className={`ai-stamps ai-stamps--${size}`} aria-label={`이 가게를 언급한 AI ${labels.length}곳`}>
      {panel.map((m) => {
        const on = labels.includes(m.label);
        const detail = details?.find((d) => d.modelId === m.modelId);
        return (
          <li
            key={m.modelId}
            className={`ai-stamp ${on ? 'is-on' : 'is-off'}`}
            title={on ? `${m.label}: 언급` : `${m.label}: 최근 4주 창 언급 없음`}
          >
            <span className="ai-stamp-name">{m.label}</span>
            {size === 'md' && on && detail ? (
              <span className="ai-stamp-count">4주 중 {detail.mentions}회 언급</span>
            ) : null}
            {size === 'md' && !on ? <span className="ai-stamp-count">언급 없음</span> : null}
          </li>
        );
      })}
    </ul>
  );
}
