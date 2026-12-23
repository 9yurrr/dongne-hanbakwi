'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUDGETS,
  COMPANIONS,
  THEMES,
  TRANSPORTS,
  type BudgetId,
  type CompanionId,
  type Mission,
  type ParsedMissionQuery,
  type ThemeId,
  type TransportId,
  buildMission,
  defaultSeed,
  missionApiUrl,
  missionQuery,
  parseMissionQuery,
  previewCategoryKeys,
  rerollMission,
} from '@/lib/mission';
import { AiMentionStamps } from './AiMentionStamps';
import { saveActiveMission } from '@/lib/storage';
import { snapshot } from '@/lib/data';

interface ApiMeta {
  source: 'live' | 'snapshot' | 'local';
  edition?: string;
  calls?: number;
  latencyMs?: number;
  notice?: string | null;
  degraded?: boolean;
  partial?: boolean;
  liveCategories?: string[];
}

type Phase = 'idle' | 'loading' | 'ready';

function shortOf(key: string): string {
  return snapshot.categories.find((c) => c.key === key)?.short ?? key;
}

export function MissionPlanner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [companion, setCompanion] = useState<CompanionId | null>(null);
  const [theme, setTheme] = useState<ThemeId | null>(null);
  const [budget, setBudget] = useState<BudgetId>('any');
  const [transport, setTransport] = useState<TransportId>('any');
  const [mission, setMission] = useState<Mission | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [apiMeta, setApiMeta] = useState<ApiMeta | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [copied, setCopied] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const slowTimerRef = useRef<number | null>(null);
  const lastRequestRef = useRef<ParsedMissionQuery | null>(null);
  const lastParamKey = useRef<string>('');

  const clearSlowTimer = () => {
    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
  };

  const scrollToResult = () => {
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  /**
   * /api/genrank 를 실제로 호출한다 (GenRank API v2 실시간 → 서버가 실패 시 스냅샷으로 폴백).
   * 네트워크·서버 오류로 응답을 아예 받지 못하면 클라이언트의 스냅샷 코어로 폴백하고
   * 오류 배너 + 재시도 버튼을 보여 준다.
   */
  const requestMission = useCallback(
    async (params: ParsedMissionQuery, opts: { replaceUrl?: boolean } = {}) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      lastRequestRef.current = params;

      setPhase('loading');
      setSlow(false);
      setErrorMsg(null);
      setApiMeta(null);
      setCopied(false);
      clearSlowTimer();
      slowTimerRef.current = window.setTimeout(() => setSlow(true), 4500);

      if (opts.replaceUrl !== false) {
        lastParamKey.current = `${params.companion}|${params.theme}|${params.seed}|${params.budget}|${params.transport}`;
        router.replace(`/mission/?${missionQuery(params)}`, { scroll: false });
      }

      try {
        const res = await fetch(missionApiUrl(params), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!json || !json.mission || !Array.isArray(json.mission.stops)) {
          throw new Error('응답 형식이 올바르지 않아요');
        }
        if (controller.signal.aborted) return;
        const source: ApiMeta['source'] = json.source === 'live' ? 'live' : 'snapshot';
        setMission(json.mission as Mission);
        setApiMeta({
          source,
          edition: json.edition,
          calls: json.calls,
          latencyMs: json.latencyMs,
          notice: json.notice ?? null,
          degraded: Boolean(json.degraded),
          partial: Boolean(json.partial),
          liveCategories: json.liveCategories,
        });
        setPhase('ready');
        scrollToResult();
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || controller.signal.aborted) return;
        // 저장된 스냅샷으로 로컬 폴백 — 화면이 비지 않게 하고, 오류 배너에서 재시도할 수 있다.
        const local = buildMission(params.companion, params.theme, params.seed, params.budget, params.transport);
        setMission(local);
        setApiMeta({ source: 'local', edition: snapshot.meta.edition });
        setErrorMsg(
          `실시간 GenRank.com API 응답을 받지 못했어요. 우선 저장된 스냅샷(${snapshot.meta.edition} 에디션)으로 코스를 만들었어요.`,
        );
        setPhase('ready');
        scrollToResult();
      } finally {
        clearSlowTimer();
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [router],
  );

  // 공유 링크(?with=&theme=&seed=&budget=&transport=)로 들어오면 같은 코스를 /api/genrank 로 다시 만든다.
  useEffect(() => {
    const parsed = parseMissionQuery({
      with: searchParams.get('with'),
      theme: searchParams.get('theme'),
      seed: searchParams.get('seed'),
      budget: searchParams.get('budget'),
      transport: searchParams.get('transport'),
    });
    if (!parsed) return;
    const key = `${parsed.companion}|${parsed.theme}|${parsed.seed}|${parsed.budget}|${parsed.transport}`;
    if (key === lastParamKey.current) return;
    lastParamKey.current = key;
    setCompanion(parsed.companion);
    setTheme(parsed.theme);
    setBudget(parsed.budget);
    setTransport(parsed.transport);
    requestMission(parsed, { replaceUrl: false });
  }, [searchParams, requestMission]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      clearSlowTimer();
    };
  }, []);

  const selectedThemeDef = useMemo(() => THEMES.find((t) => t.id === theme) ?? null, [theme]);
  const selectedCompanion = useMemo(
    () => COMPANIONS.find((c) => c.id === companion) ?? null,
    [companion],
  );
  const selectedBudget = useMemo(() => BUDGETS.find((b) => b.id === budget) ?? BUDGETS[0], [budget]);
  const selectedTransport = useMemo(
    () => TRANSPORTS.find((t) => t.id === transport) ?? TRANSPORTS[0],
    [transport],
  );

  const previewPicks = useMemo(() => {
    if (!selectedThemeDef || !selectedCompanion) return null;
    const keys = previewCategoryKeys(selectedCompanion.id, selectedThemeDef.id, budget, transport);
    if (keys.length === 0) return null;
    return keys
      .slice(0, 3)
      .map((k) => shortOf(k))
      .join(' → ');
  }, [selectedThemeDef, selectedCompanion, budget, transport]);

  const previewEmpty = Boolean(selectedThemeDef && selectedCompanion && !previewPicks);

  const selectionDirty = Boolean(
    mission &&
      companion &&
      theme &&
      (mission.companion !== companion ||
        mission.theme !== theme ||
        (mission.budget ?? 'any') !== budget ||
        (mission.transport ?? 'any') !== transport),
  );

  function generate() {
    if (!companion || !theme) return;
    requestMission({ companion, theme, seed: defaultSeed(), budget, transport });
  }

  function reroll() {
    if (!mission) return;
    // 지금 코스와 다른 조합이 나오는 시드를 먼저 찾고(스냅샷 코어), 같은 조건으로 서버에 다시 요청한다.
    const nextLocal = rerollMission({ ...mission, companion: mission.companion, theme: mission.theme, budget, transport });
    requestMission({
      companion: mission.companion,
      theme: mission.theme,
      seed: nextLocal.seed,
      budget,
      transport,
    });
  }

  function retry() {
    const params = lastRequestRef.current;
    if (params) requestMission(params, { replaceUrl: false });
  }

  function useSnapshotNow() {
    const params = lastRequestRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    clearSlowTimer();
    const base: ParsedMissionQuery =
      params ??
      (companion && theme
        ? { companion, theme, seed: defaultSeed(), budget, transport }
        : { companion: 'couple', theme: 'taste', seed: defaultSeed(), budget, transport });
    const local = buildMission(base.companion, base.theme, base.seed, base.budget, base.transport);
    setMission(local);
    setApiMeta({
      source: 'local',
      edition: snapshot.meta.edition,
      notice: `저장된 스냅샷(${snapshot.meta.edition} 에디션)으로 먼저 보여 드려요. 실시간 API가 응답하면 다시 시도해 보세요.`,
    });
    setErrorMsg(null);
    setSlow(false);
    setPhase('ready');
    scrollToResult();
  }

  function resetFilters() {
    setBudget('any');
    setTransport('any');
    const base = lastRequestRef.current;
    if (base) {
      requestMission({ ...base, budget: 'any', transport: 'any' }, { replaceUrl: false });
    }
  }

  function startStampBoard() {
    if (!mission || mission.stops.length === 0) return;
    saveActiveMission(mission);
    router.push('/stamps/');
  }

  async function copyLink() {
    if (!mission) return;
    const url = `${window.location.origin}/mission/?${missionQuery({
      companion: mission.companion,
      theme: mission.theme,
      seed: mission.seed,
      budget: mission.budget ?? 'any',
      transport: mission.transport ?? 'any',
    })}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('아래 주소를 복사해 주세요', url);
    }
  }

  const loading = phase === 'loading';
  const isEmptyResult = phase === 'ready' && mission !== null && mission.stops.length === 0;
  const showCourse = phase === 'ready' && mission !== null && mission.stops.length > 0;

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
          {THEMES.map((t) => {
            const picks = companion
              ? previewCategoryKeys(companion, t.id, budget, transport)
                  .slice(0, 3)
                  .map((k) => shortOf(k))
              : [];
            return (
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
                      {picks.length ? picks.join(' → ') : '이 예산·이동수단에 맞는 업종이 없어요'}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="planner-step" aria-labelledby="step-budget">
        <div className="step-head">
          <span className="step-no">03</span>
          <h2 id="step-budget">예산은 어느 정도인가요?</h2>
        </div>
        <div className="option-cards option-cards-3" role="radiogroup" aria-label="예산">
          {BUDGETS.map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={budget === b.id}
              className={`option-card ${budget === b.id ? 'is-active' : ''}`}
              onClick={() => setBudget(b.id)}
            >
              <span className="option-name">{b.name}</span>
              <span className="option-line">{b.line}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="planner-step" aria-labelledby="step-transport">
        <div className="step-head">
          <span className="step-no">04</span>
          <h2 id="step-transport">어떻게 이동하나요?</h2>
        </div>
        <div className="option-cards option-cards-3" role="radiogroup" aria-label="이동수단">
          {TRANSPORTS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={transport === t.id}
              className={`option-card ${transport === t.id ? 'is-active' : ''}`}
              onClick={() => setTransport(t.id)}
            >
              <span className="option-name">{t.name}</span>
              <span className="option-line">{t.line}</span>
            </button>
          ))}
        </div>
        <p className="planner-fine">
          * 예산·이동수단은 업종 성격에 따른 편집 분류예요(실제 가격이나 거리를 조회하지 않아요). 필터를 바꾸면 후보
          업종과 고르는 가게가 실제로 달라집니다.
        </p>
      </section>

      <div className="planner-cta">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!companion || !theme || loading}
          onClick={generate}
        >
          {loading ? 'GenRank API에서 불러오는 중…' : '이 선택으로 3곳 코스 만들기'} <span aria-hidden="true">→</span>
        </button>
        <p className="planner-cta-note">
          {loading
            ? '잠시만 기다려 주세요 — 이번 주 평택 응답으로 코스를 계산하고 있어요.'
            : companion && theme && previewPicks
              ? `${selectedCompanion?.name} × ${selectedThemeDef?.name} × ${selectedBudget.name} × ${selectedTransport.name}: ${previewPicks}`
              : previewEmpty
                ? '이 예산·이동수단 조합에는 맞는 업종이 없어요. 예산이나 이동수단을 바꿔 보세요.'
                : '네 가지를 고르면 AI가 이번 주 이름을 부른 가게로 3곳 코스를 짜 드려요.'}
        </p>
        {selectionDirty && !loading ? (
          <p className="planner-dirty" role="status">
            선택이 바뀌었어요. &lsquo;이 선택으로 3곳 코스 만들기&rsquo;를 누르면 새로 만들어요.
          </p>
        ) : null}
      </div>

      <div ref={resultRef} aria-live="polite">
        {loading ? (
          <section className="course-skeleton" role="status" aria-busy="true" data-loading="mission">
            <div className="skeleton-head">
              <p className="section-kicker">GenRank API v2 · 실시간 계산 중</p>
              <p className="skeleton-status">
                <span className="skeleton-spinner" aria-hidden="true" />
                이번 주 평택 응답을 불러와 3곳 코스를 계산하고 있어요…
              </p>
            </div>
            <div className="skeleton-cards" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div className="skeleton-card" key={i}>
                  <span className="sk-no" />
                  <div className="sk-lines">
                    <span className="sk-line sk-w35" />
                    <span className="sk-line sk-w70" />
                    <span className="sk-line sk-w50" />
                    <span className="sk-line sk-w80" />
                  </div>
                </div>
              ))}
            </div>
            {slow ? (
              <div className="notice notice-slow" role="alert" data-slow="true">
                <strong>평소보다 오래 걸리고 있어요 (4.5초 이상).</strong> GenRank.com API가 느릴 때는 저장된 스냅샷으로
                먼저 볼 수 있어요.
                <button type="button" className="btn btn-small" onClick={useSnapshotNow}>
                  저장된 스냅샷으로 먼저 보기
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {phase === 'ready' && errorMsg ? (
          <div className="banner banner-error" role="alert" data-banner="api-error">
            <div>
              <strong>GenRank.com API 응답을 받지 못했어요.</strong> {errorMsg}
            </div>
            <button type="button" className="btn btn-small btn-primary" onClick={retry} data-retry="api">
              다시 시도
            </button>
          </div>
        ) : null}

        {phase === 'ready' && !errorMsg && apiMeta && apiMeta.source !== 'live' ? (
          <div className="banner banner-warn" role="status" data-banner="snapshot">
            <div>
              <strong>{apiMeta.source === 'local' ? '저장된 스냅샷으로 먼저 보여 드려요.' : '지금은 스냅샷으로 보여 드려요.'}</strong>{' '}
              {apiMeta.notice ||
                `GenRank.com API가 응답하지 않아 저장된 스냅샷(${apiMeta.edition ?? snapshot.meta.edition} 에디션)으로 계산했어요.`}
            </div>
            <button type="button" className="btn btn-small" onClick={retry} data-retry="api">
              실시간으로 다시 시도
            </button>
          </div>
        ) : null}

        {phase === 'ready' && apiMeta?.source === 'live' && mission && mission.stops.length > 0 ? (
          <p className="api-live-strip" data-source="live">
            <span aria-hidden="true">✓</span>{' '}
            {apiMeta.calls === 0
              ? '실시간 GenRank.com API v2 응답(10분 캐시)으로 계산했어요'
              : '실시간 GenRank.com API v2 응답으로 방금 계산했어요'}{' '}
            · 에디션 {apiMeta.edition ?? snapshot.meta.edition}
            {typeof apiMeta.calls === 'number' ? ` · API ${apiMeta.calls}회 호출` : ''}
            {typeof apiMeta.latencyMs === 'number' ? ` · ${apiMeta.latencyMs}ms` : ''}
          </p>
        ) : null}

        {isEmptyResult && mission ? (
          <div className="empty-state planner-empty" role="status" data-empty="mission">
            <p>
              <strong>이 조건에 맞는 업종이 아직 없어요.</strong>
            </p>
            <p className="empty-sub">
              {selectedCompanion?.name ?? mission.companion} × {selectedThemeDef?.name ?? mission.theme} × 예산{' '}
              {BUDGETS.find((b) => b.id === (mission.budget ?? 'any'))?.name} × 이동{' '}
              {TRANSPORTS.find((t) => t.id === (mission.transport ?? 'any'))?.name} 조합에는 맞는 업종을 찾지
              못했어요. 필터를 초기화하면 3곳 코스를 만들 수 있어요.
            </p>
            <button type="button" className="btn btn-primary" onClick={resetFilters} data-reset="filters">
              필터 초기화 (3곳 코스 다시 만들기)
            </button>
          </div>
        ) : null}

        {showCourse && mission ? (
          <section className="course-result" aria-labelledby="course-title">
            <header className="course-head">
              <p className="section-kicker">이번 주말 평택 코스 · {mission.edition} 에디션</p>
              <h2 id="course-title" className="course-title">
                {mission.title}
              </h2>
              <p className="course-sub">{mission.subtitle}</p>
            </header>

            {mission.shortened ? (
              <div className="notice notice-soft" role="status" data-shortened="mission">
                조건에 맞는 업종이 {mission.stops.length}곳뿐이라 {mission.stops.length}곳 코스로 만들었어요. 예산·이동수단을
                &lsquo;상관없음&rsquo;으로 바꾸면 3곳을 채울 수 있어요.
              </div>
            ) : null}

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
                      <a className="btn btn-small" href={stop.mapNaver} target="_blank" rel="noreferrer">
                        네이버지도
                      </a>
                      <a className="btn btn-small" href={stop.mapKakao} target="_blank" rel="noreferrer">
                        카카오맵
                      </a>
                      <Link className="btn btn-small btn-ghost" href={stop.localUrl}>
                        가게 상세
                      </Link>
                      <a className="btn btn-small btn-ghost" href={stop.entityUrl} target="_blank" rel="noreferrer">
                        GenRank에서 이 가게 ↗
                      </a>
                      {stop.genrankCategoryRankUrl ? (
                        <a
                          className="btn btn-small btn-ghost"
                          href={stop.genrankCategoryRankUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          평택 {stop.categoryShort} 순위 ↗
                        </a>
                      ) : null}
                      {stop.questionUrl ? (
                        <a className="btn btn-small btn-ghost" href={stop.questionUrl} target="_blank" rel="noreferrer">
                          질문 페이지 ↗
                        </a>
                      ) : null}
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
              측정 주 {mission.edition} · 출처: GenRank.com · 최근 4주 창({snapshot.meta.window?.from} ~{' '}
              {snapshot.meta.window?.to}) 기준 자체 집계.{' '}
              {apiMeta?.source === 'live'
                ? '이 코스는 GenRank API v2 실시간 응답으로 계산했어요.'
                : `지금은 저장된 스냅샷(${snapshot.meta.edition} 에디션) 기준이에요.`}{' '}
              AI 추천은 품질·판매 순위가 아니며, 공식 순위는 GenRank.com에서 확인하세요.
            </p>
          </section>
        ) : null}
      </div>
    </div>
  );
}
