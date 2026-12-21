'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readStamps, saveStamp } from '@/lib/storage';

export function VisitStampButton({
  placeId,
  name,
  categoryShort,
}: {
  placeId: string;
  name: string;
  categoryShort: string;
}) {
  const [stamped, setStamped] = useState<boolean | null>(null);

  useEffect(() => {
    setStamped(Boolean(readStamps()[placeId]));
  }, [placeId]);

  function stamp() {
    saveStamp({
      placeId,
      name,
      categoryShort,
      visitedAt: new Date().toISOString(),
    });
    setStamped(true);
  }

  if (stamped) {
    return (
      <div className="visit-stamped" role="status">
        <span className="visit-stamped-mark" aria-hidden="true">
          도장
        </span>
        <div>
          <p className="visit-stamped-title">이 가게에 도장을 찍었어요</p>
          <Link href="/stamps/" className="visit-stamped-link">
            내 도장 수첩에서 메모·사진 남기기 →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <button type="button" className="btn btn-stamp" onClick={stamp} aria-label={`${name} 방문 도장 찍기`}>
      방문 도장 찍기
    </button>
  );
}
