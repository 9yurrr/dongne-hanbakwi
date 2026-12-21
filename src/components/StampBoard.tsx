'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type Completion,
  type Stamp,
  type StampMap,
  formatDate,
  formatDateTime,
  makeCompletion,
  readActiveMission,
  readCompletions,
  readStamps,
  removeStamp,
  resizePhotoToDataUrl,
  saveLastCompletion,
  saveStamp,
  upsertCompletion,
} from '@/lib/storage';
import type { Mission, MissionStop } from '@/lib/mission';

export function StampBoard() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [mission, setMission] = useState<Mission | null>(null);
  const [stamps, setStamps] = useState<StampMap>({});
  const [completions, setCompletions] = useState<Completion[]>([]);

  // 도장 찍기 폼 상태
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [memo, setMemo] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMission(readActiveMission());
    setStamps(readStamps());
    setCompletions(readCompletions());
    setMounted(true);
  }, []);

  const doneCount = useMemo(() => {
    if (!mission) return 0;
    return mission.stops.filter((s) => Boolean(stamps[s.placeId])).length;
  }, [mission, stamps]);

  const completed = Boolean(mission && mission.stops.length > 0 && doneCount === mission.stops.length);
  const alreadyRecorded = completions.some((c) => c.missionId === mission?.id);

  function openForm(stop: MissionStop) {
    const existing = stamps[stop.placeId];
    setOpenFor(stop.placeId);
    setMemo(existing?.memo ?? '');
    setPhoto(existing?.photo ?? null);
    setPhotoError(null);
    setPhotoBusy(false);
  }

  function closeForm() {
    setOpenFor(null);
    setMemo('');
    setPhoto(null);
    setPhotoError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onPhotoPicked(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('이미지 파일만 올릴 수 있어요.');
      return;
    }
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const dataUrl = await resizePhotoToDataUrl(file, 640);
      setPhoto(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : '사진을 처리하지 못했어요.');
    } finally {
      setPhotoBusy(false);
    }
  }

  function commitStamp(stop: MissionStop) {
    const prev = stamps[stop.placeId];
    const next: Stamp = {
      placeId: stop.placeId,
      name: stop.name,
      categoryShort: stop.categoryShort,
      visitedAt: prev?.visitedAt ?? new Date().toISOString(),
      memo: memo.trim() ? memo.trim() : undefined,
      photo: photo ?? undefined,
    };
    const map = saveStamp(next);
    setStamps(map);
    closeForm();
  }

  function eraseStamp(placeId: string) {
    const map = removeStamp(placeId);
    setStamps(map);
  }

  function makeCard() {
    if (!mission) return;
    const completion = makeCompletion(mission, stamps);
    const list = upsertCompletion(completion);
    setCompletions(list);
    router.push('/card/');
  }

  if (!mounted) {
    return <p className="loading-note">도장 수첩을 여는 중…</p>;
  }

  if (!mission) {
    return (
      <div className="stamps-empty">
        <p className="stamps-empty-title">아직 도장판이 없어요</p>
        <p className="stamps-empty-lede">
          이번 주말 3곳 미션을 먼저 만들면, 여기에 방문 도장을 찍을 수 있는 수첩이 생겨요.
          가게 상세 페이지에서 바로 도장을 찍어도 됩니다.
        </p>
        <Link href="/mission/" className="btn btn-primary btn-lg">
          이번 주말 3곳 미션 만들기 <span aria-hidden="true">→</span>
        </Link>
        {completions.length > 0 ? <CompletionHistory list={completions} /> : null}
      </div>
    );
  }

  return (
    <div className="board">
      <section className="board-head" aria-label="이번 도장판">
        <p className="section-kicker">내 도장 수첩 · {mission.edition} 에디션</p>
        <h2 className="board-title">{mission.title}</h2>
        <p className="board-sub">{mission.subtitle}</p>

        <div className="board-progress" aria-label={`${doneCount} / ${mission.stops.length} 곳 완주`}>
          <ol className="progress-stamps">
            {mission.stops.map((stop) => {
              const done = Boolean(stamps[stop.placeId]);
              return (
                <li key={stop.placeId} className={`progress-stamp ${done ? 'is-done' : ''}`}>
                  <span className="progress-stamp-mark" aria-hidden="true">
                    {done ? '도장' : stop.order}
                  </span>
                  <span className="progress-stamp-name">{stop.name}</span>
                </li>
              );
            })}
          </ol>
          <p className="board-progress-text">
            <strong>{doneCount}</strong> / {mission.stops.length} 곳 완주
          </p>
        </div>
      </section>

      {completed ? (
        <section className="board-complete" aria-live="polite">
          <p className="board-complete-kicker">원정 완주</p>
          <h2 className="board-complete-title">세 곳을 모두 돌았어요!</h2>
          <p className="board-complete-lede">
            이번 주말 평택 AI 원정대 완주 카드를 PNG 이미지로 저장하거나 공유해 보세요.
          </p>
          <button type="button" className="btn btn-stamp btn-lg" onClick={makeCard}>
            {alreadyRecorded ? '완주 카드 다시 보기' : '완주 카드 만들기'} <span aria-hidden="true">→</span>
          </button>
        </section>
      ) : null}

      <ol className="stamp-list">
        {mission.stops.map((stop) => {
          const stamp = stamps[stop.placeId];
          const isOpen = openFor === stop.placeId;
          return (
            <li key={stop.placeId} className={`stamp-row ${stamp ? 'is-done' : ''}`}>
              <div className="stamp-row-mark" aria-hidden="true">
                {stamp ? <span className="stamp-seal">완주</span> : <span className="stamp-num">{stop.order}</span>}
              </div>
              <div className="stamp-row-body">
                <p className="stamp-row-kicker">
                  {stop.categoryShort} · AI {stop.aiOutOf}곳 중 {stop.aiCount}곳 언급
                </p>
                <h3 className="stamp-row-name">
                  <Link href={stop.localUrl}>{stop.name}</Link>
                </h3>

                {stamp ? (
                  <>
                    <p className="stamp-row-meta">
                      {formatDateTime(stamp.visitedAt)} 방문 도장
                    </p>
                    {stamp.memo ? <p className="stamp-row-memo">“{stamp.memo}”</p> : null}
                    {stamp.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="stamp-photo" src={stamp.photo} alt={`${stop.name} 방문 인증 사진`} />
                    ) : null}
                    <div className="stamp-row-actions">
                      <button type="button" className="btn btn-small btn-ghost" onClick={() => openForm(stop)}>
                        메모·사진 고치기
                      </button>
                      <button
                        type="button"
                        className="btn btn-small btn-ghost"
                        onClick={() => eraseStamp(stop.placeId)}
                      >
                        도장 지우기
                      </button>
                      <a className="btn btn-small" href={stop.mapNaver} target="_blank" rel="noreferrer">
                        네이버지도
                      </a>
                      <a className="btn btn-small" href={stop.mapKakao} target="_blank" rel="noreferrer">
                        카카오맵
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="stamp-row-weekly">{stop.weeklySummary}</p>
                    <div className="stamp-row-actions">
                      <button
                        type="button"
                        className="btn btn-small btn-stamp"
                        onClick={() => openForm(stop)}
                      >
                        방문 도장 찍기
                      </button>
                      <a className="btn btn-small" href={stop.mapNaver} target="_blank" rel="noreferrer">
                        네이버지도
                      </a>
                      <a className="btn btn-small" href={stop.mapKakao} target="_blank" rel="noreferrer">
                        카카오맵
                      </a>
                      <Link className="btn btn-small btn-ghost" href={stop.localUrl}>
                        가게 상세
                      </Link>
                    </div>
                  </>
                )}

                {isOpen ? (
                  <form
                    className="stamp-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitStamp(stop);
                    }}
                  >
                    <label className="field">
                      <span className="field-label">한 줄 메모 (선택)</span>
                      <textarea
                        className="input"
                        name="memo"
                        rows={2}
                        maxLength={120}
                        value={memo}
                        onChange={(e) => setMemo(e.target.value)}
                        placeholder="예: 창가 자리 좋았음, 주차는 건물 뒤로"
                      />
                    </label>
                    <div className="field">
                      <span className="field-label">사진 인증 (선택 · 기기 안에만 저장)</span>
                      <div className="photo-row">
                        <label className="btn btn-small btn-ghost photo-btn">
                          {photoBusy ? '사진 줄이는 중…' : photo ? '사진 바꾸기' : '사진 고르기'}
                          <input
                            ref={fileRef}
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => onPhotoPicked(e.target.files?.[0])}
                          />
                        </label>
                        {photo ? (
                          <button
                            type="button"
                            className="btn btn-small btn-ghost"
                            onClick={() => {
                              setPhoto(null);
                              if (fileRef.current) fileRef.current.value = '';
                            }}
                          >
                            사진 빼기
                          </button>
                        ) : null}
                      </div>
                      {photoError ? <p className="field-error">{photoError}</p> : null}
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="stamp-photo stamp-photo-preview" src={photo} alt="사진 미리보기" />
                      ) : null}
                    </div>
                    <div className="stamp-form-actions">
                      <button type="submit" className="btn btn-stamp">
                        이 자리에서 도장 찍기
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={closeForm}>
                        취소
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      <p className="board-foot">
        도장·메모·사진은 로그인 없이 이 기기의 브라우저(localStorage)에만 저장됩니다.{' '}
        <Link href="/mission/">다른 주말 미션 만들기 →</Link>
      </p>

      <CompletionHistory list={completions} />
    </div>
  );
}

function CompletionHistory({ list }: { list: Completion[] }) {
  const router = useRouter();
  if (list.length === 0) return null;
  return (
    <section className="history" aria-labelledby="history-title">
      <h2 id="history-title">지난 원정 기록</h2>
      <ul className="history-list">
        {list.map((c) => (
          <li key={c.id + c.completedAt} className="history-item">
            <p className="history-date">{formatDate(c.completedAt)} 완주</p>
            <p className="history-title">{c.title}</p>
            <p className="history-places">{c.stops.map((s) => s.name).join(' · ')}</p>
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => {
                saveLastCompletion(c);
                router.push('/card/');
              }}
            >
              완주 카드 다시 보기
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
