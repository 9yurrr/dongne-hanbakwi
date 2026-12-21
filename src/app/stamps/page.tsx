import type { Metadata } from 'next';
import { StampBoard } from '@/components/StampBoard';

export const metadata: Metadata = {
  title: '내 도장 수첩',
  description:
    '이번 주말 평택 3곳 미션의 방문 도장을 모으는 수첩. 도장·메모·사진은 로그인 없이 기기 안에만 저장되고, 세 곳을 완주하면 완주 카드를 만들 수 있어요.',
  alternates: { canonical: '/stamps/' },
  robots: { index: false, follow: true },
};

export default function StampsPage() {
  return (
    <div className="page">
      <div className="wrap narrow">
        <header className="page-head">
          <p className="section-kicker">내 도장 수첩</p>
          <h1 className="page-title">주말 3곳, 도장을 모아 완주하기</h1>
          <p className="page-lede">
            가게에 다녀온 뒤 도장을 찍어 보세요. 원하면 한 줄 메모와 사진도 남길 수 있어요. 세 칸이 다 차면
            완주 카드가 열립니다.
          </p>
        </header>
        <StampBoard />
      </div>
    </div>
  );
}
