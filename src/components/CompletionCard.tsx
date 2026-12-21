'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Completion,
  decodeCompletion,
  encodeCompletion,
  formatDate,
  readLastCompletion,
} from '@/lib/storage';
import { snapshot } from '@/lib/data';

const CARD_W = 1080;
const CARD_H = 1920;

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = ch;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

async function drawCard(canvas: HTMLCanvasElement, completion: Completion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { meta } = snapshot;

  try {
    await Promise.all([
      document.fonts.load('700 108px "NanumMyeongjo"'),
      document.fonts.load('400 108px "NanumMyeongjo"'),
      document.fonts.load('400 34px "Pretendard"'),
      document.fonts.load('600 34px "Pretendard"'),
      document.fonts.load('700 34px "Pretendard"'),
    ]);
    await document.fonts.ready;
  } catch {
    /* 폰트가 준비되지 않으면 시스템 글꼴로 그린다 */
  }

  const paper = '#f4ecdc';
  const paperHi = '#fbf7ee';
  const ink = '#241c13';
  const ink2 = '#5b4b39';
  const ink3 = '#85735d';
  const stamp = '#b23a2c';
  const pine = '#2f4b3a';
  const line = '#cdbb9c';

  const serif = '"NanumMyeongjo", "Noto Serif KR", serif';
  const sans = '"Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';

  ctx.clearRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 종이 결: 아주 옅은 점 무늬
  ctx.fillStyle = 'rgba(36, 28, 19, 0.045)';
  for (let x = 24; x < CARD_W; x += 24) {
    for (let y = 24; y < CARD_H; y += 24) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // 이중 테두리
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, CARD_W - 72, CARD_H - 72);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, CARD_W - 112, CARD_H - 112);

  // 상단 라벨
  ctx.textAlign = 'center';
  ctx.fillStyle = ink2;
  ctx.font = `600 34px ${sans}`;
  ctx.fillText('동네 한 바퀴 · 평택 AI 추천 원정대', CARD_W / 2, 140);
  ctx.fillStyle = ink3;
  ctx.font = `400 28px ${sans}`;
  ctx.fillText(`${meta.edition} 에디션 · 출처: GenRank.com`, CARD_W / 2, 190);

  // 제목
  ctx.fillStyle = ink;
  ctx.font = `700 104px ${serif}`;
  ctx.fillText('이번 주말', CARD_W / 2, 340);
  ctx.fillText('평택 AI 원정대', CARD_W / 2, 470);
  ctx.fillStyle = stamp;
  ctx.fillText('완주 카드', CARD_W / 2, 600);

  // 코스 이름
  ctx.fillStyle = ink;
  ctx.font = `600 42px ${sans}`;
  ctx.fillText(completion.title, CARD_W / 2, 690);
  if (completion.subtitle) {
    ctx.fillStyle = ink2;
    ctx.font = `400 30px ${sans}`;
    ctx.fillText(completion.subtitle, CARD_W / 2, 740);
  }
  ctx.fillStyle = ink3;
  ctx.font = `400 30px ${sans}`;
  ctx.fillText(`${formatDate(completion.completedAt)} 완주`, CARD_W / 2, 800);

  // 점선 구분
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.moveTo(110, 846);
  ctx.lineTo(CARD_W - 110, 846);
  ctx.stroke();
  ctx.setLineDash([]);

  // 장소 3곳
  const startY = 900;
  const rowH = 236;
  completion.stops.slice(0, 3).forEach((stop, i) => {
    const cy = startY + i * rowH + 84;

    // 완주 도장 (살짝 기울인 원형)
    ctx.save();
    ctx.translate(190, cy);
    ctx.rotate((-9 * Math.PI) / 180);
    ctx.strokeStyle = stamp;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = stamp;
    ctx.textAlign = 'center';
    ctx.font = `700 44px ${serif}`;
    ctx.fillText('완주', 0, 12);
    ctx.font = `600 22px ${sans}`;
    ctx.fillText(`0${i + 1}`, 0, -34);
    ctx.restore();

    // 장소 이름
    const textX = 310;
    const maxW = CARD_W - textX - 90;
    ctx.textAlign = 'left';
    ctx.fillStyle = ink;
    ctx.font = `700 56px ${serif}`;
    const lines = wrapLines(ctx, stop.name, maxW);
    lines.slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, textX, cy - 26 + li * 64);
    });
    const afterNameY = cy - 26 + Math.min(lines.length, 2) * 64;

    ctx.fillStyle = ink2;
    ctx.font = `600 30px ${sans}`;
    ctx.fillText(
      `${stop.categoryShort} · AI ${stop.aiOutOf}곳 중 ${stop.aiCount}곳 언급`,
      textX,
      afterNameY + 22,
    );
    ctx.fillStyle = ink3;
    ctx.font = `400 26px ${sans}`;
    ctx.fillText(
      stop.visitedAt ? `${formatDate(stop.visitedAt)} 방문 도장` : `${meta.edition} 에디션 기준`,
      textX,
      afterNameY + 62,
    );
  });

  // 하단 구분선
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.moveTo(110, 1660);
  ctx.lineTo(CARD_W - 110, 1660);
  ctx.stroke();
  ctx.setLineDash([]);

  // 푸터 문구
  ctx.textAlign = 'center';
  ctx.fillStyle = ink2;
  ctx.font = `600 30px ${sans}`;
  ctx.fillText('측정 주 ' + meta.edition + ' · 출처: GenRank.com', CARD_W / 2, 1722);
  ctx.fillStyle = ink3;
  ctx.font = `400 26px ${sans}`;
  ctx.fillText('AI 추천은 품질·판매 순위가 아닙니다. 화면의 순서는 자체 집계입니다.', CARD_W / 2, 1768);
  ctx.fillStyle = pine;
  ctx.font = `600 28px ${sans}`;
  ctx.fillText('동네 한 바퀴 — 평택 주말 원정 수첩', CARD_W / 2, 1818);
}

