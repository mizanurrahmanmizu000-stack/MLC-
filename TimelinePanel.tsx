import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Captions,
  ImagePlus,
  Layers,
  Magnet,
  Music,
  Plus,
  Sparkles,
  Sticker,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  TimelineLayerFocus,
  VideoClip,
  VisualStageState,
} from '../types/studio';
import { formatTimecode } from './WaveformScrubber';

interface TimelinePanelProps {
  stage: VisualStageState;
  trackName: string;
  duration: number;
  peaks: number[];
  beats: number[];
  beatsEnabled: boolean;
  snapToBeat?: boolean;
  onToggleSnapToBeat?: () => void;
  isPlaying: boolean;
  getCurrentTime: () => number;
  resetSignal: number;
  layerFocus: TimelineLayerFocus;
  onSeek: (sec: number) => void;
  onSelectVideoClip: (clipId: string) => void;
  onAddVideoClip: () => void;
  onTrimVideoClipDuration?: (clipId: string, nextDurationSec: number) => void;
  onSelectTransitionBetweenClips?: (clipId: string) => void;
  onSelectAudioLayer: () => void;
  onSelectTextBar: (layerId: string) => void;
  onSelectEffectBar: (layerId: string) => void;
  onSelectStickerBar: (layerId: string) => void;
  onSelectCaptionBar: () => void;
  onSelectOverlayBar: () => void;
  onScrubPreview?: (sec: number) => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = React.memo(({
  stage,
  trackName,
  duration,
  peaks,
  beats,
  beatsEnabled,
  snapToBeat = true,
  onToggleSnapToBeat,
  isPlaying,
  getCurrentTime,
  resetSignal,
  layerFocus,
  onSeek,
  onSelectVideoClip,
  onAddVideoClip,
  onTrimVideoClipDuration,
  onSelectTransitionBetweenClips,
  onSelectAudioLayer,
  onSelectTextBar,
  onSelectEffectBar,
  onSelectStickerBar,
  onSelectCaptionBar,
  onSelectOverlayBar,
  onScrubPreview,
}) => {
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastSeekAtRef = useRef(0);
  const pendingSeekSecRef = useRef<number | null>(null);

  const trimDragRef = useRef<{
    clipId: string;
    edge: 'left' | 'right';
    startX: number;
    origDur: number;
    clipStartSec: number;
  } | null>(null);

  const [timelineZoom, setTimelineZoom] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [snapGuideSec, setSnapGuideSec] = useState<number | null>(null);

  const safeDur = Math.max(1, duration);

  const totalClipDur = useMemo(
    () =>
      stage.videoClips.reduce(
        (sum, c) => sum + Math.max(0.5, c.durationSec) / Math.max(0.25, c.speed ?? 1),
        0
      ),
    [stage.videoClips]
  );

  // Build snap targets from clip cuts, keyframes, and beats
  const snapTargets = useMemo(() => {
    const targets = new Set<number>([0, safeDur]);
    let cum = 0;
    const scaleToAudio = totalClipDur > 0 ? safeDur / totalClipDur : 1;
    for (const c of stage.videoClips) {
      const spd = Math.max(0.25, c.speed ?? 1);
      const d = Math.max(0.5, c.durationSec) / spd;
      const mappedStart = cum * scaleToAudio;
      targets.add(Number(mappedStart.toFixed(2)));
      for (const kf of c.keyframes || []) {
        targets.add(Number((mappedStart + kf.timeSec / spd).toFixed(2)));
      }
      cum += d;
      targets.add(Number((cum * scaleToAudio).toFixed(2)));
    }
    for (const kf of stage.overlay.keyframes || []) {
      targets.add(Number(kf.timeSec.toFixed(2)));
    }
    for (const tl of stage.textLayers) {
      for (const kf of tl.keyframes || []) {
        targets.add(Number(kf.timeSec.toFixed(2)));
      }
    }
    if (snapToBeat) {
      for (const bt of beats) {
        if (bt >= 0 && bt <= safeDur) targets.add(Number(bt.toFixed(2)));
      }
    }
    return Array.from(targets).sort((a, b) => a - b);
  }, [stage.videoClips, stage.overlay.keyframes, stage.textLayers, beats, snapToBeat, safeDur, totalClipDur]);

  const applyMagneticSnap = (rawSec: number): { sec: number; snappedTo: number | null } => {
    const clamped = Math.max(0, Math.min(safeDur, rawSec));
    if (!snapEnabled) return { sec: clamped, snappedTo: null };
    const threshold = Math.max(0.14, Math.min(0.65, (safeDur / 45) / timelineZoom));
    let bestTarget: number | null = null;
    let bestDist = threshold;
    for (const t of snapTargets) {
      const dist = Math.abs(t - clamped);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = t;
      }
    }
    return bestTarget !== null
      ? { sec: bestTarget, snappedTo: bestTarget }
      : { sec: clamped, snappedTo: null };
  };

  const updatePlayheadPosition = (sec: number) => {
    if (!playheadRef.current) return;
    const pct = Math.max(0, Math.min(100, (sec / safeDur) * 100));
    playheadRef.current.style.left = `${pct}%`;
  };

  useEffect(() => {
    updatePlayheadPosition(getCurrentTime());
  }, [resetSignal, safeDur, getCurrentTime, timelineZoom]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (!draggingRef.current) {
        updatePlayheadPosition(getCurrentTime());
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, safeDur, getCurrentTime]);

  const scrubFromClientX = (clientX: number, forceCommit: boolean) => {
    const el = trackAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const rawSec = ratio * safeDur;
    const { sec, snappedTo } = applyMagneticSnap(rawSec);
    setSnapGuideSec(snappedTo);
    updatePlayheadPosition(sec);
    onScrubPreview?.(sec);

    if (forceCommit || !isPlaying) {
      pendingSeekSecRef.current = null;
      lastSeekAtRef.current = performance.now();
      onSeek(sec);
    } else {
      pendingSeekSecRef.current = sec;
    }
  };

  // Build ruler marks scaling with timeline zoom
  const tickCount = timelineZoom >= 3 ? 13 : timelineZoom >= 2 ? 9 : 5;
  const rulerMarks = Array.from({ length: tickCount }, (_, i) => {
    const sec = (safeDur * i) / (tickCount - 1);
    return formatTimecode(sec);
  });

  // Collect keyframe markers positioned on timeline
  const timelineKeyframes = useMemo(() => {
    const pts: { id: string; sec: number; label: string; colorClass: string }[] = [];
    let cum = 0;
    for (const clip of stage.videoClips) {
      const spd = Math.max(0.25, clip.speed ?? 1);
      for (const kf of clip.keyframes || []) {
        pts.push({
          id: `ckf-${clip.id}-${kf.id}`,
          sec: cum + kf.timeSec / spd,
          label: `${clip.label} keyframe`,
          colorClass: 'bg-[#F4EFEA] border-[#E59A4C]',
        });
      }
      cum += Math.max(0.5, clip.durationSec) / spd;
    }
    for (const kf of stage.overlay.keyframes || []) {
      pts.push({
        id: `okf-${kf.id}`,
        sec: kf.timeSec,
        label: 'Overlay keyframe',
        colorClass: 'bg-rose-300 border-rose-500',
      });
    }
    for (const tl of stage.textLayers) {
      for (const kf of tl.keyframes || []) {
        pts.push({
          id: `tkf-${tl.id}-${kf.id}`,
          sec: kf.timeSec,
          label: `${tl.label} keyframe`,
          colorClass: 'bg-amber-300 border-amber-500',
        });
      }
    }
    return pts;
  }, [stage.videoClips, stage.overlay.keyframes, stage.textLayers]);

  const visibleOverlays = [
    ...stage.textLayers.slice(0, 2).map((t) => ({
      id: `tl-text-${t.id}`,
      label: t.text.trim() || t.label,
      kind: 'text' as const,
      targetId: t.id,
      kfCount: t.keyframes?.length ?? 0,
      barClass: 'border-[#E59A4C]/55 bg-[#E59A4C]/22 text-[#F7C893]',
      icon: Type,
    })),
    ...stage.effectLayers.slice(0, 4).map((fx) => ({
      id: `tl-fx-${fx.id}`,
      label: fx.name,
      kind: 'effect' as const,
      targetId: fx.id,
      kfCount: 0,
      barClass: fx.enabled
        ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
        : 'border-white/15 bg-white/5 text-[#7D756D] line-through',
      icon: Sparkles,
    })),
    ...stage.stickerLayers.slice(0, 1).map((st) => ({
      id: `tl-st-${st.id}`,
      label: st.label,
      kind: 'sticker' as const,
      targetId: st.id,
      kfCount: 0,
      barClass: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
      icon: Sticker,
    })),
    ...(stage.captionsEnabled && stage.captions.length > 0
      ? [
          {
            id: 'tl-captions',
            label: `Captions (${stage.captions.length})`,
            kind: 'caption' as const,
            targetId: 'captions',
            kfCount: 0,
            barClass: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
            icon: Captions,
          },
        ]
      : []),
    ...(stage.overlay.enabled
      ? [
          {
            id: 'tl-overlay',
            label: `Overlay: ${stage.overlay.label}`,
            kind: 'overlay' as const,
            targetId: 'overlay',
            kfCount: stage.overlay.keyframes?.length ?? 0,
            barClass: 'border-rose-400/50 bg-rose-500/20 text-rose-200',
            icon: Layers,
          },
        ]
      : []),
  ];

  // Track cumulative start for clip trim snapping
  let clipCumCursor = 0;

  return (
    <div className="rounded-xl border border-white/8 bg-[#141210] p-2.5 sm:p-3 space-y-2 select-none">
      {/* Precision Toolbar: Timeline Zoom & Magnetic Snap */}
      <div className="flex items-center justify-between gap-2 pb-0.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTimelineZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            disabled={timelineZoom <= 1}
            aria-label="Zoom out timeline"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-[#1B1815] text-[#D8D0C6] hover:border-white/25 disabled:opacity-35"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[36px] text-center text-[10px] font-mono-tabular text-[#9E958B]">
            {timelineZoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => setTimelineZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            disabled={timelineZoom >= 4}
            aria-label="Zoom in timeline"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-[#1B1815] text-[#D8D0C6] hover:border-white/25 disabled:opacity-35"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {timelineKeyframes.length > 0 && (
            <span className="text-[10px] font-mono-tabular text-[#E59A4C] bg-[#E59A4C]/10 border border-[#E59A4C]/25 rounded-md px-1.5 py-0.5">
              ◆ {timelineKeyframes.length} KF
            </span>
          )}
          {onToggleSnapToBeat && beats.length > 0 && (
            <button
              type="button"
              onClick={onToggleSnapToBeat}
              aria-pressed={snapToBeat}
              aria-label="Toggle snap to beat markers"
              className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-medium transition-colors whitespace-nowrap ${
                snapToBeat
                  ? 'border-amber-400/55 bg-amber-500/14 text-amber-200'
                  : 'border-white/10 bg-[#1B1815] text-[#7D756D]'
              }`}
            >
              <span>Beat Snap {snapToBeat ? 'On' : 'Off'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
            aria-pressed={snapEnabled}
            aria-label="Toggle magnetic timeline snapping"
            className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[10px] font-medium transition-colors whitespace-nowrap ${
              snapEnabled
                ? 'border-[#E59A4C]/60 bg-[#E59A4C]/16 text-[#F7C893]'
                : 'border-white/10 bg-[#1B1815] text-[#7D756D]'
            }`}
          >
            <Magnet className="h-3 w-3" aria-hidden="true" />
            <span>Snap {snapEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable + Zoomable Time Ruler & Multi-Layer Track Container */}
      <div className="relative overflow-x-auto pb-0.5">
        <div
          ref={trackAreaRef}
          style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scrubFromClientX(e.clientX, !isPlaying);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) {
              scrubFromClientX(e.clientX, false);
            }
          }}
          onPointerUp={(e) => {
            if (draggingRef.current && pendingSeekSecRef.current !== null) {
              onSeek(pendingSeekSecRef.current);
              pendingSeekSecRef.current = null;
            }
            draggingRef.current = false;
            setSnapGuideSec(null);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={() => {
            if (draggingRef.current && pendingSeekSecRef.current !== null) {
              onSeek(pendingSeekSecRef.current);
              pendingSeekSecRef.current = null;
            }
            draggingRef.current = false;
            setSnapGuideSec(null);
          }}
          className="relative space-y-1.5 touch-none cursor-ew-resize"
        >
          {/* Ruler Ticks */}
          <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#7D756D] pb-0.5">
            {rulerMarks.map((mark, idx) => (
              <span key={idx}>{mark}</span>
            ))}
          </div>

          {/* Keyframe Diamond Track Strip (clickable to seek directly to keyframe) */}
          {timelineKeyframes.length > 0 && (
            <div className="relative h-3.5 w-full rounded bg-[#0D0C0B]/70 border border-white/6">
              {timelineKeyframes.map((kf) => {
                const leftPct = Math.max(1, Math.min(99, (kf.sec / safeDur) * 100));
                return (
                  <button
                    key={kf.id}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onSeek(kf.sec)}
                    title={`${kf.label} (${kf.sec.toFixed(2)}s)`}
                    aria-label={`Jump to ${kf.label} at ${kf.sec.toFixed(1)}s`}
                    style={{ left: `${leftPct}%` }}
                    className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border ${kf.colorClass} shadow-sm hover:scale-125 transition-transform`}
                  />
                );
              })}
            </div>
          )}

          {/* Track 1: Visual Frame Track + Clip Trim Handles + Transitions + '+' Add Clip */}
          <div className="flex items-center gap-1.5">
            <div className="flex h-12 flex-1 items-center gap-0.5 overflow-hidden rounded-lg bg-[#0D0C0B] p-0.5 border border-white/8">
              {stage.videoClips.map((clip: VideoClip, idx: number) => {
                const clipStartSec = clipCumCursor;
                const d = Math.max(0.5, clip.durationSec) / Math.max(0.25, clip.speed ?? 1);
                clipCumCursor += d;
                const widthPct = Math.max(
                  14,
                  (d / Math.max(1, totalClipDur)) * 100
                );
                const selected =
                  layerFocus === 'video' && stage.activeVideoClipId === clip.id;
                const hasTrans = clip.transitionOut && clip.transitionOut !== 'none';

                return (
                  <React.Fragment key={clip.id}>
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`relative h-full overflow-hidden rounded-md border transition-all shrink-0 ${
                        selected
                          ? 'border-[#F4EFEA] ring-2 ring-[#E59A4C]/75 z-10'
                          : 'border-white/15 opacity-90 hover:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onSelectVideoClip(clip.id)}
                        aria-label={`Select video clip ${idx + 1}: ${clip.label}`}
                        className="relative h-full w-full text-left"
                      >
                        <div className="grid h-full w-full grid-cols-3">
                          {[0, 1, 2].map((frameIdx) => (
                            <img
                              key={frameIdx}
                              src={clip.imageSrc}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover pointer-events-none"
                            />
                          ))}
                        </div>
                        {(clip.isFreezeFrame || clip.reversed) && (
                          <div className="absolute top-0.5 left-1 flex items-center gap-0.5">
                            {clip.isFreezeFrame && (
                              <span className="rounded bg-sky-500/85 px-1 py-0.2 text-[8px] font-bold uppercase text-[#0D0C0B]">
                                FREEZE
                              </span>
                            )}
                            {clip.reversed && (
                              <span className="rounded bg-violet-500/85 px-1 py-0.2 text-[8px] font-bold uppercase text-white">
                                REV
                              </span>
                            )}
                          </div>
                        )}
                        <span className="absolute bottom-0.5 left-1.5 rounded bg-black/75 px-1 text-[9px] font-medium text-[#F4EFEA] truncate max-w-[82%]">
                          {clip.label} · {d.toFixed(1)}s
                        </span>
                      </button>

                      {/* Left / Right Direct Trim Handles when Clip Selected */}
                      {selected && onTrimVideoClipDuration && (
                        <>
                          <div
                            role="slider"
                            aria-label={`Trim ${clip.label} start edge`}
                            aria-valuemin={0.5}
                            aria-valuemax={60}
                            aria-valuenow={Number(d.toFixed(1))}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              trimDragRef.current = {
                                clipId: clip.id,
                                edge: 'left',
                                startX: e.clientX,
                                origDur: d,
                                clipStartSec,
                              };
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                              const td = trimDragRef.current;
                              if (!td || td.clipId !== clip.id) return;
                              e.stopPropagation();
                              const trackEl = trackAreaRef.current;
                              const pxPerSec = trackEl
                                ? trackEl.getBoundingClientRect().width / safeDur
                                : 16;
                              const deltaSec = (e.clientX - td.startX) / Math.max(4, pxPerSec);
                              const rawNext = Math.max(0.5, Math.min(60, td.origDur - deltaSec));
                              onTrimVideoClipDuration(clip.id, Number(rawNext.toFixed(2)));
                            }}
                            onPointerUp={(e) => {
                              e.stopPropagation();
                              trimDragRef.current = null;
                              setSnapGuideSec(null);
                              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              }
                            }}
                            className="absolute inset-y-0 left-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center bg-[#F4EFEA] text-[#0D0C0B] touch-none"
                          >
                            <span className="h-3.5 w-[2px] rounded-full bg-[#0D0C0B]" />
                          </div>

                          <div
                            role="slider"
                            aria-label={`Trim ${clip.label} end edge`}
                            aria-valuemin={0.5}
                            aria-valuemax={60}
                            aria-valuenow={Number(d.toFixed(1))}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              trimDragRef.current = {
                                clipId: clip.id,
                                edge: 'right',
                                startX: e.clientX,
                                origDur: d,
                                clipStartSec,
                              };
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                              const td = trimDragRef.current;
                              if (!td || td.clipId !== clip.id) return;
                              e.stopPropagation();
                              const trackEl = trackAreaRef.current;
                              const pxPerSec = trackEl
                                ? trackEl.getBoundingClientRect().width / safeDur
                                : 16;
                              const deltaSec = (e.clientX - td.startX) / Math.max(4, pxPerSec);
                              const rawEndSec = td.clipStartSec + td.origDur + deltaSec;
                              const snapped = applyMagneticSnap(rawEndSec);
                              setSnapGuideSec(snapped.snappedTo);
                              const nextDur = Math.max(
                                0.5,
                                Math.min(60, snapped.sec - td.clipStartSec)
                              );
                              onTrimVideoClipDuration(clip.id, Number(nextDur.toFixed(2)));
                            }}
                            onPointerUp={(e) => {
                              e.stopPropagation();
                              trimDragRef.current = null;
                              setSnapGuideSec(null);
                              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              }
                            }}
                            className="absolute inset-y-0 right-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center bg-[#F4EFEA] text-[#0D0C0B] touch-none"
                          >
                            <span className="h-3.5 w-[2px] rounded-full bg-[#0D0C0B]" />
                          </div>
                        </>
                      )}
                    </div>

                    {/* Between-clip Transition Handle Pill */}
                    {idx < stage.videoClips.length - 1 && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onSelectTransitionBetweenClips?.(clip.id)}
                        title={
                          hasTrans
                            ? `Transition: ${clip.transitionOut} (${(clip.transitionDurationSec ?? 0.45).toFixed(1)}s)`
                            : 'Add clip transition'
                        }
                        aria-label={`Edit transition after ${clip.label}`}
                        className={`z-20 flex h-6 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                          hasTrans
                            ? 'border-[#E59A4C] bg-[#E59A4C]/25 text-[#E59A4C]'
                            : 'border-white/20 bg-[#1B1815] text-[#9E958B] hover:border-white/40 hover:text-[#F4EFEA]'
                        }`}
                      >
                        <ArrowLeftRight className="h-2.5 w-2.5" aria-hidden="true" />
                      </button>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onAddVideoClip}
              aria-label="Add visual clip to timeline"
              title="Add clip"
              className="flex h-12 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#1D1A17] text-[#F4EFEA] transition-colors hover:border-[#E59A4C] hover:bg-[#27231F]"
            >
              <Plus className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
            </button>
          </div>

          {/* Track 2: Audio Waveform Track */}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onSelectAudioLayer}
            aria-label={`Select audio layer: ${trackName}`}
            className={`relative flex h-10 w-full items-center overflow-hidden rounded-lg border px-2 text-left transition-all ${
              layerFocus === 'audio'
                ? 'border-[#E59A4C] bg-[#162629] ring-1 ring-[#E59A4C]/60'
                : 'border-cyan-500/30 bg-[#111E22] hover:border-cyan-400/55'
            }`}
          >
            {/* Waveform bars */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1 inset-y-1.5 flex items-center gap-[1.5px] opacity-55"
            >
              {peaks.slice(0, 88).map((p, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-full bg-cyan-300/75"
                  style={{ height: `${Math.max(18, Math.round(p * 95))}%` }}
                />
              ))}
            </div>

            {/* Beat markers when Beats enabled */}
            {beatsEnabled &&
              beats.map((bt, idx) => {
                const leftPct = Math.max(0, Math.min(100, (bt / safeDur) * 100));
                return (
                  <span
                    key={`${bt}-${idx}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 top-0 w-[1.5px] bg-[#E59A4C]/85"
                    style={{ left: `${leftPct}%` }}
                  />
                );
              })}

            <div className="relative z-10 flex items-center gap-1.5 rounded bg-[#0D0C0B]/75 px-1.5 py-0.5 text-[10px] font-medium text-[#F4EFEA] backdrop-blur-xs">
              <Music className="h-3 w-3 text-cyan-300 shrink-0" aria-hidden="true" />
              <span className="max-w-[180px] truncate">{trackName}</span>
            </div>
          </button>

          {/* Track 3: Colored Effect, Text, Sticker, Caption & Overlay Bars */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {visibleOverlays.length === 0 ? (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onSelectOverlayBar}
                className="flex h-7 items-center gap-1 rounded-md border border-dashed border-white/12 bg-[#100E0D] px-2.5 text-[10px] text-[#7D756D] hover:text-[#F4EFEA]"
              >
                <ImagePlus className="h-3 w-3" aria-hidden="true" />
                <span>Tap Text, Effect, Sticker or Overlay to add colored track bars</span>
              </button>
            ) : (
              visibleOverlays.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      if (item.kind === 'text') onSelectTextBar(item.targetId);
                      else if (item.kind === 'effect') onSelectEffectBar(item.targetId);
                      else if (item.kind === 'sticker') onSelectStickerBar(item.targetId);
                      else if (item.kind === 'caption') onSelectCaptionBar();
                      else onSelectOverlayBar();
                    }}
                    className={`flex h-6 items-center gap-1 rounded-md border px-2 text-[10px] font-medium transition-opacity hover:opacity-95 ${item.barClass}`}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="max-w-[96px] truncate">{item.label}</span>
                    {item.kfCount > 0 && (
                      <span className="text-[9px] font-mono-tabular opacity-85">
                        ◆{item.kfCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Magnetic Snap Vertical Guide */}
          {snapGuideSec !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-0 border-l border-dashed border-[#E59A4C]"
              style={{ left: `${Math.max(0, Math.min(100, (snapGuideSec / safeDur) * 100))}%` }}
            />
          )}

          {/* Vertical Playhead Needle */}
          <div
            ref={playheadRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] -translate-x-1/2 bg-[#F4EFEA] shadow-[0_0_8px_rgba(255,255,255,0.65)]"
            style={{ left: '0%' }}
          >
            <div className="mx-auto -mt-0.5 h-2.5 w-2.5 rounded-full bg-[#F4EFEA]" />
          </div>
        </div>
      </div>
    </div>
  );
});

