import Link from 'next/link';
import type { Metadata } from 'next';
import { CategoryLedger, type LedgerItem } from '@/components/CategoryLedger';
import { InsightCards } from '@/components/InsightCards';
import { LiveApiBadge } from '@/components/LiveApiBadge';
import { WeeklyMovers } from '@/components/WeeklyMovers';
import { WeeklyRevisit } from '@/components/WeeklyRevisit';
import { categoryPath, nextEditionOf, snapshot } from '@/lib/data';
import { buildInsights, buildWeeklyMovers } from '@/lib/insights';

export const metadata: Metadata = {
  title: '동네 한 바퀴 — 평택 AI 추천 원정대 | GenRank.com 2026-12-20 에디션',
  description:
    '평택에서 AI 6곳이 이번 주 이름을 언급한 가게를 주말 3곳 미션으로 돌아보는 웹앱. 이번 주 의외의 사실·지난 주 대비 변동·23개 업종·미션 카드 69장. 출처: GenRank.com 2026-12-20 에디션.',
  alternates: { canonical: '/' },
  openGraph: {
    title: '동네 한 바퀴 — 평택 AI 추천 원정대',
    description:
      'AI 6곳이 이번 주 평택에서 이름을 언급한 가게를 주말 3곳 미션으로. 이번 주 발견한 의외의 사실과 지난 주 대비 변동까지. 출처: GenRank.com 2026-12-20 에디션.',
    url: '/',
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: '동네 한 바퀴 — 평택 AI 추천 원정대 (GenRank.com 2026-12-20 에디션)',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: '동네 한 바퀴 — 평택 AI 추천 원정대',
    description: 'AI 6곳이 이번 주 평택에서 이름을 언급한 가게를 주말 3곳 미션으로. 출처: GenRank.com',
    images: ['/og.png'],
  },
};

