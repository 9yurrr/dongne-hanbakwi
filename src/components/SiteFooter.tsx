import { snapshot } from '@/lib/data';

export function SiteFooter() {
  const { meta } = snapshot;
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="footer-edition">
          <span className="footer-stamp">측정 주 {meta.edition}</span>
          <span>출처: GenRank.com · {meta.editionLabel}</span>
        </div>
        <p className="footer-note">{meta.disclaimer}</p>
        <p className="footer-note">
          {meta.window ? `언급 수치는 최근 4주 창(${meta.window.from} ~ ${meta.window.to})의 GenRank API 응답을 자체 집계한 것입니다. ` : ''}
          순위·순서는 공식 순위와 다를 수 있으며, 공식 순위는{' '}
          <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">
            GenRank.com
          </a>
          에서 확인할 수 있습니다. AI 추천은 품질·판매 순위가 아닙니다.
        </p>
        <p className="footer-fine">
          로그인 없음 · 도장·메모·사진은 이 기기의 브라우저에만 저장됩니다 · 동네 한 바퀴(평택)
        </p>
      </div>
    </footer>
  );
}
