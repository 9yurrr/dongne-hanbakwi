import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { snapshot } from '@/lib/data';

const SITE_URL = 'https://dongne-hanbakwi-pyeongtaek.netlify.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: '동네 한 바퀴 — 평택 AI 추천 원정대 | GenRank.com 2026-12-20 에디션',
    template: '%s | 동네 한 바퀴',
  },
  description:
    '평택에서 AI 6곳이 이번 주 이름을 언급한 가게를 주말 3곳 미션으로 돌아보는 웹앱. 방문 도장을 모으고 완주 카드를 만들어 보세요. 데이터 출처: GenRank.com 2026-12-20 에디션.',
  applicationName: '동네 한 바퀴',
  keywords: ['평택', '평택 카페', '평택 맛집', 'AI 추천', 'GenRank', '주말 나들이', '동네 한 바퀴'],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: '동네 한 바퀴',
    title: '동네 한 바퀴 — 평택 AI 추천 원정대',
    description:
      'AI 6곳이 이번 주 평택에서 이름을 언급한 가게를, 주말 3곳 미션으로 돌아보세요. 출처: GenRank.com 2026-12-20 에디션.',
    url: SITE_URL,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: '동네 한 바퀴 — 평택 AI 추천 원정대' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '동네 한 바퀴 — 평택 AI 추천 원정대',
    description: 'AI 6곳이 이번 주 평택에서 이름을 언급한 가게를, 주말 3곳 미션으로. 출처: GenRank.com',
    images: ['/og.png'],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#f3ead7',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a className="skip-link" href="#main">
          본문으로 건너뛰기
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
        <p className="sr-only" aria-hidden="true">
          {snapshot.meta.sourceLine}
        </p>
      </body>
    </html>
  );
}
