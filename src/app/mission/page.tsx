import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MissionPlanner } from '@/components/MissionPlanner';
import { snapshot } from '@/lib/data';

export const metadata: Metadata = {
  title: '이번 주말 3곳 미션 만들기',
  description:
    '누구와 갈지, 어떤 하루를 보낼지 고르면 AI 6곳이 이번 주 평택에서 이름을 부른 가게로 주말 3곳 코스를 짜 드려요. 지도 링크·방문 도장·완주 카드까지. 출처: GenRank.com 2026-12-20 에디션.',
  alternates: { canonical: '/mission/' },
  openGraph: {
    title: '이번 주말 3곳 미션 만들기 | 동네 한 바퀴',
    description:
      '혼자·연인·친구·가족 × 테마 × 예산 × 이동수단을 고르면 AI가 언급한 평택 가게 3곳 코스가 나와요. 출처: GenRank.com',
    url: '/mission/',
    images: [
      {
        url: '/og/mission.png',
        width: 1200,
        height: 630,
        alt: '이번 주말 평택 3곳 미션 만들기 — 동네 한 바퀴 (출처: GenRank.com)',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '이번 주말 3곳 미션 만들기 | 동네 한 바퀴',
    description: '혼자·연인·친구·가족 × 테마 × 예산 × 이동수단 → 평택 3곳 코스. 출처: GenRank.com',
    images: ['/og/mission.png'],
  },
};

export default function MissionPage() {
  return (
    <div className="page">
      <div className="wrap narrow">
        <header className="page-head">
          <p className="section-kicker">주말 미션 생성기 · {snapshot.meta.editionLabel}</p>
          <h1 className="page-title">이번 주말, 평택 3곳만 다녀오세요</h1>
          <p className="page-lede">
            누구와 가는지, 어떤 하루를 보내고 싶은지 고르면 AI 6곳이 이번 주 이름을 부른 가게 중
            세 곳으로 코스를 짜 드려요. 장소는 고를 때마다, 다시 뽑을 때마다 달라집니다.
          </p>
        </header>
        <Suspense fallback={<p className="loading-note">코스를 준비하는 중…</p>}>
          <MissionPlanner />
        </Suspense>
      </div>
    </div>
  );
}
