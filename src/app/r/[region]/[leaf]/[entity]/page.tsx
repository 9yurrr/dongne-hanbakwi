import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AiMentionStamps } from '@/components/AiMentionStamps';
import { VisitStampButton } from '@/components/VisitStampButton';
import {
  REGION_SLUG,
  categoryPath,
  formatWindow,
  getCategory,
  getPlace,
  mapSearchUrls,
  snapshot,
} from '@/lib/data';

export const dynamicParams = false;

type Params = { region: string; leaf: string; entity: string };

export function generateStaticParams() {
  return snapshot.categories.flatMap((c) =>
    c.places.map((p) => ({ region: REGION_SLUG, leaf: c.key, entity: p.slug })),
  );
}

function resolve({ region, leaf, entity }: Params) {
  if (region !== REGION_SLUG) return undefined;
  let slug = entity;
  try {
    slug = decodeURIComponent(entity);
  } catch {
    /* keep as is */
  }
  const found = getPlace(leaf, slug);
  if (!found) return undefined;
  const category = getCategory(leaf);
  return { ...found, category: category! };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  const found = resolve(p);
  if (!found) return { title: '가게를 찾을 수 없어요' };
  const { category, place } = found;
  const title = `${place.name} — 평택 ${category.short}, AI ${place.aiOutOf}곳 중 ${place.aiCount}곳이 언급`;
  const description = `${place.name} (평택 ${category.name}). ${place.weekly.summary}. 최근 4주 창 AI ${place.aiOutOf}곳 중 ${place.aiCount}곳이 답변에서 이름을 불렀어요. 측정 주 ${snapshot.meta.edition} · 출처: GenRank.com`;
  const canonical = `/r/${REGION_SLUG}/${category.key}/${encodeURIComponent(place.slug)}/`;
  const ogImage = `/og/place/${category.key}/${place.cardNo}.png`;
  return {
    title,
    description,
    alternates: { canonical },
    robots: category.published ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: `${title} | 동네 한 바퀴`,
      description,
      url: canonical,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${place.name} — 평택 ${category.short}, AI ${place.aiOutOf}곳 중 ${place.aiCount}곳 언급 (출처: GenRank.com)`,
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

export default async function PlacePage({ params }: { params: Promise<Params> }) {
  const p = await params;
  const found = resolve(p);
  if (!found) notFound();
  const { category, place } = found;
  const { meta } = snapshot;
  const maps = mapSearchUrls(place.name);
  const group = meta.groups.find((g) => g.id === category.group);

  return (
    <div className="page">
      <div className="wrap">
        <nav className="crumbs" aria-label="위치">
          <Link href="/">홈</Link>
          <span aria-hidden="true">/</span>
          <Link href={categoryPath(category)}>{category.short}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{place.name}</span>
        </nav>

        <header className="place-head">
          <div className="place-head-main">
            <p className="section-kicker">
              평택 {category.short} · 미션 카드 {place.cardNo} · {meta.editionLabel}
            </p>
            <h1 className="place-title">{place.name}</h1>
            <p className="place-sub">
              {group?.name} 묶음 · 질문 “{category.question.text}”
            </p>
          </div>
          <div className="place-no" aria-hidden="true">
            <span>{place.cardNo}</span>
            <small>카드</small>
          </div>
        </header>

        {!category.published ? (
          <div className="notice notice-temp" role="note">
            <strong>임시 집계</strong> — 이 업종은 GenRank 정식 공개 전이에요. 지금은 참고용으로만 봐 주세요.
          </div>
        ) : null}

        <section className="place-section" aria-labelledby="ai-title">
          <h2 id="ai-title">이 가게를 언급한 AI 서비스</h2>
          <p className="place-lead">
            최근 4주 창({formatWindow(category)}) 답변에서{' '}
            <strong>
              AI {place.aiOutOf}곳 중 {place.aiCount}곳
            </strong>
            이 이 가게를 이름으로 불렀어요.
          </p>
          <AiMentionStamps
            labels={place.aiModels.map((m) => m.label)}
            details={place.aiModels}
            size="md"
          />
          <p className="place-fine">
            총 언급 {place.mentions}회 · 평택 지역 패널 {category.panelSize}곳(은퇴 모델 제외) 기준
          </p>
        </section>

        <div className="place-cols">
          <section className="place-box" aria-labelledby="weekly-title">
            <h2 id="weekly-title">주간 변화 한 줄</h2>
            <p className="weekly-line">{place.weekly.summary}</p>
            <p className="place-fine">
              {place.weekly.prevWeek && place.weekly.latestWeek
                ? `지난주(${place.weekly.prevWeek}) → 이번 주(${place.weekly.latestWeek}) 기준, AI가 답변에서 이름을 부른 개수`
                : `측정 주 ${meta.edition} 기준`}
            </p>
          </section>

          <section className="place-box" aria-labelledby="cites-title">
            <h2 id="cites-title">AI 답변이 함께 인용한 곳</h2>
            {place.citations.length > 0 ? (
              <ul className="cite-list">
                {place.citations.map((c) => (
                  <li key={c.domain}>
                    <span className="cite-domain">{c.domain}</span>
                    <span className="cite-count">답변 {c.count}곳에서 인용</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="place-fine">
                이 가게를 언급한 AI 답변에는 따로 인용된 출처가 없었어요.
              </p>
            )}
            <p className="place-fine">
              이번 주({meta.edition}) AI 답변 중 이 가게를 언급한 {place.citedAnswers}곳이 함께 인용한 도메인에서 상위 3개를 골랐어요.
            </p>
          </section>
        </div>

        <section className="place-actions" aria-label="지도와 도장">
          <div className="place-actions-maps">
            <a className="btn btn-primary" href={maps.naver} target="_blank" rel="noreferrer">
              네이버지도에서 찾기 ↗
            </a>
            <a className="btn" href={maps.kakao} target="_blank" rel="noreferrer">
              카카오맵에서 찾기 ↗
            </a>
          </div>
          <VisitStampButton placeId={place.id} name={place.name} categoryShort={category.short} />
        </section>

        <section className="genrank-links" aria-labelledby="genrank-title">
          <h2 id="genrank-title">GenRank.com에서 더 보기</h2>
          <ul>
            <li>
              <a href={place.entityUrl} target="_blank" rel="noreferrer">
                GenRank에서 이 가게 보기 ↗
              </a>
            </li>
            <li>
              <a href={category.genrankUrl} target="_blank" rel="noreferrer">
                평택 {category.short} 공식 순위 보기 ↗
              </a>
            </li>
            <li>
              <a href={category.question.url} target="_blank" rel="noreferrer">
                질문 “{category.question.text}” 페이지 ↗
              </a>
            </li>
          </ul>
          <p className="place-fine">
            이 화면의 순서(미션 카드 {place.cardNo})는 공개 API 응답을 자체 집계한 것이며 공식 순위가 아닙니다.
            AI 추천은 품질·판매 순위가 아니에요.
          </p>
        </section>

        <p className="back-link">
          <Link href={categoryPath(category)}>← {category.short} 미션 카드 3장 모두 보기</Link>
        </p>
      </div>
    </div>
  );
}
