'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readActiveMission, readStamps, STORAGE_KEYS } from '@/lib/storage';
import type { Mission } from '@/lib/mission';

interface Props {
  edition: string;
  nextEdition: string;
  editionLabel: string;
}

function daysUntil(dateText: string): number | null {
  const target = new Date(`${dateText}T00:00:00+09:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diff = target.getTime() - Date.now();
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

/**
 * 다시 찾아올 이유 — ① 이번 주 내 원정 미션(저장된 코스·도장 진행) 이어 하기
 * ② 다음 에디션 D-day ③ 지난 방문 때와 에디션이 바뀌면 "새 에디션" 안내.
 * 모든 상태는 브라우저 localStorage에만 있다.
 */
export function WeeklyRevisit({ edition, nextEdition, editionLabel }: Props) {
  const [mounted, setMounted] = useState(false);
  const [mission, setMission] = useState<Mission | null>(null);
  const [doneStamps, setDoneStamps] = useState(0);
  const [dday, setDday] = useState<number | null>(null);
  const [changedFrom, setChangedFrom] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const active = readActiveMission();
    setMission(active);
    if (active) {
      const stamps = readStamps();
      setDoneStamps(active.stops.filter((s) => Boolean(stamps[s.placeId])).length);
    }
    setDday(daysUntil(nextEdition));

    try {
      const seen = window.localStorage.getItem(STORAGE_KEYS.lastSeenEdition);
      if (seen && seen !== edition) {
        setChangedFrom(seen);
      }
      window.localStorage.setItem(STORAGE_KEYS.lastSeenEdition, edition);
    } catch {
      /* localStorage를 쓸 수 없으면 새 에디션 안내만 생략 */
    }
  }, [edition, nextEdition]);

  const dayText =
    dday === null
      ? ''
      : dday > 0
        ? `D-${dday}`
        : dday === 0
          ? '오늘 새 측정'
          : '새 에디션 준비 중';

  return (
    <section className="section revisit" id="revisit" aria-labelledby="revisit-title">
      <div className="wrap">
        <p className="section-kicker">다시 오면 달라지는 것</p>
        <h2 className="section-title" id="revisit-title">
          이번 주 내 원정 미션, 그리고 다음 에디션
        </h2>

        {mounted && changedFrom ? (
          <div className="banner banner-new" role="status" data-revisit="new-edition">
            <div>
              <strong>새 에디션이 나왔어요.</strong> 지난번에 보신 {changedFrom} 에디션 뒤에 {edition} 에디션으로
              바뀌었어요. 이름을 부른 AI 수와 상승·하락이 새로 계산됐습니다.
            </div>
            <a className="btn btn-small" href="#weekly-movers">
              지난 주 대비 변동 보기
            </a>
          </div>
        ) : null}

        <div className="revisit-grid">
          <article className="revisit-card" data-revisit="mission">
            <p className="revisit-kicker">이번 주 내 원정 미션</p>
            {mounted && mission ? (
              <>
                <h3 className="revisit-title">{mission.title}</h3>
                <p className="revisit-line">
                  {mission.stops.length}곳 중 <strong>{doneStamps}곳</strong> 도장 완료 · {mission.edition} 에디션
                </p>
                <div className="progress-track" aria-hidden="true">
                  <span
                    className="progress-fill"
                    style={{ width: `${Math.round((doneStamps / Math.max(1, mission.stops.length)) * 100)}%` }}
                  />
                </div>
                <div className="revisit-actions">
                  <Link href="/stamps/" className="btn btn-primary btn-small">
                    {doneStamps >= mission.stops.length ? '도장판 · 완주 카드 보기' : '도장판 이어서 하기 →'}
                  </Link>
                  <Link href="/mission/" className="btn btn-ghost btn-small">
                    다른 코스 만들기
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h3 className="revisit-title">아직 이번 주 미션을 만들지 않았어요</h3>
                <p className="revisit-line">
                  동행·테마·예산·이동수단을 고르면 AI 6곳이 이번 주 이름을 부른 가게로 3곳 코스를 짜 드려요.
                </p>
                <div className="revisit-actions">
                  <Link href="/mission/" className="btn btn-primary btn-small">
                    이번 주 3곳 미션 만들기 →
                  </Link>
                </div>
              </>
            )}
          </article>

          <article className="revisit-card" data-revisit="next-edition">
            <p className="revisit-kicker">다음 에디션</p>
            <h3 className="revisit-title">
              {nextEdition} 에디션 <span className="dday-chip">{mounted ? dayText : ''}</span>
            </h3>
            <p className="revisit-line">
              지금은 <strong>{editionLabel}</strong> 기준이에요. 매주 새 측정이 끝나면 GenRank API v2를 다시 읽어
              &lsquo;지난 주 대비 변동&rsquo;과 &lsquo;의외의 사실&rsquo; 카드가 새 숫자로 바뀝니다.
            </p>
            <div className="revisit-actions">
              <a href="#weekly-movers" className="btn btn-ghost btn-small">
                지난 주 대비 변동 보기 ↓
              </a>
            </div>
          </article>
        </div>
        <p className="revisit-fine">
          내 미션·도장은 이 기기의 브라우저(localStorage)에만 저장돼요 · 로그인 없음 · 기록은{' '}
          <a href="/stamps/">/stamps/</a>에서 이어서 볼 수 있어요.
        </p>
      </div>
    </section>
  );
}
