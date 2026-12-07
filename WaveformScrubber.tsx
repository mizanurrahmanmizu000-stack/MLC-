import React, { useCallback, useEffect, useRef, useState } from 'react';

interface WaveformScrubberProps {
  peaks: number[];
  isPlaying: boolean;
  getCurrentTime: () => number;
  resetSignal: number;
  duration: number;
  trimStart?: number;
  trimEnd?: number;
  speed: number;
  tapeLink: boolean;
  pitchSemitones: number;
  onSeek: (trackSeconds: number) => void;
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const WaveformScrubber = React.memo(function WaveformScrubber({
  peaks,
  isPlaying,
  getCurrentTime,
  resetSignal,
  duration,
  trimStart = 0,
  trimEnd = 0,
  speed,
  tapeLink,
  pitchSemitones,
  onSeek,
}: WaveformScrubberProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const barsRef = useRef<(HTMLDivElement | null)[]>([]);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);
  const draggingRef = useRef(false);
  const [seekPreviewTime, setSeekPreviewTime] = useState<number | null>(null);

  const safeStart =
    duration > 0 ? Math.max(0, Math.min(Math.max(0, duration - 0.5), trimStart)) : 0;
  const safeEnd =
    duration > 0
      ? trimEnd > 0.2
        ? Math.min(duration, Math.max(safeStart + 0.5, trimEnd))
        : duration
      : 0;
  const isTrimmed = duration > 0 && (safeStart > 0.1 || safeEnd < duration - 0.1);

  const effectiveRate = tapeLink
    ? speed * Math.pow(2, pitchSemitones / 12)
    : speed;
  const safeRate = Math.max(0.2, effectiveRate);
  const activeSpan = Math.max(0, safeEnd - safeStart);
  const scaledDuration = activeSpan > 0 ? activeSpan / safeRate : 0;

  const paintProgress = useCallback(
    (trackSec: number) => {
      const progress = duration > 0 ? Math.max(0, Math.min(1, trackSec / duration)) : 0;
      const startRatio = duration > 0 ? safeStart / duration : 0;
      const endRatio = duration > 0 ? safeEnd / duration : 1;
      const totalBars = peaks.length;

      for (let i = 0; i < totalBars; i++) {
        const el = barsRef.current[i];
        if (!el) continue;
        const barRatio = i / Math.max(1, totalBars - 1);
        const insideTrim = barRatio >= startRatio - 0.005 && barRatio <= endRatio + 0.005;

        el.style.opacity = insideTrim ? '1' : '0.26';
        el.style.backgroundColor =
          insideTrim && barRatio <= progress
            ? '#E59A4C'
            : insideTrim
              ? 'rgba(244, 239, 234, 0.2)'
              : 'rgba(244, 239, 234, 0.14)';
      }

      if (timeLabelRef.current) {
        const relativeTrack = Math.max(0, Math.min(activeSpan, trackSec - safeStart));
        const scaledCurrent = activeSpan > 0 ? relativeTrack / safeRate : 0;
        timeLabelRef.current.textContent = `${formatTimecode(scaledCurrent)} / ${formatTimecode(scaledDuration)}`;
      }
    },
    [activeSpan, duration, peaks.length, safeEnd, safeRate, safeStart, scaledDuration]
  );

  useEffect(() => {
    const t = seekPreviewTime !== null ? seekPreviewTime : getCurrentTime();
    paintProgress(t);
  }, [paintProgress, seekPreviewTime, resetSignal, getCurrentTime]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastPaint = 0;

    const tick = (now: number) => {
      if (now - lastPaint >= 80) {
        lastPaint = now;
        if (!draggingRef.current) {
          paintProgress(getCurrentTime());
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, paintProgress, getCurrentTime]);

  const pendingSeekRef = useRef<number | null>(null);

  const seekFromClientX = (clientX: number, commitAudio: boolean) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const sec = Math.max(safeStart, Math.min(safeEnd, ratio * duration));
    setSeekPreviewTime(sec);
    paintProgress(sec);
    pendingSeekRef.current = sec;
    if (commitAudio) {
      pendingSeekRef.current = null;
      onSeek(sec);
    }
  };

  const rawCur = seekPreviewTime !== null ? seekPreviewTime : getCurrentTime();
  const initialScaledCurrent =
    activeSpan > 0 ? Math.max(0, Math.min(activeSpan, rawCur - safeStart)) / safeRate : 0;

  const startPct = duration > 0 ? (safeStart / duration) * 100 : 0;
  const endPct = duration > 0 ? (safeEnd / duration) * 100 : 100;

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Track playback position"
        aria-valuemin={Math.round(safeStart)}
        aria-valuemax={Math.round(safeEnd)}
        aria-valuenow={Math.round(getCurrentTime())}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          seekFromClientX(e.clientX, !isPlaying);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            seekFromClientX(e.clientX, false);
          }
        }}
        onPointerUp={() => {
          if (pendingSeekRef.current !== null) {
            onSeek(pendingSeekRef.current);
            pendingSeekRef.current = null;
          }
          draggingRef.current = false;
          setSeekPreviewTime(null);
        }}
        onPointerCancel={() => {
          if (pendingSeekRef.current !== null) {
            onSeek(pendingSeekRef.current);
            pendingSeekRef.current = null;
          }
          draggingRef.current = false;
          setSeekPreviewTime(null);
        }}
        onKeyDown={(e) => {
          if (duration <= 0) return;
          const curr = getCurrentTime();
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            const next = Math.min(safeEnd, curr + 5);
            paintProgress(next);
            onSeek(next);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            const next = Math.max(safeStart, curr - 5);
            paintProgress(next);
            onSeek(next);
          }
        }}
        className="relative flex h-12 w-full cursor-pointer items-center gap-[2px] overflow-hidden rounded-lg bg-[#12100E] px-2.5 py-2 focus-visible:outline-2 focus-visible:outline-[#E59A4C]"
      >
        {isTrimmed && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 z-10 w-[2px] bg-[#E59A4C]/80"
              style={{ left: `${startPct}%` }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 z-10 w-[2px] bg-[#E59A4C]/80"
              style={{ left: `calc(${endPct}% - 2px)` }}
            />
          </>
        )}

        {peaks.map((amp, i) => {
          const heightPct = Math.max(14, Math.round(amp * 100));
          return (
            <div key={i} className="flex h-full flex-1 items-center justify-center">
              <div
                ref={(el) => {
                  barsRef.current[i] = el;
                }}
                className="w-full rounded-[1px]"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: 'rgba(244, 239, 234, 0.2)',
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9E958B] font-mono-tabular">
        <span ref={timeLabelRef}>
          {formatTimecode(initialScaledCurrent)} / {formatTimecode(scaledDuration)}
        </span>
        <span>
          {isTrimmed
            ? `Trim ${formatTimecode(safeStart)}–${formatTimecode(safeEnd)} · `
            : `Source ${formatTimecode(duration)} · `}
          {effectiveRate.toFixed(2)}x output
        </span>
      </div>
    </div>
  );
});
