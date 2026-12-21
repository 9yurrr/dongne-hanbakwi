'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMPANIONS,
  THEMES,
  type CompanionId,
  type Mission,
  type ThemeId,
  buildMission,
  defaultSeed,
  missionQuery,
  parseMissionQuery,
  rerollMission,
} from '@/lib/mission';
import { AiMentionStamps } from './AiMentionStamps';
import { saveActiveMission } from '@/lib/storage';
import { snapshot } from '@/lib/data';

export function MissionPlanner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [companion, setCompanion] = useState<CompanionId | null>(null);
  const [theme, setTheme] = useState<ThemeId | null>(null);
  const [mission, setMission] = useState<Mission | null>(null);
  const [copied, setCopied] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const lastParamMission = useRef<string>('');

  // 공유 링크(?with=&theme=&seed=)로 들어오면 같은 코스를 다시 만든다.
  useEffect(() => {
    const parsed = parseMissionQuery({
      with: searchParams.get('with'),
      theme: searchParams.get('theme'),
      seed: searchParams.get('seed'),
    });
    if (!parsed) return;
    const key = `${parsed.companion}|${parsed.theme}|${parsed.seed}`;
    if (key === lastParamMission.current) return;
    lastParamMission.current = key;
    setCompanion(parsed.companion);
    setTheme(parsed.theme);
    setMission(buildMission(parsed.companion, parsed.theme, parsed.seed));
  }, [searchParams]);

  const selectedThemeDef = useMemo(() => THEMES.find((t) => t.id === theme) ?? null, [theme]);
  const selectedCompanion = useMemo(
    () => COMPANIONS.find((c) => c.id === companion) ?? null,
    [companion],
  );

  const previewPicks = useMemo(() => {
    if (!selectedThemeDef || !selectedCompanion) return null;
    const keys = selectedThemeDef.picks[selectedCompanion.id];
    return keys
      .map((k) => snapshot.categories.find((c) => c.key === k)?.short ?? k)
      .join(' → ');
  }, [selectedThemeDef, selectedCompanion]);

  function generate() {
    if (!companion || !theme) return;
    const next = buildMission(companion, theme, defaultSeed());
    setMission(next);
    lastParamMission.current = `${next.companion}|${next.theme}|${next.seed}`;
    router.replace(`/mission/?${missionQuery(next)}`, { scroll: false });
    setCopied(false);
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function reroll() {
    if (!mission) return;
    const next = rerollMission(mission);
    setMission(next);
    lastParamMission.current = `${next.companion}|${next.theme}|${next.seed}`;
    router.replace(`/mission/?${missionQuery(next)}`, { scroll: false });
    setCopied(false);
  }

  function startStampBoard() {
    if (!mission) return;
    saveActiveMission(mission);
    router.push('/stamps/');
  }

  async function copyLink() {
    if (!mission) return;
    const url = `${window.location.origin}/mission/?${missionQuery(mission)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('아래 주소를 복사해 주세요', url);
    }
  }

  return (
    <div className="planner">
      <section className="planner-step" aria-labelledby="step-companion">
        <div className="step-head">
          <span className="step-no">01</span>
          <h2 id="step-companion">누구와 함께 가나요?</h2>
        </div>
        <div className="option-cards" role="radiogroup" aria-label="함께 가는 사람">
          {COMPANIONS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={companion === c.id}
              className={`option-card ${companion === c.id ? 'is-active' : ''}`}
              onClick={() => setCompanion(c.id)}
            >
              <span className="option-name">{c.name}</span>
              <span className="option-line">{c.line}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="planner-step" aria-labelledby="step-theme">
        <div className="step-head">
          <span className="step-no">02</span>
          <h2 id="step-theme">어떤 하루를 보내고 싶나요?</h2>
        </div>
        <ul className="theme-list" role="radiogroup" aria-label="테마">
          {THEMES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                role="radio"
                aria-checked={theme === t.id}
                className={`theme-option ${theme === t.id ? 'is-active' : ''}`}
                onClick={() => setTheme(t.id)}
              >
                <span className="theme-name">{t.name}</span>
                <span className="theme-line">{t.line}</span>
                {companion ? (
                  <span className="theme-picks">
                    {t.picks[companion]
                      .map((k) => snapshot.categories.find((c) => c.key === k)?.short ?? k)
                      .join(' → ')}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="planner-cta">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!companion || !theme}
          onClick={generate}
        >
          이 선택으로 3곳 코스 만들기 <span aria-hidden="true">→</span>
        </button>
        <p className="planner-cta-note">
          {companion && theme && previewPicks
            ? `${selectedCompanion?.name} × ${selectedThemeDef?.name}: ${previewPicks}`
            : '두 가지를 고르면 AI가 이번 주 이름을 부른 가게로 3곳 코스를 짜 드려요.'}
        </p>
      </div>

      <div ref={resultRef} aria-live="polite">
        {mission ? (
          <section className="course-result" aria-labelledby="course-title">
            <header className="course-head">
              <p className="section-kicker">이번 주말 평택 코스 · {mission.edition} 에디션</p>
              <h2 id="course-title" className="course-title">
                {mission.title}
              </h2>
              <p className="course-sub">{mission.subtitle}</p>
            </header>

            <ol className="course-stops">
              {mission.stops.map((stop) => (
                <li key={`${stop.categoryKey}-${stop.slug}`} className="course-stop">
                  <div className="course-stop-no" aria-hidden="true">
                    <span>{stop.order}</span>
                  </div>
                  <div className="course-stop-body">
                    <p className="course-stop-kicker">
                      {stop.categoryShort}
                      {!stop.published ? <span className="tag tag-temp">임시 집계</span> : null}
                    </p>
                    <h3 className="course-stop-name">
                      <Link href={stop.localUrl}>{stop.name}</Link>
                    </h3>
                    <p className="course-stop-ai">
                      <strong>
                        AI {stop.aiOutOf}곳 중 {stop.aiCount}곳
                      </strong>
                      이 최근 4주 답변에서 이름을 불렀어요
                    </p>
                    <AiMentionStamps labels={stop.aiLabels} />
                    <p className="course-stop-weekly">{stop.weeklySummary}</p>
                    {stop.citations.length > 0 ? (
                      <p className="course-stop-cites">
                        함께 인용된 출처: {stop.citations.map((c) => c.domain).join(', ')}
                      </p>
                    ) : null}
                    <div className="course-stop-actions">
                      <a
                        className="btn btn-small"
                        href={stop.mapNaver}
                        target="_blank"
                        rel="noreferrer"
                      >
                        네이버지도
                      </a>
                      <a
                        className="btn btn-small"
                        href={stop.mapKakao}
                        target="_blank"
                        rel="noreferrer"
                      >
                        카카오맵
                      </a>
                      <Link className="btn btn-small btn-ghost" href={stop.localUrl}>
                        가게 상세
                      </Link>
                      <a
                        className="btn btn-small btn-ghost"
                        href={stop.entityUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        GenRank ↗
                      </a>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <div className="course-actions">
              <button type="button" className="btn btn-stamp btn-lg" onClick={startStampBoard}>
                이 코스로 도장판 만들기
              </button>
              <button type="button" className="btn btn-ghost" onClick={reroll}>
                다른 코스 다시 뽑기
              </button>
              <button type="button" className="btn btn-ghost" onClick={copyLink}>
                {copied ? '코스 링크를 복사했어요' : '코스 링크 복사'}
              </button>
            </div>
            <p className="course-note">
              측정 주 {snapshot.meta.edition} · 출처: GenRank.com · 최근 4주 창(
              {snapshot.meta.window?.from} ~ {snapshot.meta.window?.to}) 기준 자체 집계. AI 추천은 품질·판매
              순위가 아니며, 공식 순위는 GenRank.com에서 확인하세요.
            </p>
          </section>
        ) : null}
      </div>
    </div>
  );
}
