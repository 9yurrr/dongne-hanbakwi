import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CompletionCard } from '@/components/CompletionCard';

export const metadata: Metadata = {
  title: '이번 주말 평택 AI 원정대 완주 카드',
  description:
    '세 곳을 모두 돌면 만들어지는 “이번 주말 평택 AI 원정대 완주 카드”. PNG 이미지로 저장하거나 링크로 공유해 보세요. 출처: GenRank.com.',
  alternates: { canonical: '/card/' },
  robots: { index: false, follow: true },
};

export default function CardPage() {
  return (
    <div className="page">
      <div className="wrap narrow">
        <Suspense fallback={<p className="loading-note">완주 카드를 준비하는 중…</p>}>
          <CompletionCard />
        </Suspense>
      </div>
    </div>
  );
}