export function CompletionCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [completion, setCompletion] = useState<Completion | null | undefined>(undefined);
  const [drawn, setDrawn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const c = searchParams.get('c');
    if (c) {
      const decoded = decodeCompletion(c);
      if (decoded) {
        setCompletion(decoded);
        return;
      }
    }
    setCompletion(readLastCompletion());
  }, [searchParams]);

  useEffect(() => {
    if (completion === undefined) return;
    const canvas = canvasRef.current;
    if (!canvas || !completion) return;
    let cancelled = false;
    setDrawn(false);
    drawCard(canvas, completion).then(() => {
      if (!cancelled) setDrawn(true);
    });
    return () => {
      cancelled = true;
    };
  }, [completion]);

  const savePng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !completion) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setMessage('이미지를 만들지 못했어요. 다시 시도해 주세요.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dongne-hanbakwi-card-${completion.edition || 'pyeongtaek'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setMessage('PNG 이미지를 저장했어요.');
    }, 'image/png');
  }, [completion]);

  const share = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !completion) return;
    const shareUrl = `${window.location.origin}/card/?c=${encodeCompletion(completion)}`;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      const file = blob ? new File([blob], `dongne-hanbakwi-card.png`, { type: 'image/png' }) : null;
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[] }) => boolean;
        share?: (data: { files?: File[]; title?: string; text?: string; url?: string }) => Promise<void>;
      };
      if (nav.share && file && nav.canShare?.({ files: [file] })) {
        await nav.share({
          files: [file],
          title: '이번 주말 평택 AI 원정대 완주 카드',
          text: `출처: GenRank.com · ${snapshot.meta.edition} 에디션`,
        });
        return;
      }
      if (nav.share) {
        await nav.share({ title: '동네 한 바퀴 완주 카드', url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setMessage('공유 링크를 복사했어요.');
    } catch {
      setMessage('공유를 취소했어요.');
    }
  }, [completion]);

  const copyLink = useCallback(async () => {
    if (!completion) return;
    const shareUrl = `${window.location.origin}/card/?c=${encodeCompletion(completion)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setMessage('공유 링크를 복사했어요.');
    } catch {
      const input = document.getElementById('share-url') as HTMLInputElement | null;
      input?.focus();
      input?.select();
      setMessage('아래 공유 링크를 길게 눌러 복사해 주세요.');
    }
  }, [completion]);

  if (completion === undefined) {
    return <p className="loading-note">완주 카드를 준비하는 중…</p>;
  }

  if (!completion) {
    return (
      <div className="stamps-empty">
        <p className="stamps-empty-title">아직 완주 카드가 없어요</p>
        <p className="stamps-empty-lede">
          주말 3곳 미션을 만들고 세 곳에 모두 방문 도장을 찍으면, 여기서 완주 카드를 PNG로 저장하거나
          공유할 수 있어요.
        </p>
        <div className="hero-actions">
          <Link href="/mission/" className="btn btn-primary btn-lg">
            주말 미션 만들기 <span aria-hidden="true">→</span>
          </Link>
          <Link href="/stamps/" className="btn btn-ghost btn-lg">
            내 도장 보기
          </Link>
        </div>
      </div>
    );
  }

  const shareLink = `${typeof window !== 'undefined' ? window.location.origin : ''}/card/?c=${encodeCompletion(completion)}`;

  return (
    <div className="card-page">
      <header className="page-head">
        <p className="section-kicker">완주 카드 · {snapshot.meta.edition} 에디션</p>
        <h1 className="page-title">이번 주말 평택 AI 원정대 완주 카드</h1>
        <p className="page-lede">
          {completion.title} — 세 곳을 모두 돌았어요. 아래 카드를 PNG 이미지로 저장하거나 링크로 공유해 보세요.
        </p>
      </header>

      <div className="card-preview">
        <canvas
          ref={canvasRef}
          width={CARD_W}
          height={CARD_H}
          className="card-canvas"
          role="img"
          aria-label={`${completion.title} 완주 카드 이미지. ${completion.stops
            .map((s) => s.name)
            .join(', ')}. 출처: GenRank.com ${completion.edition} 에디션`}
        />
      </div>

      <div className="card-actions">
        <button type="button" className="btn btn-stamp btn-lg" onClick={savePng} disabled={!drawn}>
          PNG로 저장
        </button>
        <button type="button" className="btn" onClick={share} disabled={!drawn}>
          공유하기
        </button>
        <button type="button" className="btn btn-ghost" onClick={copyLink} disabled={!drawn}>
          링크 복사
        </button>
      </div>
      {message ? (
        <p className="card-message" role="status">
          {message}
        </p>
      ) : null}
      <div className="share-box">
        <label className="field-label" htmlFor="share-url">
          이 카드의 공유 링크 (로그인 없이 누구나 이 주소로 같은 카드를 볼 수 있어요)
        </label>
        <input
          id="share-url"
          className="input share-url"
          readOnly
          value={shareLink}
          onFocus={(e) => e.currentTarget.select()}
        />
      </div>

      <div className="card-foot">
        <Link href="/stamps/" className="btn btn-ghost">
          ← 도장판으로 돌아가기
        </Link>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            router.push('/mission/');
          }}
        >
          다른 주말 미션 만들기 →
        </button>
      </div>
      <p className="course-note">
        측정 주 {snapshot.meta.edition} · 출처: GenRank.com · AI 추천은 품질·판매 순위가 아닙니다.
      </p>
    </div>
  );
}
