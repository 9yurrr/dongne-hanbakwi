import Link from 'next/link';
import { mapSearchUrls, placePath } from '@/lib/data';
import type { Category, Place } from '@/lib/types';
import { AiMentionStamps } from './AiMentionStamps';

export function PlaceTicket({ category, place }: { category: Category; place: Place }) {
  const maps = mapSearchUrls(place.name);
  const href = placePath(category, place);
  return (
    <article className="ticket">
      <div className="ticket-no" aria-hidden="true">
        <span>{place.cardNo}</span>
      </div>
      <div className="ticket-body">
        <p className="ticket-kicker">
          미션 카드 {place.cardNo} · {category.short}
        </p>
        <h3 className="ticket-name">
          <Link href={href}>{place.name}</Link>
        </h3>
        <p className="ticket-mention">
          <strong>
            AI {place.aiOutOf}곳 중 {place.aiCount}곳
          </strong>
          이 최근 4주 답변에서 이 가게를 불렀어요
        </p>
        <AiMentionStamps labels={place.aiModels.map((m) => m.label)} />
        <p className="ticket-weekly">
          <span className="ticket-weekly-mark" aria-hidden="true">
            주간
          </span>
          {place.weekly.summary}
        </p>
        <div className="ticket-actions">
          <Link className="btn btn-small btn-primary" href={href}>
            가게 상세
          </Link>
          <a className="btn btn-small" href={maps.naver} target="_blank" rel="noreferrer">
            네이버지도
          </a>
          <a className="btn btn-small" href={maps.kakao} target="_blank" rel="noreferrer">
            카카오맵
          </a>
        </div>
      </div>
    </article>
  );
}