export default function HomePage() {
  const { meta } = snapshot;
  const totalCards = snapshot.categories.reduce((acc, c) => acc + c.places.length, 0);
  const insights = buildInsights(snapshot);
  const movers = buildWeeklyMovers(snapshot);
  const nextEdition = nextEditionOf(meta.edition);

  const ledgerItems: LedgerItem[] = snapshot.categories.map((c) => ({
    key: c.key,
    name: c.name,
    short: c.short,
    group: c.group,
    published: c.published,
    topName: c.places[0]?.name ?? null,
    topAiCount: c.places[0]?.aiCount,
    topAiOut: c.places[0]?.aiOutOf,
    href: categoryPath(c),
    genrankUrl: c.genrankUrl,
  }));

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="hero-kicker">
              <span className="kicker-rule" aria-hidden="true" />
              평택 · 주말 원정 수첩 · {meta.editionLabel}
            </p>
            <h1 className="hero-title">
              평택에서 AI 6곳이
              <br />
              이번 주 <em>이름을 부른 가게</em>를,
              <br />
              주말 3곳 미션으로
              <br />
              돌아보세요.
            </h1>
            <p className="hero-lede">
              금요일 밤 10시, 토요일 오전 10시. “이번 주말 동네에서 뭐 하지?” 싶을 때 여는 수첩이에요.
              네이버 지도와 블로그를 한참 뒤지는 대신, AI 6곳이 이번 주 평택에서 이름을 언급한 곳 중
              세 곳을 먼저 골라 드립니다. 지도로 찾아가 도장을 찍고, 세 곳을 다 돌면 완주 카드를 손에 쥐게 돼요.
            </p>
            <div className="hero-actions">
              <Link href="/mission/" className="btn btn-primary btn-lg">
                이번 주말 3곳 미션 만들기
                <span aria-hidden="true"> →</span>
              </Link>
              <Link href="/stamps/" className="btn btn-ghost btn-lg">
                내 도장 보기
              </Link>
            </div>
            <LiveApiBadge edition={meta.edition} />
            <dl className="hero-facts">
              <div>
                <dt>누가</dt>
                <dd>주말에 평택 안에서 뭘 할지 고민하는 사람</dd>
              </div>
              <div>
                <dt>언제</dt>
                <dd>금요일 밤 · 토요일 오전, 집을 나서기 직전</dd>
              </div>
              <div>
                <dt>무엇이 나아지나</dt>
                <dd>검색으로 고르던 시간을, 3곳 코스 한 장으로</dd>
              </div>
            </dl>
            <p className="hero-jump">
              <a href="#insights">이번 주 발견한 의외의 사실 ↓</a>
              <span aria-hidden="true">·</span>
              <a href="#weekly-movers">지난 주 대비 변동 ↓</a>
              <span aria-hidden="true">·</span>
              <a href="#revisit">다음 에디션 D-day ↓</a>
            </p>
          </div>

          <aside className="notebook" aria-label="이번 주 수첩 요약">
            <div className="notebook-head">
              <span className="notebook-label">제 {meta.edition} 에디션</span>
              <span className="notebook-stamp">GenRank.com</span>
            </div>
            <p className="notebook-big">
              이번 주 평택
              <br />
              미션 카드 <strong>{totalCards}</strong>장
            </p>
            <p className="notebook-sub">
              {snapshot.categories.length}개 업종 × 상위 3곳 · 측정 주 {meta.edition}
            </p>
            <div className="notebook-panel">
              <p className="notebook-panel-title">이번 주 질문에 답한 AI 6곳 (평택 지역 패널)</p>
              <ul className="panel-list">
                {meta.panel.map((m) => (
                  <li key={m.modelId}>{m.label}</li>
                ))}
              </ul>
            </div>
            <p className="notebook-foot">
              언급 수치는 최근 4주 창({meta.window?.from} ~ {meta.window?.to}) 기준.
              <br />
              자체 집계 순서이며 공식 순위는 GenRank.com에서 확인하세요.
            </p>
          </aside>
        </div>
      </section>

      <InsightCards
        cards={insights}
        edition={meta.edition}
        prevWeek={movers.prevWeek}
        windowFrom={meta.window?.from}
        windowTo={meta.window?.to}
        panelSize={meta.panel.length}
      />

      <WeeklyMovers movers={movers} edition={meta.edition} />

      <WeeklyRevisit edition={meta.edition} nextEdition={nextEdition} editionLabel={meta.editionLabel} />

      <section className="section howto">
        <div className="wrap">
          <p className="section-kicker">쓰는 법</p>
          <h2 className="section-title">수첩 한 장으로 주말 한 바퀴</h2>
          <ol className="howto-list">
            <li>
              <span className="howto-no">01</span>
              <div>
                <h3>누구와, 어떤 하루인지 고르기</h3>
                <p>
                  혼자·연인·친구·가족, 테마와 함께 예산(가볍게/든든하게)·이동수단(걸어서/차로)까지 고르면 AI가 언급한
                  가게 3곳으로 코스가 짜여요. 같은 조건이라도 &lsquo;다시 뽑기&rsquo;로 다른 곳을 만날 수 있어요.
                </p>
              </div>
            </li>
            <li>
              <span className="howto-no">02</span>
              <div>
                <h3>지도로 열고, 가서 도장 찍기</h3>
                <p>네이버지도·카카오맵으로 바로 길을 찾고, 다녀온 곳은 도장(선택: 사진·메모)을 남겨요.</p>
              </div>
            </li>
            <li>
              <span className="howto-no">03</span>
              <div>
                <h3>세 곳 완주, 카드로 간직하기</h3>
                <p>3곳을 다 채우면 “이번 주말 평택 AI 원정대 완주 카드”를 PNG 이미지로 저장할 수 있어요.</p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="section categories" id="categories">
        <div className="wrap">
          <p className="section-kicker">이번 주 업종</p>
          <h2 className="section-title">평택 23개 업종, AI가 이번 주 이름을 부른 곳</h2>
          <p className="section-lede">
            업종을 누르면 이번 주 미션 카드 3장이 열립니다. 카드를 넘기면 각 가게를 언급한 AI 서비스,
            지난주와 달라진 점, 함께 인용된 출처, 그리고 그 자료가 나온 GenRank.com 페이지로 가는 링크를 볼 수 있어요.
          </p>

          <CategoryLedger groups={meta.groups} items={ledgerItems} />

          <div className="section-cta">
            <Link href="/mission/" className="btn btn-primary btn-lg">
              이번 주말 3곳 미션 만들기 <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section about">
        <div className="wrap about-grid">
          <div>
            <p className="section-kicker">데이터는 어떻게 오나</p>
            <h2 className="section-title">매주 같은 질문을 6곳의 AI에 묻고, 지역으로 정리한 결과</h2>
          </div>
          <div className="about-copy">
            <p>
              GenRank.com은 매주 AI 6곳(네이버 AI 브리핑 · GPT · Claude · 구글 AI 개요 · Gemini · 네이버 AI탭)에
              “평택 카페 추천해 줘” 같은 같은 질문을 던지고, 답변에 이름이 나온 가게를 지역·업종별로 모읍니다.
              동네 한 바퀴는 그 공개 API(GenRank API v2) 응답에서 평택({meta.edition} 에디션) 상위 3곳씩만 골라
              미션 카드로 보여 줍니다.
            </p>
            <p>
              미션을 만들 때는 서버 함수 <code>/api/genrank</code>가 GenRank API v2를 실시간으로 불러 그 응답으로
              코스를 계산하고, API가 느리거나 응답하지 않으면 저장된 스냅샷(<code>data/pyeongtaek.json</code>)으로
              안전하게 폴백합니다. 어느 쪽으로 계산됐는지 화면에{' '}
              <code>실시간 연결</code> / <code>스냅샷 모드</code>로 표시돼요.
            </p>
            <p>
              이 화면의 순서는 공개된 응답을 자체 집계한 것이고, 화면의 숫자는 “AI 6곳 중 몇 곳이 이름을 불렀는가”예요.
              품질이나 판매 순위가 아니며, 공식 순위는 업종 페이지와 카드에서 이어지는 GenRank.com에서 확인할 수 있습니다.
            </p>
            <ul className="about-points">
              <li>
                <span>지역</span> 평택시 23개 업종 · {meta.edition} 에디션 (측정 주) · 다음 에디션 {nextEdition}
              </li>
              <li>
                <span>AI별 차이</span> 가게마다 “이 가게를 언급한 AI” 배지
              </li>
              <li>
                <span>인용 출처</span> 그 답변이 함께 인용한 도메인
              </li>
              <li>
                <span>주간 변화</span> 지난주와 이번 주, 언급한 AI 수 변화
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
