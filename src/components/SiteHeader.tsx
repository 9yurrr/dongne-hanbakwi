import Link from 'next/link';
import { RouteMark } from './RouteMark';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link href="/" className="brand" aria-label="동네 한 바퀴 홈">
          <RouteMark />
          <span className="brand-text">
            <span className="brand-name">동네 한 바퀴</span>
            <span className="brand-sub">평택 · AI 추천 원정대</span>
          </span>
        </Link>
        <nav className="site-nav" aria-label="주요 메뉴">
          <Link href="/mission/">주말 미션</Link>
          <Link href="/#categories">업종</Link>
          <Link href="/stamps/">내 도장</Link>
        </nav>
      </div>
    </header>
  );
}
