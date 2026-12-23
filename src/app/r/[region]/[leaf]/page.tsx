import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceTicket } from '@/components/PlaceTicket';
import { REGION_SLUG, categoryPath, formatWindow, getCategory, snapshot } from '@/lib/data';
import type { Category } from '@/lib/types';

export const dynamicParams = false;

export function generateStaticParams() {
  return snapshot.categories.map((c) => ({ region: REGION_SLUG, leaf: c.key }));
}

type Params = { region: string; leaf: string };

async function loadCategory(params: Promise<Params>): Promise<Category> {
  const { region, leaf } = await params;
  if (region !== REGION_SLUG) notFound();
  const category = getCategory(leaf);
  if (!category) notFound();
  return category;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const category = await loadCategory(params);
  const top = category.places[0];
  const title = `평택 ${category.short} AI 추천 — GenRank.com ${snapshot.meta.edition} 에디션`;
  const description = `평택 ${category.name}: AI ${category.panelSize}곳 중 이름을 부른 가게 상위 3곳${top ? ` — ${top.name} 외` : ''}. 질문 “${category.question.text}” · 측정 주 ${snapshot.meta.edition} · 출처: GenRank.com`;
  const ogImage = `/og/category/${category.key}.png`;
  return {
    title,
    description,
    alternates: { canonical: categoryPath(category) },
    robots: category.published ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: `${title} | 동네 한 바퀴`,
      description,
      url: categoryPath(category),
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `평택 ${category.short} AI 추천 상위 3곳 — ${snapshot.meta.edition} 에디션 (출처: GenRank.com)`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | 동네 한 바퀴`,
      description,
      images: [ogImage],
    },
  };
}

export default async function CategoryPage({ params }: { params: Promise<Params> }) {
  const category = await loadCategory(params);
  const { meta } = snapshot;
  const group = meta.groups.find((g) => g.id === category.group);

  return (
    <div className="page">
      <div className="wrap">
        <nav className="crumbs" aria-label="위치">
          <Link href="/">홈</Link>
          <span aria-hidden="true">/</span>
          <span>평택</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{category.short}</span>
        </nav>

        <header className="page-head">
          <p className="section-kicker">
            Part · {group?.name ?? '업종'} · {meta.editionLabel}
          </p>
          <h1 className="page-title">
            평택 {category.short}, AI가 이번 주 이름을 부른 곳
          </h1>
          <p className="page-lede">
            질문 “{category.question.text}”에 AI {category.answeredModels}곳이 답했고, {category.entityTotal}곳의 가게가
            이름을 올렸어요. 그중 이번 주 미션 카드 3장을 골랐습니다.
          </p>
          <div className="meta-line">
            <span className="meta-chip">측정 주 {meta.edition}</span>
            <span className="meta-chip">4주 창 {formatWindow(category)}</span>
            <span className="meta-chip">자체 집계</span>
            <a className="meta-link" href={category.genrankUrl} target="_blank" rel="noreferrer">
              GenRank 공식 순위 보기 ↗
            </a>
          </div>
        </header>

        {!category.published ? (
          <div className="notice notice-temp" role="note">
            <strong>임시 집계</strong> — 이 업종은 GenRank 정식 공개 전이에요. 지금은 참고용으로만 봐 주세요.
            순서가 다음 주에 바뀔 수 있습니다.
          </div>
        ) : null}

        {category.places.length === 0 ? (
          <div className="empty-state">
            <p>이 동네·업종은 아직 측정 전이에요. 다음 주에 다시 와 주세요.</p>
            <a href={category.genrankUrl} target="_blank" rel="noreferrer" className="btn">
              GenRank에서 보기
            </a>
          </div>
        ) : (
          <section className="tickets" aria-label="이번 주 미션 카드">
            {category.places.map((place) => (
              <PlaceTicket key={place.id} category={category} place={place} />
            ))}
          </section>
        )}

        <section className="question-box" aria-label="들어가는 질문과 출처">
          <div>
            <p className="question-kicker">이 결과에 들어가는 질문</p>
            <p className="question-text">“{category.question.text}”</p>
            <p className="question-sub">
              {meta.panel.map((m) => m.label).join(' · ')} — 평택 지역 패널 {category.panelSize}곳
            </p>
          </div>
          <div className="question-links">
            <a href={category.question.url} target="_blank" rel="noreferrer" className="btn btn-ghost">
              질문 페이지에서 보기 ↗
            </a>
            <a href={category.genrankUrl} target="_blank" rel="noreferrer" className="btn btn-ghost">
              GenRank 공식 순위 보기 ↗
            </a>
          </div>
        </section>

        <section className="method-note">
          <h2>이 카드의 순서는 어떻게 정했나요</h2>
          <p>
            GenRank API v2의 질문 결과(최근 4주 창, 평택 지역 패널 {category.panelSize}곳)에서 현재 패널만 골라
            <code> Σ 모델 가중치 × 언급 횟수 × (11 − 평균 순위) </code>
            로 정렬해 상위 3곳을 미션 카드로 담았습니다. 은퇴한 모델은 제외했어요.
            이 순서는 자체 집계이며 GenRank.com 공식 순위와 다를 수 있습니다.
          </p>
        </section>

        <nav className="other-cats" aria-label="같은 묶음의 다른 업종">
          <h2>{group?.name} 다른 업종</h2>
          <ul>
            {snapshot.categories
              .filter((c) => c.group === category.group && c.key !== category.key)
              .map((c) => (
                <li key={c.key}>
                  <Link href={categoryPath(c)}>{c.short} →</Link>
                </li>
              ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
