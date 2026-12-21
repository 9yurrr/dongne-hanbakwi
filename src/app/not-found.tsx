import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="page">
      <div className="wrap narrow">
        <div className="empty-state">
          <p className="section-kicker">길을 잃었어요</p>
          <h1 className="page-title">이 페이지는 수첩에 없어요</h1>
          <p className="page-lede">
            주소가 바뀌었거나 아직 측정 전인 업종일 수 있어요. 홈에서 이번 주 평택 업종을 다시 골라 보세요.
          </p>
          <Link href="/" className="btn btn-primary btn-lg">
            홈으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
