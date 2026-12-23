'use client';

import { useCallback, useEffect, useState } from 'react';

interface StatusPayload {
  source?: 'live' | 'snapshot';
  edition?: string;
  latencyMs?: number;
  calls?: number;
  degraded?: boolean;
  notice?: string | null;
  error?: string;
}

type BadgeState = 'loading' | 'live' | 'snapshot' | 'error';

/**
 * 첫 화면에서 /api/genrank(resource=status)를 실제로 호출해
 * GenRank.com API v2 실시간 연결 여부와 최신 에디션을 보여 준다.
 */
export function LiveApiBadge({ edition }: { edition: string }) {
  const [state, setState] = useState<BadgeState>('loading');
  const [payload, setPayload] = useState<StatusPayload | null>(null);

  const check = useCallback(async () => {
    setState('loading');
    try {
      const res = await fetch('/api/genrank', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as StatusPayload;
      setPayload(json);
      setState(json.source === 'live' ? 'live' : 'snapshot');
    } catch {
      setPayload(null);
      setState('error');
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  if (state === 'loading') {
    return (
      <p className="api-badge is-loading" role="status" aria-live="polite" data-api-state="loading">
        <span className="api-dot" aria-hidden="true" />
        GenRank API v2 연결 확인 중…
      </p>
    );
  }

  if (state === 'live') {
    return (
      <p className="api-badge is-live" role="status" aria-live="polite" data-api-state="live">
        <span className="api-dot" aria-hidden="true" />
        <span>
          <strong>실시간 연결</strong> · GenRank.com API v2 · 최신 에디션 {payload?.edition || edition}
          {typeof payload?.latencyMs === 'number' ? (
            <span className="api-badge-sub"> ({payload.latencyMs}ms · {payload.calls ?? 1}회 호출)</span>
          ) : null}
        </span>
      </p>
    );
  }

  if (state === 'snapshot') {
    return (
      <p className="api-badge is-snapshot" role="status" aria-live="polite" data-api-state="snapshot">
        <span className="api-dot" aria-hidden="true" />
        <span>
          <strong>스냅샷 모드</strong> · {payload?.edition || edition} 에디션
          <span className="api-badge-sub"> — GenRank API가 응답하지 않아 저장된 스냅샷을 보여 드려요.</span>
        </span>
        <button type="button" className="api-badge-btn" onClick={check}>
          다시 확인
        </button>
      </p>
    );
  }

  return (
    <p className="api-badge is-error" role="status" aria-live="polite" data-api-state="error">
      <span className="api-dot" aria-hidden="true" />
      <span>
        <strong>실시간 API 확인 실패</strong> — 저장된 스냅샷({edition} 에디션)으로 표시 중이에요.
      </span>
      <button type="button" className="api-badge-btn" onClick={check}>
        다시 시도
      </button>
    </p>
  );
}
