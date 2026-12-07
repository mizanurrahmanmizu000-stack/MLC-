import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Captions,
  Copy,
  Diamond,
  Eraser,
  Expand,
  FileText,
  Film,
  Gauge,
  ImagePlus,
  Layers,
  Mic,
  Music,
  Palette,
  Plus,
  Ratio,
  Replace,
  RotateCcw,
  Scissors,
  Sliders,
  Snowflake,
  Sparkles,
  Square,
  Sticker,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { BUILTIN_SCENES } from '../../data/presets';
import {
  CLIP_TRANSITION_OPTIONS,
  EXPORT_BITRATE_STOPS,
  EXPORT_FPS_STOPS,
  EXPORT_RESOLUTION_STOPS,
  getCanvasDimensions,
  isProResolution,
  isProTransition,
  KEYFRAME_EASING_OPTIONS,
  type AccountTier,
  type AudioFxState,
  type BgFillType,
  type CanvasFitMode,
  type CaptionCue,
  type CaptionStylePreset,
  type ClipTransitionType,
  type ColorFilterAssetItem,
  type ExportFormat,
  type ExportResolution,
  type KeyframeEasing,
  type LayerKeyframe,
  type OverlayBlendMode,
  type OverlayMaskShape,
  type RemoveBgMode,
  type StickerAssetItem,
  type StickerGlyphId,
  type StickerLayer,
  type VideoExportConfig,
  type VisualAspectRatio,
  type VisualMotionMode,
  type VisualStageState,
} from '../../types/studio';
import { OfflineAssetsNotice } from '../OfflineIndicator';
import { StudioSlider } from '../StudioSlider';
import { formatTimecode } from '../WaveformScrubber';

/* -------------------------------------------------------------------------- */
/* 1. Edit / Video Clip Panel                                                 */
/* -------------------------------------------------------------------------- */
interface EditClipPanelProps {
  stage: VisualStageState;
  accountTier?: AccountTier;
  currentPlayheadSec?: number;
  beats?: number[];
  onSeek?: (sec: number) => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
  onSplitClip: () => void;
  onDuplicateClip: () => void;
  onDeleteClip: () => void;
  onAddClip: () => void;
  onReplaceClipImage: () => void;
  onFreezeFrame?: () => void;
  onExtractAudio?: () => void;
}

export const EditClipPanel: React.FC<EditClipPanelProps> = ({
  stage,
  accountTier = 'normal',
  currentPlayheadSec = 0,
  beats = [],
  onSeek,
  onChangeStage,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
  onAddClip,
  onReplaceClipImage,
  onFreezeFrame,
  onExtractAudio,
}) => {
  const activeClip =
    stage.videoClips.find((c) => c.id === stage.activeVideoClipId) ||
    stage.videoClips[0];

  const [selectedKfId, setSelectedKfId] = useState<string | null>(null);
  const [proTransitionNotice, setProTransitionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (accountTier === 'premium') setProTransitionNotice(null);
  }, [accountTier]);

  const totalVideoDurationSec = stage.videoClips.reduce(
    (sum, c) => sum + Math.max(0.5, c.durationSec) / Math.max(0.25, c.speed ?? 1),
    0
  );

  // Compute start timestamp & local playhead within active clip
  let activeClipStartSec = 0;
  for (const c of stage.videoClips) {
    if (c.id === activeClip?.id) break;
    activeClipStartSec += Math.max(0.5, c.durationSec) / Math.max(0.25, c.speed ?? 1);
  }
  const activeClipDur = Math.max(0.5, activeClip?.durationSec ?? 8);
  const activeClipSpeed = Math.max(0.25, activeClip?.speed ?? 1);
  const clipLocalSec = Math.max(
    0,
    Math.min(
      activeClipDur,
      Number(((currentPlayheadSec - activeClipStartSec) * activeClipSpeed).toFixed(2))
    )
  );

  const clipKeyframes = activeClip?.keyframes ?? [];
  const editingKf =
    clipKeyframes.find((k) => k.id === selectedKfId) ||
    clipKeyframes[clipKeyframes.length - 1] ||
    null;

  const updateActiveClip = (patch: Partial<NonNullable<typeof activeClip>>) => {
    if (!activeClip) return;
    onChangeStage((prev) => ({
      ...prev,
      videoClips: prev.videoClips.map((c) =>
        c.id === activeClip.id ? { ...c, ...patch } : c
      ),
    }));
  };

  const addOrUpdateKeyframeAtPlayhead = () => {
    if (!activeClip) return;
    const t = Number(clipLocalSec.toFixed(2));
    const existing = clipKeyframes.find((k) => Math.abs(k.timeSec - t) < 0.08);
    if (existing) {
      setSelectedKfId(existing.id);
      return;
    }
    const id = `ckf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
    const nextKf: LayerKeyframe = {
      id,
      timeSec: t,
      x: editingKf?.x ?? 0.5,
      y: editingKf?.y ?? 0.5,
      scale: editingKf?.scale ?? 1,
      rotation: editingKf?.rotation ?? 0,
      opacity: editingKf?.opacity ?? 1,
    };
    const nextList = [...clipKeyframes, nextKf].sort((a, b) => a.timeSec - b.timeSec);
    updateActiveClip({ keyframes: nextList });
    setSelectedKfId(id);
  };

  const updateSelectedKeyframe = (patch: Partial<LayerKeyframe>) => {
    if (!activeClip || !editingKf) return;
    updateActiveClip({
      keyframes: clipKeyframes.map((k) =>
        k.id === editingKf.id ? { ...k, ...patch } : k
      ),
    });
  };

  const alignCutToNearestBeat = () => {
    if (!activeClip || beats.length === 0) return;
    const currentEnd = activeClipStartSec + activeClipDur;
    let bestBeat = beats[0];
    let bestDiff = Math.abs(currentEnd - bestBeat);
    for (const bt of beats) {
      if (bt <= activeClipStartSec + 0.5) continue;
      const diff = Math.abs(currentEnd - bt);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestBeat = bt;
      }
    }
    if (bestBeat > activeClipStartSec + 0.5) {
      const nextDur = Math.max(0.5, Math.min(30, Number((bestBeat - activeClipStartSec).toFixed(2))));
      updateActiveClip({ durationSec: nextDur });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Clip, Transitions &amp; Keyframes</h2>
          <p className="mt-0.5 text-xs text-[#9E958B] font-mono-tabular">
            {activeClip
              ? `Selected: ${activeClip.label} (${activeClip.durationSec.toFixed(1)}s) · Total Video ${totalVideoDurationSec.toFixed(1)}s`
              : `Total Video ${totalVideoDurationSec.toFixed(1)}s`}
          </p>
        </div>

        {activeClip && beats.length > 0 && (
          <button
            type="button"
            onClick={alignCutToNearestBeat}
            className="flex h-8 items-center gap-1.5 rounded-md border border-[#E59A4C]/45 bg-[#E59A4C]/12 px-2.5 text-[11px] font-medium text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
          >
            <Activity className="h-3 w-3" aria-hidden="true" />
            <span>Snap Cut to Beat</span>
          </button>
        )}
      </div>

      {/* Quick Clip Actions */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <button
          type="button"
          onClick={onSplitClip}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#12100E] px-2.5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
        >
          <Scissors className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
          <span>Split</span>
        </button>

        <button
          type="button"
          onClick={onDuplicateClip}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#12100E] px-2.5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
        >
          <Copy className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
          <span>Duplicate</span>
        </button>

        <button
          type="button"
          onClick={onReplaceClipImage}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#12100E] px-2.5 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
        >
          <Replace className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
          <span>Replace</span>
        </button>

        <button
          type="button"
          onClick={onAddClip}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E59A4C]/40 bg-[#E59A4C]/12 px-2.5 text-xs font-medium text-[#F4EFEA] hover:bg-[#E59A4C]/22 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
          <span>Add Clip</span>
        </button>

        <button
          type="button"
          disabled={stage.videoClips.length <= 1}
          onClick={onDeleteClip}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 text-xs font-medium text-red-200 hover:bg-red-500/20 disabled:opacity-40 whitespace-nowrap"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>

      {/* Pro Clip Modifiers: Freeze Frame, Reverse, Extract Audio */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {onFreezeFrame && (
          <button
            type="button"
            onClick={onFreezeFrame}
            className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/10 px-2.5 text-xs font-medium text-sky-200 hover:bg-sky-500/18 whitespace-nowrap"
          >
            <Snowflake className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span>Freeze Frame</span>
          </button>
        )}

        {activeClip && (
          <button
            type="button"
            aria-pressed={Boolean(activeClip.reversed)}
            onClick={() => updateActiveClip({ reversed: !activeClip.reversed })}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeClip.reversed
                ? 'border-[#E59A4C] bg-[#E59A4C]/18 text-[#F4EFEA]'
                : 'border-white/10 bg-[#12100E] text-[#D8D0C6] hover:border-[#E59A4C]/55'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>{activeClip.reversed ? 'Reverse: On' : 'Reverse Clip'}</span>
          </button>
        )}

        {onExtractAudio && (
          <button
            type="button"
            onClick={onExtractAudio}
            className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#12100E] px-2.5 text-xs font-medium text-[#D8D0C6] hover:border-[#E59A4C]/55 whitespace-nowrap"
          >
            <Film className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Extract Video Audio</span>
          </button>
        )}
      </div>

      {activeClip && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StudioSlider
            id="clip-duration-slider"
            label="Selected Clip Duration"
            valueDisplay={`${activeClip.durationSec.toFixed(1)} s`}
            min={1}
            max={30}
            step={0.5}
            value={activeClip.durationSec}
            defaultValue={8}
            onChange={(v) => updateActiveClip({ durationSec: v })}
          />
          <StudioSlider
            id="clip-speed-slider"
            label="Clip Motion Speed"
            valueDisplay={`${(activeClip.speed ?? 1).toFixed(2)}x`}
            min={0.25}
            max={2.0}
            step={0.05}
            value={activeClip.speed ?? 1}
            defaultValue={1}
            onChange={(v) => updateActiveClip({ speed: v })}
          />
        </div>
      )}

      {/* Outgoing Clip Transition */}
      {activeClip && (
        <div className="space-y-2.5 border-t border-white/8 pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#F4EFEA]">Transition to Next Clip</h3>
            </div>
            <span className="text-[11px] font-mono-tabular text-[#9E958B]">
              {stage.videoClips.length < 2
                ? 'Add or split a clip to preview'
                : (activeClip.transitionOut ?? 'none') === 'none'
                  ? 'Hard Cut'
                  : `${activeClip.transitionOut} · ${(activeClip.transitionDurationSec ?? 0.45).toFixed(2)}s`}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {CLIP_TRANSITION_OPTIONS.map((tr) => {
              const selected = (activeClip.transitionOut ?? 'none') === tr.id;
              const isPro = isProTransition(tr.id as ClipTransitionType);
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    if (isPro && accountTier !== 'premium') {
                      setProTransitionNotice(
                        `"${tr.label}" PRO transition applied — available in preview; Premium required to export.`
                      );
                    } else {
                      setProTransitionNotice(null);
                    }
                    updateActiveClip({
                      transitionOut: tr.id as ClipTransitionType,
                      transitionDurationSec: activeClip.transitionDurationSec ?? 0.45,
                    });
                  }}
                  className={`flex h-8 items-center justify-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
                      : 'border-white/10 bg-[#12100E] text-[#9E958B] hover:text-[#F4EFEA]'
                  }`}
                >
                  <span>{tr.label}</span>
                  {isPro && (
                    <span className="text-[9px] font-bold uppercase text-[#E59A4C]">PRO</span>
                  )}
                </button>
              );
            })}
          </div>
          {proTransitionNotice && (
            <p className="rounded-md border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-2.5 py-1.5 text-[11px] text-[#F4EFEA]">
              {proTransitionNotice}
            </p>
          )}

          {(activeClip.transitionOut ?? 'none') !== 'none' && (
            <StudioSlider
              id="clip-transition-dur"
              label="Transition Duration"
              valueDisplay={`${(activeClip.transitionDurationSec ?? 0.45).toFixed(2)}s`}
              min={0.2}
              max={1.5}
              step={0.05}
              value={activeClip.transitionDurationSec ?? 0.45}
              defaultValue={0.45}
              onChange={(v) => updateActiveClip({ transitionDurationSec: v })}
            />
          )}
        </div>
      )}

      {/* Clip Keyframes (Position, Scale, Rotation, Opacity over time) */}
      {activeClip && (
        <div className="space-y-3 border-t border-white/8 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Diamond className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-[#F4EFEA]">Clip Keyframes</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addOrUpdateKeyframeAtPlayhead}
                className="flex h-7 items-center gap-1 rounded-md border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-2.5 text-[11px] font-medium text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Keyframe @ {clipLocalSec.toFixed(1)}s</span>
              </button>
              {clipKeyframes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    updateActiveClip({ keyframes: [] });
                    setSelectedKfId(null);
                  }}
                  className="h-7 rounded-md border border-white/10 bg-[#12100E] px-2 text-[10px] text-[#9E958B] hover:text-red-300"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {clipKeyframes.length > 0 && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {clipKeyframes.map((kf) => {
                  const active = editingKf?.id === kf.id;
                  return (
                    <div
                      key={kf.id}
                      className={`inline-flex items-center rounded-md border text-[11px] font-mono-tabular ${
                        active
                          ? 'border-[#E59A4C] bg-[#E59A4C]/18 text-[#F4EFEA]'
                          : 'border-white/10 bg-[#12100E] text-[#9E958B]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedKfId(kf.id);
                          onSeek?.(activeClipStartSec + kf.timeSec);
                        }}
                        className="px-2 py-1 hover:text-[#F4EFEA]"
                      >
                        ◆ {kf.timeSec.toFixed(1)}s
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete keyframe at ${kf.timeSec.toFixed(1)}s`}
                        onClick={() => {
                          const rem = clipKeyframes.filter((item) => item.id !== kf.id);
                          updateActiveClip({ keyframes: rem });
                          if (selectedKfId === kf.id) setSelectedKfId(rem[0]?.id ?? null);
                        }}
                        className="pr-1.5 text-[#7D756D] hover:text-red-300"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>

              {editingKf && (
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-white/8 bg-[#12100E] p-3 sm:grid-cols-2">
                  <StudioSlider
                    id="ckf-x"
                    label="Keyframe X"
                    valueDisplay={`${Math.round((editingKf.x ?? 0.5) * 100)}%`}
                    min={0.15}
                    max={0.85}
                    step={0.01}
                    value={editingKf.x ?? 0.5}
                    defaultValue={0.5}
                    onChange={(v) => updateSelectedKeyframe({ x: v })}
                  />
                  <StudioSlider
                    id="ckf-y"
                    label="Keyframe Y"
                    valueDisplay={`${Math.round((editingKf.y ?? 0.5) * 100)}%`}
                    min={0.15}
                    max={0.85}
                    step={0.01}
                    value={editingKf.y ?? 0.5}
                    defaultValue={0.5}
                    onChange={(v) => updateSelectedKeyframe({ y: v })}
                  />
                  <StudioSlider
                    id="ckf-scale"
                    label="Keyframe Scale"
                    valueDisplay={`${(editingKf.scale ?? 1).toFixed(2)}x`}
                    min={0.5}
                    max={1.8}
                    step={0.02}
                    value={editingKf.scale ?? 1}
                    defaultValue={1}
                    onChange={(v) => updateSelectedKeyframe({ scale: v })}
                  />
                  <StudioSlider
                    id="ckf-rot"
                    label="Keyframe Rotation"
                    valueDisplay={`${Math.round(editingKf.rotation ?? 0)}°`}
                    min={-45}
                    max={45}
                    step={1}
                    value={editingKf.rotation ?? 0}
                    defaultValue={0}
                    onChange={(v) => updateSelectedKeyframe({ rotation: v })}
                  />
                  <StudioSlider
                    id="ckf-op"
                    label="Keyframe Opacity"
                    valueDisplay={`${Math.round((editingKf.opacity ?? 1) * 100)}%`}
                    min={0.1}
                    max={1}
                    step={0.02}
                    value={editingKf.opacity ?? 1}
                    defaultValue={1}
                    onChange={(v) => updateSelectedKeyframe({ opacity: v })}
                  />

                  <div className="space-y-1 sm:col-span-2">
                    <span className="block text-[11px] font-medium text-[#9E958B]">
                      Keyframe Easing Curve
                    </span>
                    <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#0D0C0B] p-1">
                      {KEYFRAME_EASING_OPTIONS.map((opt) => {
                        const activeEase = (editingKf.easing ?? 'ease-in-out') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateSelectedKeyframe({ easing: opt.id })}
                            className={`h-7 rounded-md px-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                              activeEase
                                ? 'bg-[#26221E] text-[#E59A4C]'
                                : 'text-[#9E958B] hover:text-[#F4EFEA]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Camera Animation Mode */}
      <div className="space-y-3 border-t border-white/8 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#F4EFEA]">Camera Animation</h3>
          <div className="flex items-center gap-1 rounded-lg bg-[#0D0C0B] p-1">
            {(['drift', 'zoom', 'pulse', 'static'] as VisualMotionMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeStage((prev) => ({ ...prev, motionMode: mode }))}
                className={`h-7 rounded-md px-2.5 text-[11px] font-medium capitalize transition-colors whitespace-nowrap ${
                  stage.motionMode === mode
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StudioSlider
            id="edit-motion-speed"
            label="Motion Speed"
            valueDisplay={
              stage.motionMode === 'static' ? 'Static' : `${stage.motionSpeed.toFixed(2)}x`
            }
            min={0.25}
            max={2.5}
            step={0.05}
            value={stage.motionSpeed}
            defaultValue={1.0}
            onChange={(v) => onChangeStage((prev) => ({ ...prev, motionSpeed: v }))}
          />
          <StudioSlider
            id="edit-motion-depth"
            label="Motion Depth"
            valueDisplay={
              stage.motionMode === 'static'
                ? 'Static'
                : `${Math.round(stage.motionIntensity * 100)}%`
            }
            min={0.1}
            max={1}
            step={0.01}
            value={stage.motionIntensity}
            defaultValue={0.72}
            onChange={(v) => onChangeStage((prev) => ({ ...prev, motionIntensity: v }))}
          />
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Filter Panel                                                            */
/* -------------------------------------------------------------------------- */
export const FilterPanel: React.FC<{
  stage: VisualStageState;
  onlineFilters: ColorFilterAssetItem[];
  assetsOnlineAvailable: boolean;
  assetsLoading: boolean;
  onRetryAssets: () => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({
  stage,
  onlineFilters,
  assetsOnlineAvailable,
  assetsLoading,
  onRetryAssets,
  onChangeStage,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Color Filters</h2>
        </div>
        <span className="text-[11px] text-[#9E958B]">
          {assetsOnlineAvailable ? 'Online filter pack' : 'Online-only assets'}
        </span>
      </div>

      {!assetsOnlineAvailable ? (
        assetsLoading ? (
          <div className="rounded-lg border border-white/8 bg-[#12100E] px-4 py-5 text-center text-xs text-[#9E958B]">
            Loading online color filters…
          </div>
        ) : (
          <OfflineAssetsNotice
            title="Online Color Filters"
            isLoading={assetsLoading}
            onRetry={onRetryAssets}
            secondaryAction={
              stage.colorTone !== 'neutral'
                ? {
                    label: 'Reset to Natural',
                    onClick: () =>
                      onChangeStage((prev) => ({ ...prev, colorTone: 'neutral' })),
                  }
                : undefined
            }
          />
        )
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {onlineFilters.map((f) => {
            const active = stage.colorTone === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeStage((prev) => ({ ...prev, colorTone: f.id }))}
                className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-[#E59A4C] bg-[#E59A4C]/12 text-[#F4EFEA]'
                    : 'border-white/8 bg-[#12100E] text-[#9E958B] hover:border-white/20 hover:text-[#F4EFEA]'
                }`}
              >
                <span className="text-xs font-semibold">{f.label}</span>
                <span className="mt-0.5 text-[10px] opacity-80">{f.desc}</span>
              </button>
            );
          })}
        </div>
      )}

      <StudioSlider
        id="filter-intensity-slider"
        label="Filter Intensity"
        valueDisplay={
          stage.colorTone === 'neutral'
            ? 'Natural'
            : `${Math.round(stage.warmthGrade * 100)}%`
        }
        min={0}
        max={1}
        step={0.01}
        value={stage.warmthGrade}
        defaultValue={0.45}
        onChange={(v) => onChangeStage((prev) => ({ ...prev, warmthGrade: v }))}
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Adjust & Retouch Panel                                                  */
/* -------------------------------------------------------------------------- */
export const AdjustPanel: React.FC<{
  stage: VisualStageState;
  focusRetouch?: boolean;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({ stage, focusRetouch = false, onChangeStage }) => {
  const exposure = stage.exposure ?? 0;
  const sharpen = stage.sharpen ?? 0;
  const temperature = stage.temperature ?? 0;
  const hueDeg = stage.hueDeg ?? 0;

  const hasChanges =
    Math.abs(stage.brightness - 1) > 0.01 ||
    Math.abs(stage.contrast - 1) > 0.01 ||
    Math.abs(stage.saturation - 1) > 0.01 ||
    Math.abs(exposure) > 0.02 ||
    sharpen > 0.02 ||
    Math.abs(temperature) > 0.02 ||
    Math.abs(hueDeg) >= 1 ||
    stage.retouchIntensity > 0.02 ||
    Math.abs(stage.vignetteIntensity - 0.52) > 0.02;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {focusRetouch ? (
            <Wand2 className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          ) : (
            <Sliders className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          )}
          <h2 className="text-sm font-semibold text-[#F4EFEA]">
            {focusRetouch ? 'Retouch & Soft Glow' : 'Color & Tone Adjust'}
          </h2>
        </div>

        {hasChanges && (
          <button
            type="button"
            onClick={() =>
              onChangeStage((prev) => ({
                ...prev,
                brightness: 1,
                contrast: 1,
                saturation: 1,
                exposure: 0,
                sharpen: 0,
                temperature: 0,
                hueDeg: 0,
                vignetteIntensity: 0.52,
                retouchIntensity: 0,
              }))
            }
            className="flex items-center gap-1 text-[11px] text-[#E59A4C] hover:underline whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {focusRetouch && (
        <div className="rounded-lg border border-[#E59A4C]/30 bg-[#12100E] p-3">
          <StudioSlider
            id="retouch-soft-glow"
            label="Retouch Softness & Skin Glow"
            valueDisplay={`${Math.round(stage.retouchIntensity * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={stage.retouchIntensity}
            defaultValue={0}
            onChange={(v) => onChangeStage((prev) => ({ ...prev, retouchIntensity: v }))}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StudioSlider
          id="adj-brightness"
          label="Brightness"
          valueDisplay={`${Math.round(stage.brightness * 100)}%`}
          min={0.6}
          max={1.4}
          step={0.02}
          value={stage.brightness}
          defaultValue={1}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, brightness: v }))}
        />
        <StudioSlider
          id="adj-contrast"
          label="Contrast"
          valueDisplay={`${Math.round(stage.contrast * 100)}%`}
          min={0.7}
          max={1.4}
          step={0.02}
          value={stage.contrast}
          defaultValue={1}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, contrast: v }))}
        />
        <StudioSlider
          id="adj-saturation"
          label="Saturation"
          valueDisplay={`${Math.round(stage.saturation * 100)}%`}
          min={0.2}
          max={1.6}
          step={0.02}
          value={stage.saturation}
          defaultValue={1}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, saturation: v }))}
        />
        <StudioSlider
          id="adj-exposure"
          label="Exposure"
          valueDisplay={`${exposure > 0 ? '+' : ''}${Math.round(exposure * 100)}%`}
          min={-0.8}
          max={0.8}
          step={0.02}
          value={exposure}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, exposure: v }))}
        />
        <StudioSlider
          id="adj-sharpen"
          label="Sharpen"
          valueDisplay={`${Math.round(sharpen * 100)}%`}
          min={0}
          max={1}
          step={0.02}
          value={sharpen}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, sharpen: v }))}
        />
        <StudioSlider
          id="adj-temperature"
          label="Temperature"
          valueDisplay={
            Math.abs(temperature) < 0.02
              ? 'Neutral'
              : temperature > 0
                ? `Warm +${Math.round(temperature * 100)}`
                : `Cool ${Math.round(temperature * 100)}`
          }
          min={-1}
          max={1}
          step={0.02}
          value={temperature}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, temperature: v }))}
        />
        <StudioSlider
          id="adj-hue"
          label="HSL Hue Shift"
          valueDisplay={
            Math.abs(hueDeg) < 1
              ? '0°'
              : `${hueDeg > 0 ? '+' : ''}${Math.round(hueDeg)}°`
          }
          min={-180}
          max={180}
          step={2}
          value={hueDeg}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, hueDeg: v }))}
        />
        <StudioSlider
          id="adj-vignette"
          label="Vignette"
          valueDisplay={`${Math.round(stage.vignetteIntensity * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={stage.vignetteIntensity}
          defaultValue={0.52}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, vignetteIntensity: v }))}
        />
      </div>

      {!focusRetouch && (
        <StudioSlider
          id="adj-retouch"
          label="Retouch Glow"
          valueDisplay={`${Math.round(stage.retouchIntensity * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={stage.retouchIntensity}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, retouchIntensity: v }))}
        />
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Aspect Ratio & Crop Panel                                               */
/* -------------------------------------------------------------------------- */
export const AspectRatioPanel: React.FC<{
  stage: VisualStageState;
  exportResolution: ExportResolution;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({ stage, exportResolution, onChangeStage }) => {
  const dims = getCanvasDimensions(stage.aspectRatio, exportResolution);
  const aspects: { id: VisualAspectRatio; label: string; hint: string }[] = [
    { id: '16:9', label: '16:9', hint: 'YouTube' },
    { id: '9:16', label: '9:16', hint: 'Reels / Shorts' },
    { id: '1:1', label: '1:1', hint: 'Square' },
    { id: '4:5', label: '4:5', hint: 'Portrait' },
  ];
  const fits: { id: CanvasFitMode; label: string }[] = [
    { id: 'cover', label: 'Fill / Crop' },
    { id: 'contain-blur', label: 'Blur Fill' },
    { id: 'contain-dark', label: 'Dark Fit' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Ratio className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">
            Aspect Ratio &amp; Crop
          </h2>
        </div>
        <span className="text-xs font-mono-tabular text-[#9E958B]">
          {dims.width}×{dims.height}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {aspects.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChangeStage((prev) => ({ ...prev, aspectRatio: opt.id }))}
            className={`flex flex-col items-center justify-center rounded-lg border px-2.5 py-2 transition-colors ${
              stage.aspectRatio === opt.id
                ? 'border-[#E59A4C] bg-[#E59A4C]/12 text-[#F4EFEA]'
                : 'border-white/10 bg-[#12100E] text-[#9E958B] hover:text-[#F4EFEA]'
            }`}
          >
            <span className="text-xs font-mono-tabular font-semibold">{opt.label}</span>
            <span className="mt-0.5 text-[10px] opacity-80">{opt.hint}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#100E0D] p-1">
        {fits.map((fit) => (
          <button
            key={fit.id}
            type="button"
            onClick={() => onChangeStage((prev) => ({ ...prev, canvasFit: fit.id }))}
            className={`h-8 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
              stage.canvasFit === fit.id
                ? 'bg-[#26221E] text-[#E59A4C]'
                : 'text-[#9E958B] hover:text-[#F4EFEA]'
            }`}
          >
            {fit.label}
          </button>
        ))}
      </div>

      <StudioSlider
        id="crop-zoom"
        label="Zoom"
        valueDisplay={`${stage.canvasZoom.toFixed(2)}x`}
        min={1}
        max={2}
        step={0.02}
        value={stage.canvasZoom}
        defaultValue={1}
        onChange={(v) => onChangeStage((prev) => ({ ...prev, canvasZoom: v }))}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StudioSlider
          id="crop-pan-x"
          label="Crop X"
          valueDisplay={`${Math.round(stage.canvasOffsetX * 100)}%`}
          min={-0.5}
          max={0.5}
          step={0.01}
          value={stage.canvasOffsetX}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, canvasOffsetX: v }))}
        />
        <StudioSlider
          id="crop-pan-y"
          label="Crop Y"
          valueDisplay={`${Math.round(stage.canvasOffsetY * 100)}%`}
          min={-0.5}
          max={0.5}
          step={0.01}
          value={stage.canvasOffsetY}
          defaultValue={0}
          onChange={(v) => onChangeStage((prev) => ({ ...prev, canvasOffsetY: v }))}
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Background & Remove Background Panel                                    */
/* -------------------------------------------------------------------------- */
export const BackgroundPanel: React.FC<{
  stage: VisualStageState;
  customScene: { label: string; src: string } | null;
  focusRemoveBg?: boolean;
  onSelectScene: (src: string, label: string) => void;
  onTriggerImageUpload: () => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({
  stage,
  customScene,
  focusRemoveBg = false,
  onSelectScene,
  onTriggerImageUpload,
  onChangeStage,
}) => {
  const bgFills: { id: BgFillType; label: string }[] = [
    { id: 'dark', label: 'Midnight Dark' },
    { id: 'amber-glow', label: 'Amber Studio' },
    { id: 'blur-scene', label: 'Blur Scene' },
    { id: 'custom-color', label: 'Custom Color' },
  ];

  const bgColors = ['#0E0C0A', '#1B2234', '#2A1810', '#16261E', '#2B1D2C'];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {focusRemoveBg ? (
            <Eraser className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          ) : (
            <Expand className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          )}
          <h2 className="text-sm font-semibold text-[#F4EFEA]">
            {focusRemoveBg ? 'Remove & Replace Background' : 'Scene & Background'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onTriggerImageUpload}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-2.5 text-xs font-medium text-[#F4EFEA] hover:bg-[#E59A4C]/22 whitespace-nowrap"
        >
          <ImagePlus className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
          <span>Upload Scene</span>
        </button>
      </div>

      {/* Subject Cutout / Remove Background */}
      <div className="rounded-lg border border-white/8 bg-[#12100E] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-semibold text-[#F4EFEA]">
              Remove Background Cutout
            </span>
            <span className="block text-[11px] text-[#9E958B]">
              Isolate center subject over studio backdrop
            </span>
          </div>
          <button
            type="button"
            aria-pressed={stage.removeBgEnabled}
            onClick={() =>
              onChangeStage((prev) => ({
                ...prev,
                removeBgEnabled: !prev.removeBgEnabled,
              }))
            }
            className={`h-8 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              stage.removeBgEnabled
                ? 'border-[#E59A4C] bg-[#E59A4C]/18 text-[#F4EFEA]'
                : 'border-white/10 bg-[#181512] text-[#9E958B]'
            }`}
          >
            {stage.removeBgEnabled ? 'Active' : 'Off'}
          </button>
        </div>

        {stage.removeBgEnabled && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0D0C0B] p-1">
            {(
              [
                { id: 'edge-fade', label: 'Soft Subject Vignette' },
                { id: 'luma-key', label: 'Luma / Dark Key' },
              ] as { id: RemoveBgMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onChangeStage((prev) => ({ ...prev, removeBgMode: m.id }))
                }
                className={`h-7 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  stage.removeBgMode === m.id
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Studio Backdrop Fill */}
      <div className="space-y-2">
        <span className="block text-[11px] font-medium text-[#9E958B]">
          Studio Canvas Backdrop
        </span>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {bgFills.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onChangeStage((prev) => ({ ...prev, bgFillType: b.id }))}
              className={`h-8 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                stage.bgFillType === b.id
                  ? 'border-[#E59A4C] bg-[#E59A4C]/12 text-[#F4EFEA]'
                  : 'border-white/10 bg-[#12100E] text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {stage.bgFillType === 'custom-color' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {bgColors.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select backdrop color ${hex}`}
                onClick={() =>
                  onChangeStage((prev) => ({ ...prev, bgFillColor: hex }))
                }
                className={`h-6 w-6 rounded-full border ${
                  stage.bgFillColor.toUpperCase() === hex
                    ? 'border-[#E59A4C] ring-2 ring-[#E59A4C]/40'
                    : 'border-white/25'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <label className="cursor-pointer rounded border border-white/12 bg-[#12100E] px-2 py-1 text-[11px] font-mono-tabular text-[#F4EFEA]">
              <span>Pick: {stage.bgFillColor.toUpperCase()}</span>
              <input
                type="color"
                aria-label="Custom backdrop color"
                value={stage.bgFillColor}
                onChange={(e) =>
                  onChangeStage((prev) => ({ ...prev, bgFillColor: e.target.value }))
                }
                className="sr-only"
              />
            </label>
          </div>
        )}
      </div>

      {/* Scene Picker */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 border-t border-white/8 pt-3.5">
        {BUILTIN_SCENES.map((scene) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => onSelectScene(scene.src, scene.label)}
            className={`overflow-hidden rounded-lg border text-left transition-all ${
              stage.imageSrc === scene.src
                ? 'border-[#E59A4C] ring-1 ring-[#E59A4C]/50'
                : 'border-white/10 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="aspect-video w-full bg-[#100E0D]">
              <img
                src={scene.src}
                alt={scene.label}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="block truncate bg-[#12100E] px-2 py-1 text-[11px] text-[#F4EFEA]">
              {scene.label}
            </span>
          </button>
        ))}

        {customScene && (
          <button
            type="button"
            onClick={() => onSelectScene(customScene.src, customScene.label)}
            className={`overflow-hidden rounded-lg border text-left transition-all ${
              stage.imageSrc === customScene.src
                ? 'border-[#E59A4C] ring-1 ring-[#E59A4C]/50'
                : 'border-white/10 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="aspect-video w-full bg-[#100E0D]">
              <img
                src={customScene.src}
                alt={customScene.label}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="block truncate bg-[#12100E] px-2 py-1 text-[11px] text-[#E59A4C]">
              {customScene.label}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Sticker Panel                                                           */
/* -------------------------------------------------------------------------- */
export const StickerPanel: React.FC<{
  stage: VisualStageState;
  onlineStickers: StickerAssetItem[];
  assetsOnlineAvailable: boolean;
  assetsLoading: boolean;
  onRetryAssets: () => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({
  stage,
  onlineStickers,
  assetsOnlineAvailable,
  assetsLoading,
  onRetryAssets,
  onChangeStage,
}) => {
  const activeSticker =
    stage.stickerLayers.find((s) => s.id === stage.activeStickerLayerId) ||
    stage.stickerLayers[0] ||
    null;

  const addSticker = (glyph: StickerGlyphId, label: string) => {
    const id = `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`;
    const offset = (stage.stickerLayers.length % 4) * 0.08;
    const next: StickerLayer = {
      id,
      glyph,
      label,
      visible: true,
      size: 62,
      opacity: 0.94,
      rotationDeg: 0,
      color: '#E59A4C',
      x: 0.25 + offset,
      y: 0.28 + offset * 0.5,
    };
    onChangeStage((prev) => ({
      ...prev,
      stickerLayers: [...prev.stickerLayers, next],
      activeStickerLayerId: id,
    }));
  };

  const updateActiveSticker = (patch: Partial<StickerLayer>) => {
    if (!activeSticker) return;
    onChangeStage((prev) => ({
      ...prev,
      stickerLayers: prev.stickerLayers.map((s) =>
        s.id === activeSticker.id ? { ...s, ...patch } : s
      ),
    }));
  };

  const removeActiveSticker = () => {
    if (!activeSticker) return;
    onChangeStage((prev) => {
      const rem = prev.stickerLayers.filter((s) => s.id !== activeSticker.id);
      return {
        ...prev,
        stickerLayers: rem,
        activeStickerLayerId: rem[0]?.id ?? null,
      };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sticker className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Stickers</h2>
        </div>
        <span className="text-[11px] text-[#9E958B]">
          {assetsOnlineAvailable ? 'Drag stickers directly on canvas' : 'Online-only pack'}
        </span>
      </div>

      {!assetsOnlineAvailable ? (
        assetsLoading ? (
          <div className="rounded-lg border border-white/8 bg-[#12100E] px-4 py-5 text-center text-xs text-[#9E958B]">
            Loading online sticker pack…
          </div>
        ) : (
          <OfflineAssetsNotice
            title="Online Sticker Pack"
            isLoading={assetsLoading}
            onRetry={onRetryAssets}
          />
        )
      ) : (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {onlineStickers.map((item) => (
            <button
              key={item.glyph}
              type="button"
              onClick={() => addSticker(item.glyph, item.label)}
              className="flex h-9 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#12100E] px-2 text-[11px] font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 hover:bg-[#1B1815] whitespace-nowrap"
            >
              <Plus className="h-3 w-3 text-[#E59A4C] shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}

      {stage.stickerLayers.length > 0 && (
        <div className="space-y-3 border-t border-white/8 pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {stage.stickerLayers.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  onChangeStage((prev) => ({ ...prev, activeStickerLayerId: s.id }))
                }
                className={`h-8 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap ${
                  activeSticker?.id === s.id
                    ? 'border-[#E59A4C] bg-[#E59A4C]/14 text-[#F4EFEA]'
                    : 'border-white/10 bg-[#12100E] text-[#9E958B]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {activeSticker && (
            <div className="rounded-lg border border-white/8 bg-[#12100E] p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F4EFEA]">
                  {activeSticker.label} Settings
                </span>
                <div className="flex items-center gap-1.5">
                  {['#E59A4C', '#F4EFEA', '#93C5FD', '#FDA4AF'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set sticker color ${hex}`}
                      onClick={() => updateActiveSticker({ color: hex })}
                      className={`h-5 w-5 rounded-full border ${
                        activeSticker.color === hex
                          ? 'border-[#F4EFEA] ring-1 ring-[#E59A4C]'
                          : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <button
                    type="button"
                    aria-label={`Delete ${activeSticker.label} sticker`}
                    onClick={removeActiveSticker}
                    className="ml-1 flex h-7 w-7 items-center justify-center rounded border border-red-500/35 bg-red-500/12 text-red-200 hover:bg-red-500/22"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StudioSlider
                  id="stk-size"
                  label="Size"
                  valueDisplay={`${activeSticker.size}px`}
                  min={28}
                  max={110}
                  step={1}
                  value={activeSticker.size}
                  defaultValue={62}
                  onChange={(v) => updateActiveSticker({ size: v })}
                />
                <StudioSlider
                  id="stk-rot"
                  label="Rotation"
                  valueDisplay={`${activeSticker.rotationDeg}°`}
                  min={-45}
                  max={45}
                  step={1}
                  value={activeSticker.rotationDeg}
                  defaultValue={0}
                  onChange={(v) => updateActiveSticker({ rotationDeg: v })}
                />
                <StudioSlider
                  id="stk-op"
                  label="Opacity"
                  valueDisplay={`${Math.round(activeSticker.opacity * 100)}%`}
                  min={0.2}
                  max={1}
                  step={0.01}
                  value={activeSticker.opacity}
                  defaultValue={0.94}
                  onChange={(v) => updateActiveSticker({ opacity: v })}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Caption Panel (Timed Subtitles synced to Playback)                      */
/* -------------------------------------------------------------------------- */
export const CaptionPanel: React.FC<{
  stage: VisualStageState;
  duration: number;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({ stage, duration, onChangeStage }) => {
  const addCue = () => {
    const lastEnd =
      stage.captions.length > 0
        ? stage.captions[stage.captions.length - 1].endSec
        : 0;
    const startSec = Math.min(Math.max(0, duration - 2), lastEnd);
    const endSec = Math.min(Math.max(1, duration), startSec + 4);
    const cue: CaptionCue = {
      id: `cue-${Date.now().toString(36)}`,
      startSec: Number(startSec.toFixed(1)),
      endSec: Number(endSec.toFixed(1)),
      text: 'Late night tape vibes…',
    };
    onChangeStage((prev) => ({
      ...prev,
      captionsEnabled: true,
      captions: [...prev.captions, cue],
    }));
  };

  const generateSampleCaptions = () => {
    const step = Math.max(2, duration / 4);
    const lines = [
      'Late night tape spinning slow…',
      'Rain tapping softly on the glass',
      'Warm analog chords in the dark',
      'MLC Studio Session',
    ];
    const cues: CaptionCue[] = lines.map((text, idx) => ({
      id: `cue-auto-${idx}`,
      startSec: Number((idx * step).toFixed(1)),
      endSec: Number(Math.min(duration, (idx + 1) * step).toFixed(1)),
      text,
    }));
    onChangeStage((prev) => ({
      ...prev,
      captionsEnabled: true,
      captions: cues,
      transcriptText: lines.join('\n'),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Captions className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Timed Captions</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={stage.captionsEnabled}
            onClick={() =>
              onChangeStage((prev) => ({
                ...prev,
                captionsEnabled: !prev.captionsEnabled,
              }))
            }
            className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              stage.captionsEnabled
                ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
                : 'border-white/10 bg-[#12100E] text-[#9E958B]'
            }`}
          >
            {stage.captionsEnabled ? 'Captions On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={addCue}
            className="flex h-8 items-center gap-1 rounded-md border border-[#E59A4C]/45 bg-[#E59A4C]/12 px-2.5 text-xs font-medium text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Cue</span>
          </button>
        </div>
      </div>

      {/* Caption Style */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#100E0D] p-1">
        {(
          [
            { id: 'lofi-bar', label: 'Lo-Fi Bar' },
            { id: 'amber-pill', label: 'Amber Pill' },
            { id: 'classic-sub', label: 'Classic Sub' },
          ] as { id: CaptionStylePreset; label: string }[]
        ).map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => onChangeStage((prev) => ({ ...prev, captionStyle: st.id }))}
            className={`h-7 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
              stage.captionStyle === st.id
                ? 'bg-[#26221E] text-[#E59A4C]'
                : 'text-[#9E958B] hover:text-[#F4EFEA]'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {stage.captions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/12 bg-[#12100E] p-4 text-center space-y-2.5">
          <p className="text-xs text-[#9E958B]">
            No timed captions yet. Add individual cues or generate starter subtitles.
          </p>
          <button
            type="button"
            onClick={generateSampleCaptions}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#E59A4C] px-3 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Auto-Generate Captions</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {stage.captions.map((cue) => (
            <div
              key={cue.id}
              className="rounded-lg border border-white/8 bg-[#12100E] p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#E59A4C]">
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={duration}
                    aria-label="Caption start second"
                    value={cue.startSec}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      onChangeStage((prev) => ({
                        ...prev,
                        captions: prev.captions.map((c) =>
                          c.id === cue.id ? { ...c, startSec: val } : c
                        ),
                      }));
                    }}
                    className="w-14 rounded border border-white/10 bg-[#0D0C0B] px-1.5 py-0.5 text-[#F4EFEA]"
                  />
                  <span>to</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={duration}
                    aria-label="Caption end second"
                    value={cue.endSec}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0.5;
                      onChangeStage((prev) => ({
                        ...prev,
                        captions: prev.captions.map((c) =>
                          c.id === cue.id ? { ...c, endSec: val } : c
                        ),
                      }));
                    }}
                    className="w-14 rounded border border-white/10 bg-[#0D0C0B] px-1.5 py-0.5 text-[#F4EFEA]"
                  />
                  <span>sec</span>
                </div>

                <button
                  type="button"
                  aria-label="Delete caption cue"
                  onClick={() =>
                    onChangeStage((prev) => ({
                      ...prev,
                      captions: prev.captions.filter((c) => c.id !== cue.id),
                    }))
                  }
                  className="flex h-6 w-6 items-center justify-center rounded text-[#9E958B] hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <input
                type="text"
                value={cue.text}
                placeholder="Caption text (English or বাংলা)…"
                onChange={(e) =>
                  onChangeStage((prev) => ({
                    ...prev,
                    captions: prev.captions.map((c) =>
                      c.id === cue.id ? { ...c, text: e.target.value } : c
                    ),
                  }))
                }
                className="w-full rounded border border-white/10 bg-[#0D0C0B] px-2.5 py-1.5 text-xs text-[#F4EFEA] focus:border-[#E59A4C] focus:outline-none"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Transcript Panel (Speech-to-Text + Script-to-Caption Sync)              */
/* -------------------------------------------------------------------------- */
export const TranscriptPanel: React.FC<{
  stage: VisualStageState;
  duration: number;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}> = ({ stage, duration, onChangeStage }) => {
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recogRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    return () => {
      recogRef.current?.stop();
    };
  }, []);

  const toggleDictation = () => {
    setSpeechError(null);
    if (isListening) {
      recogRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognitionCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
            onerror: (() => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        }
      ).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setSpeechError(
        'Live voice dictation is unavailable in this browser. Type or paste lyrics below to sync captions.'
      );
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        parts.push(event.results[i][0].transcript);
      }
      const nextText = parts.join('\n').trim();
      if (nextText) {
        onChangeStage((prev) => ({ ...prev, transcriptText: nextText }));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setSpeechError('Microphone speech capture was blocked or interrupted.');
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recogRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const syncToCaptions = () => {
    const lines = stage.transcriptText
      .split(/\r?\n|(?<=[.!?।])\s+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const step = Math.max(1, duration / lines.length);
    const cues: CaptionCue[] = lines.map((line, i) => ({
      id: `tr-cue-${i}-${Date.now().toString(36)}`,
      startSec: Number((i * step).toFixed(1)),
      endSec: Number(Math.min(duration, (i + 1) * step).toFixed(1)),
      text: line,
    }));
    onChangeStage((prev) => ({
      ...prev,
      captionsEnabled: true,
      captions: cues,
    }));
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Transcript &amp; Lyrics</h2>
        </div>

        <button
          type="button"
          onClick={toggleDictation}
          className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
            isListening
              ? 'border-red-400/60 bg-red-500/20 text-red-200'
              : 'border-[#E59A4C]/45 bg-[#E59A4C]/12 text-[#E59A4C] hover:bg-[#E59A4C]/22'
          }`}
        >
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isListening ? 'Stop Dictation' : 'Transcribe Mic'}</span>
        </button>
      </div>

      <textarea
        rows={4}
        value={stage.transcriptText}
        onChange={(e) =>
          onChangeStage((prev) => ({ ...prev, transcriptText: e.target.value }))
        }
        placeholder="Paste song lyrics, spoken script, or বাংলা lines (one line per subtitle cue)…"
        className="w-full resize-none rounded-lg border border-white/10 bg-[#100E0D] px-3 py-2 text-xs text-[#F4EFEA] placeholder:text-[#6E675F] focus:border-[#E59A4C] focus:outline-none"
      />

      {speechError && (
        <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          {speechError}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#9E958B]">
          Each line maps evenly across {formatTimecode(duration)}
        </span>
        <button
          type="button"
          onClick={syncToCaptions}
          disabled={!stage.transcriptText.trim()}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] disabled:opacity-40 whitespace-nowrap"
        >
          <Captions className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sync to Captions</span>
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. Audio Layer Specialized Tools (Record, Beats, Voice Isolate/Enhance/NR) */
/* -------------------------------------------------------------------------- */
export const AudioRecordPanel: React.FC<{
  onRecordedBlob: (blob: Blob) => Promise<void>;
}> = ({ onRecordedBlob }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecRef.current && mediaRecRef.current.state === 'recording') {
        mediaRecRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setRecError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecError('Microphone recording is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
          void onRecordedBlob(blob);
        }
      };
      mediaRecRef.current = mr;
      mr.start(200);
      setIsRecording(true);
      setRecSec(0);
      const t0 = performance.now();
      timerRef.current = window.setInterval(() => {
        setRecSec((performance.now() - t0) / 1000);
      }, 100);
    } catch {
      setRecError('Microphone access was denied or unavailable on this device.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecRef.current && mediaRecRef.current.state === 'recording') {
      mediaRecRef.current.stop();
    }
    setIsRecording(false);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-2">
        <Mic className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-[#F4EFEA]">Record Voice / Audio</h2>
      </div>

      <div className="rounded-lg border border-white/8 bg-[#12100E] p-4 flex flex-col items-center gap-3 text-center">
        <p className="font-mono-tabular text-xl font-semibold text-[#F4EFEA]">
          {formatTimecode(recSec)}
        </p>
        <p className="text-xs text-[#9E958B]">
          {isRecording
            ? 'Recording microphone audio… tap Stop to load into timeline.'
            : 'Tap Record to capture vocals, guitar, or ambience directly into MLC.'}
        </p>

        {isRecording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="flex h-11 items-center gap-2 rounded-full bg-red-500 px-6 text-xs font-semibold text-white hover:bg-red-400"
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Stop &amp; Load</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="flex h-11 items-center gap-2 rounded-full bg-[#E59A4C] px-6 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63]"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>Start Recording</span>
          </button>
        )}

        {recError && <p className="text-xs text-red-300">{recError}</p>}
      </div>
    </div>
  );
};

export const AudioBeatsPanel: React.FC<{
  beatsEnabled: boolean;
  bpm: number;
  beatCount: number;
  beats?: number[];
  currentPlayheadSec?: number;
  snapToBeat?: boolean;
  onToggleBeats: () => void;
  onToggleSnapToBeat?: () => void;
  onDetectBeats: () => void;
  onAddManualBeat?: () => void;
  onRemoveBeatAt?: (sec: number) => void;
  onClearBeats?: () => void;
  onSeek?: (sec: number) => void;
  onAlignCutToNearestBeat?: () => void;
}> = ({
  beatsEnabled,
  bpm,
  beatCount,
  beats = [],
  currentPlayheadSec = 0,
  snapToBeat = true,
  onToggleBeats,
  onToggleSnapToBeat,
  onDetectBeats,
  onAddManualBeat,
  onRemoveBeatAt,
  onClearBeats,
  onSeek,
  onAlignCutToNearestBeat,
}) => (
  <div className="space-y-3.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-[#F4EFEA]">Beat Markers &amp; Snap</h2>
      </div>

      <div className="flex items-center gap-1.5">
        {onToggleSnapToBeat && (
          <button
            type="button"
            aria-pressed={snapToBeat}
            onClick={onToggleSnapToBeat}
            className={`h-8 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap ${
              snapToBeat
                ? 'border-[#E59A4C]/60 bg-[#E59A4C]/16 text-[#F4EFEA]'
                : 'border-white/10 bg-[#12100E] text-[#9E958B]'
            }`}
          >
            {snapToBeat ? 'Snap to Beat: On' : 'Snap: Off'}
          </button>
        )}
        <button
          type="button"
          aria-pressed={beatsEnabled}
          onClick={onToggleBeats}
          className={`h-8 rounded-md border px-3 text-xs font-medium whitespace-nowrap ${
            beatsEnabled
              ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
              : 'border-white/10 bg-[#12100E] text-[#9E958B]'
          }`}
        >
          {beatsEnabled ? 'Markers Shown' : 'Hidden'}
        </button>
      </div>
    </div>

    <div className="rounded-lg border border-white/8 bg-[#12100E] p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs font-semibold text-[#F4EFEA]">
          {bpm} BPM · {beatCount} beat hits active
        </p>
        <p className="mt-0.5 text-[11px] text-[#9E958B]">
          Auto-detect rhythmic hits or tap manual beat markers at the playhead for snapping cuts.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onAddManualBeat && (
          <button
            type="button"
            onClick={onAddManualBeat}
            className="flex h-9 items-center gap-1 rounded-lg border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-3 text-xs font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Beat @ {currentPlayheadSec.toFixed(1)}s</span>
          </button>
        )}
        {onAlignCutToNearestBeat && beatCount > 0 && (
          <button
            type="button"
            onClick={onAlignCutToNearestBeat}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#0D0C0B] px-3 text-xs font-semibold text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
          >
            <Scissors className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Align Clip</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDetectBeats}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Auto-Detect</span>
        </button>
        {onClearBeats && beatCount > 0 && (
          <button
            type="button"
            onClick={onClearBeats}
            className="h-9 rounded-lg border border-white/10 bg-[#0D0C0B] px-2.5 text-xs text-[#9E958B] hover:text-red-300 whitespace-nowrap"
          >
            Clear
          </button>
        )}
      </div>
    </div>

    {beats.length > 0 && (
      <div className="max-h-28 overflow-y-auto rounded-lg border border-white/8 bg-[#100E0D] p-2">
        <div className="flex flex-wrap gap-1.5">
          {beats.slice(0, 64).map((bt) => (
            <div
              key={bt.toFixed(2)}
              className="inline-flex items-center rounded border border-[#E59A4C]/35 bg-[#E59A4C]/10 text-[10px] font-mono-tabular text-[#F7C893]"
            >
              <button
                type="button"
                onClick={() => onSeek?.(bt)}
                className="px-2 py-0.5 hover:text-white"
              >
                {bt.toFixed(2)}s
              </button>
              {onRemoveBeatAt && (
                <button
                  type="button"
                  aria-label={`Remove beat at ${bt.toFixed(2)}s`}
                  onClick={() => onRemoveBeatAt(bt)}
                  className="pr-1.5 text-[#E59A4C]/70 hover:text-red-300"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

export const AudioVoiceToolsPanel: React.FC<{
  mode: 'isolate-voice' | 'enhance-voice' | 'reduce-noise';
  fx: AudioFxState;
  onUpdateFx: <K extends keyof AudioFxState>(key: K, val: AudioFxState[K]) => void;
}> = ({ mode, fx, onUpdateFx }) => {
  const cfg =
    mode === 'isolate-voice'
      ? {
          title: 'Isolate Voice',
          desc: 'Focuses center vocal & lead frequencies while attenuating sub-rumble and harsh highs.',
          key: 'isolateVoice' as const,
          val: fx.isolateVoice,
          icon: UserCheck,
        }
      : mode === 'enhance-voice'
        ? {
            title: 'Enhance Voice',
            desc: 'Adds crisp vocal presence (+3.1 kHz) and balanced warm body (+220 Hz).',
            key: 'enhanceVoice' as const,
            val: fx.enhanceVoice,
            icon: Wand2,
          }
        : {
            title: 'Reduce Noise',
            desc: 'Cleans low room hum and high tape hiss smoothly across live playback and export.',
            key: 'reduceNoise' as const,
            val: fx.reduceNoise,
            icon: Eraser,
          };

  const Icon = cfg.icon;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">{cfg.title}</h2>
        </div>
        <button
          type="button"
          onClick={() => onUpdateFx(cfg.key, cfg.val > 0.05 ? 0 : 0.72)}
          className={`h-8 rounded-md border px-3 text-xs font-medium whitespace-nowrap ${
            cfg.val > 0.05
              ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
              : 'border-white/10 bg-[#12100E] text-[#9E958B]'
          }`}
        >
          {cfg.val > 0.05 ? 'Enabled' : 'Off'}
        </button>
      </div>

      <p className="text-xs text-[#9E958B]">{cfg.desc}</p>

      <StudioSlider
        id={`voice-dsp-${cfg.key}`}
        label={`${cfg.title} Strength`}
        valueDisplay={`${Math.round(cfg.val * 100)}%`}
        min={0}
        max={1}
        step={0.01}
        value={cfg.val}
        defaultValue={0}
        onChange={(v) => onUpdateFx(cfg.key, v)}
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. Video Layer Overlay & Quality Sub-Panels                               */
/* -------------------------------------------------------------------------- */
export const VideoOverlayPanel: React.FC<{
  stage: VisualStageState;
  currentPlayheadSec?: number;
  onSeek?: (sec: number) => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
  onUploadOverlayImage: () => void;
}> = ({ stage, currentPlayheadSec = 0, onSeek, onChangeStage, onUploadOverlayImage }) => {
  const blends: { id: OverlayBlendMode; label: string }[] = [
    { id: 'normal', label: 'Normal' },
    { id: 'multiply', label: 'Multiply' },
    { id: 'screen', label: 'Screen' },
    { id: 'overlay', label: 'Overlay' },
    { id: 'darken', label: 'Darken' },
    { id: 'lighten', label: 'Lighten' },
    { id: 'soft-light', label: 'Soft Light' },
  ];

  const maskShapes: { id: OverlayMaskShape; label: string }[] = [
    { id: 'none', label: 'None' },
    { id: 'linear', label: 'Linear' },
    { id: 'circle', label: 'Circle' },
    { id: 'rectangle', label: 'Rectangle' },
  ];

  const currentMask = stage.overlay.mask ?? {
    shape: 'none' as OverlayMaskShape,
    feather: 0.28,
    size: 0.72,
    angleDeg: 0,
    invert: false,
  };

  const [ovEasing, setOvEasing] = useState<KeyframeEasing>('ease-in-out');

  const ovKeyframes = stage.overlay.keyframes ?? [];
  const addOverlayKeyframe = () => {
    const t = Number(Math.max(0, currentPlayheadSec).toFixed(2));
    const kf: LayerKeyframe = {
      id: `okf-${Date.now().toString(36)}`,
      timeSec: t,
      x: stage.overlay.x,
      y: stage.overlay.y,
      scale: stage.overlay.scale,
      rotation: stage.overlay.rotationDeg ?? 0,
      opacity: stage.overlay.opacity,
      easing: ovEasing,
    };
    const filtered = ovKeyframes.filter((item) => Math.abs(item.timeSec - t) >= 0.08);
    onChangeStage((prev) => ({
      ...prev,
      overlay: {
        ...prev.overlay,
        keyframes: [...filtered, kf].sort((a, b) => a.timeSec - b.timeSec),
      },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Picture Overlay &amp; Masking</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onUploadOverlayImage}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-[#12100E] px-2.5 text-xs text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Upload</span>
          </button>

          <button
            type="button"
            aria-pressed={stage.overlay.enabled}
            onClick={() =>
              onChangeStage((prev) => ({
                ...prev,
                overlay: { ...prev.overlay, enabled: !prev.overlay.enabled },
              }))
            }
            className={`h-8 rounded-md border px-3 text-xs font-medium whitespace-nowrap ${
              stage.overlay.enabled
                ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
                : 'border-white/10 bg-[#12100E] text-[#9E958B]'
            }`}
          >
            {stage.overlay.enabled ? 'Shown' : 'Off'}
          </button>
        </div>
      </div>

      {/* Quick Scene Overlays */}
      <div className="grid grid-cols-3 gap-2">
        {BUILTIN_SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() =>
              onChangeStage((prev) => ({
                ...prev,
                overlay: {
                  ...prev.overlay,
                  enabled: true,
                  imageSrc: s.src,
                  label: s.label,
                },
              }))
            }
            className={`overflow-hidden rounded-lg border text-left ${
              stage.overlay.enabled && stage.overlay.imageSrc === s.src
                ? 'border-[#E59A4C]'
                : 'border-white/10 opacity-85 hover:opacity-100'
            }`}
          >
            <img
              src={s.src}
              alt={s.label}
              referrerPolicy="no-referrer"
              className="aspect-video w-full object-cover"
            />
          </button>
        ))}
      </div>

      {/* Blend Modes (7 Modes) */}
      <div className="space-y-1">
        <span className="block text-[11px] font-medium text-[#9E958B]">Blend Mode</span>
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#100E0D] p-1 sm:grid-cols-7">
          {blends.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() =>
                onChangeStage((prev) => ({
                  ...prev,
                  overlay: { ...prev.overlay, blendMode: b.id },
                }))
              }
              className={`h-7 rounded-md px-1.5 text-[11px] font-medium whitespace-nowrap ${
                stage.overlay.blendMode === b.id
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Layer Masking */}
      <div className="space-y-2.5 rounded-lg border border-white/8 bg-[#12100E] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#F4EFEA]">Layer Masking</span>
          {currentMask.shape !== 'none' && (
            <button
              type="button"
              aria-pressed={Boolean(currentMask.invert)}
              onClick={() =>
                onChangeStage((prev) => ({
                  ...prev,
                  overlay: {
                    ...prev.overlay,
                    mask: { ...currentMask, invert: !currentMask.invert },
                  },
                }))
              }
              className={`h-7 rounded-md border px-2.5 text-[10px] font-medium whitespace-nowrap ${
                currentMask.invert
                  ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
                  : 'border-white/10 bg-[#0D0C0B] text-[#9E958B]'
              }`}
            >
              {currentMask.invert ? 'Inverted' : 'Invert Mask'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#0D0C0B] p-1">
          {maskShapes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() =>
                onChangeStage((prev) => ({
                  ...prev,
                  overlay: {
                    ...prev.overlay,
                    mask: { ...currentMask, shape: m.id },
                  },
                }))
              }
              className={`h-7 rounded-md px-2 text-[11px] font-medium whitespace-nowrap ${
                currentMask.shape === m.id
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {currentMask.shape !== 'none' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StudioSlider
              id="ov-mask-size"
              label="Mask Size / Split"
              valueDisplay={`${Math.round(currentMask.size * 100)}%`}
              min={0.1}
              max={0.95}
              step={0.01}
              value={currentMask.size}
              defaultValue={0.72}
              onChange={(v) =>
                onChangeStage((prev) => ({
                  ...prev,
                  overlay: { ...prev.overlay, mask: { ...currentMask, size: v } },
                }))
              }
            />
            <StudioSlider
              id="ov-mask-feather"
              label="Mask Feather"
              valueDisplay={`${Math.round(currentMask.feather * 100)}%`}
              min={0}
              max={0.8}
              step={0.01}
              value={currentMask.feather}
              defaultValue={0.28}
              onChange={(v) =>
                onChangeStage((prev) => ({
                  ...prev,
                  overlay: { ...prev.overlay, mask: { ...currentMask, feather: v } },
                }))
              }
            />
            {currentMask.shape === 'linear' && (
              <div className="sm:col-span-2">
                <StudioSlider
                  id="ov-mask-angle"
                  label="Linear Split Angle"
                  valueDisplay={`${Math.round(currentMask.angleDeg ?? 0)}°`}
                  min={-180}
                  max={180}
                  step={5}
                  value={currentMask.angleDeg ?? 0}
                  defaultValue={0}
                  onChange={(v) =>
                    onChangeStage((prev) => ({
                      ...prev,
                      overlay: { ...prev.overlay, mask: { ...currentMask, angleDeg: v } },
                    }))
                  }
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StudioSlider
          id="ov-opacity"
          label="Overlay Opacity"
          valueDisplay={`${Math.round(stage.overlay.opacity * 100)}%`}
          min={0.1}
          max={1}
          step={0.01}
          value={stage.overlay.opacity}
          defaultValue={0.55}
          onChange={(v) =>
            onChangeStage((prev) => ({
              ...prev,
              overlay: { ...prev.overlay, opacity: v },
            }))
          }
        />
        <StudioSlider
          id="ov-scale"
          label="Overlay Size"
          valueDisplay={`${Math.round(stage.overlay.scale * 100)}%`}
          min={0.2}
          max={1}
          step={0.02}
          value={stage.overlay.scale}
          defaultValue={0.45}
          onChange={(v) =>
            onChangeStage((prev) => ({
              ...prev,
              overlay: { ...prev.overlay, scale: v },
            }))
          }
        />
        <StudioSlider
          id="ov-x"
          label="Position X"
          valueDisplay={`${Math.round(stage.overlay.x * 100)}%`}
          min={0.1}
          max={0.9}
          step={0.01}
          value={stage.overlay.x}
          defaultValue={0.78}
          onChange={(v) =>
            onChangeStage((prev) => ({
              ...prev,
              overlay: { ...prev.overlay, x: v },
            }))
          }
        />
        <StudioSlider
          id="ov-y"
          label="Position Y"
          valueDisplay={`${Math.round(stage.overlay.y * 100)}%`}
          min={0.1}
          max={0.9}
          step={0.01}
          value={stage.overlay.y}
          defaultValue={0.28}
          onChange={(v) =>
            onChangeStage((prev) => ({
              ...prev,
              overlay: { ...prev.overlay, y: v },
            }))
          }
        />
        <StudioSlider
          id="ov-rot"
          label="Rotation"
          valueDisplay={`${Math.round(stage.overlay.rotationDeg ?? 0)}°`}
          min={-45}
          max={45}
          step={1}
          value={stage.overlay.rotationDeg ?? 0}
          defaultValue={0}
          onChange={(v) =>
            onChangeStage((prev) => ({
              ...prev,
              overlay: { ...prev.overlay, rotationDeg: v },
            }))
          }
        />
      </div>

      {/* Overlay Keyframes */}
      <div className="space-y-2 border-t border-white/8 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F4EFEA]">
            <Diamond className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Overlay Keyframes (captures current sliders)</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={addOverlayKeyframe}
              className="flex h-7 items-center gap-1 rounded-md border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-2.5 text-[11px] font-medium text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Save KF @ {currentPlayheadSec.toFixed(1)}s</span>
            </button>
            {ovKeyframes.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onChangeStage((prev) => ({
                    ...prev,
                    overlay: { ...prev.overlay, keyframes: [] },
                  }))
                }
                className="h-7 rounded-md border border-white/10 bg-[#12100E] px-2 text-[10px] text-[#9E958B] hover:text-red-300"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[#9E958B]">
            Overlay Keyframe Easing
          </span>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#0D0C0B] p-1">
            {KEYFRAME_EASING_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setOvEasing(opt.id);
                  if (ovKeyframes.length > 0) {
                    onChangeStage((prev) => ({
                      ...prev,
                      overlay: {
                        ...prev.overlay,
                        keyframes: (prev.overlay.keyframes ?? []).map((item) => ({
                          ...item,
                          easing: opt.id,
                        })),
                      },
                    }));
                  }
                }}
                className={`h-7 rounded-md px-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  ovEasing === opt.id
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {ovKeyframes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {ovKeyframes.map((kf) => (
              <div
                key={kf.id}
                className="inline-flex items-center rounded-md border border-rose-400/40 bg-rose-500/12 text-[11px] font-mono-tabular text-rose-200"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSeek?.(kf.timeSec);
                    if (kf.easing) setOvEasing(kf.easing);
                    onChangeStage((prev) => ({
                      ...prev,
                      overlay: {
                        ...prev.overlay,
                        x: kf.x ?? prev.overlay.x,
                        y: kf.y ?? prev.overlay.y,
                        scale: kf.scale ?? prev.overlay.scale,
                        rotationDeg: kf.rotation ?? 0,
                        opacity: kf.opacity ?? prev.overlay.opacity,
                      },
                    }));
                  }}
                  className="px-2 py-1 hover:text-white"
                >
                  ◆ {kf.timeSec.toFixed(1)}s
                </button>
                <button
                  type="button"
                  aria-label={`Remove overlay keyframe at ${kf.timeSec.toFixed(1)}s`}
                  onClick={() =>
                    onChangeStage((prev) => ({
                      ...prev,
                      overlay: {
                        ...prev.overlay,
                        keyframes: ovKeyframes.filter((item) => item.id !== kf.id),
                      },
                    }))
                  }
                  className="pr-1.5 text-rose-300/70 hover:text-red-200"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const VideoQualityPanel: React.FC<{
  exportConfig: VideoExportConfig;
  accountTier?: AccountTier;
  onChangeExportConfig: React.Dispatch<React.SetStateAction<VideoExportConfig>>;
  onOpenExport: () => void;
}> = ({ exportConfig, accountTier = 'normal', onChangeExportConfig, onOpenExport }) => {
  const [proNotice, setProNotice] = useState<string | null>(null);
  const formats: { id: ExportFormat; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'webm-vp9', label: 'WebM VP9' },
    { id: 'webm-vp8', label: 'WebM VP8' },
    { id: 'mp4', label: 'MP4' },
  ];
  const currentBitrate = exportConfig.bitrateMbps || 10;

  useEffect(() => {
    if (accountTier === 'premium') setProNotice(null);
  }, [accountTier]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Video Quality</h2>
        </div>

        <button
          type="button"
          onClick={onOpenExport}
          className="h-8 rounded-lg bg-[#E59A4C] px-3 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap"
        >
          Export Settings
        </button>
      </div>

      {proNotice && (
        <p className="rounded-lg border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-3 py-2 text-[11px] text-[#F4EFEA]">
          {proNotice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="text-[11px] text-[#9E958B]">Resolution</span>
          <div className="grid grid-cols-5 gap-1 rounded-lg bg-[#100E0D] p-1">
            {EXPORT_RESOLUTION_STOPS.map((res) => {
              const isPro = isProResolution(res);
              return (
                <button
                  key={res}
                  type="button"
                  onClick={() => {
                    if (isPro && accountTier !== 'premium') {
                      setProNotice(
                        `${res.toUpperCase()} PRO resolution selected — available in preview; Premium required to export (up to 1080p free).`
                      );
                    } else {
                      setProNotice(null);
                    }
                    onChangeExportConfig((prev) => ({ ...prev, resolution: res }));
                  }}
                  className={`flex h-8 flex-col items-center justify-center rounded-md text-[11px] font-mono-tabular font-medium leading-none ${
                    exportConfig.resolution === res
                      ? 'bg-[#26221E] text-[#E59A4C]'
                      : 'text-[#9E958B]'
                  }`}
                >
                  <span>{res}</span>
                  {isPro && (
                    <span className="text-[8px] font-sans font-bold uppercase text-[#E59A4C]">
                      PRO
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] text-[#9E958B]">Frame Rate</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#100E0D] p-1">
            {EXPORT_FPS_STOPS.map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => onChangeExportConfig((prev) => ({ ...prev, fps }))}
                className={`h-8 rounded-md text-xs font-mono-tabular font-medium ${
                  exportConfig.fps === fps
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B]'
                }`}
              >
                {fps}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="text-[11px] text-[#9E958B]">Bitrate (Mbps)</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#100E0D] p-1">
            {EXPORT_BITRATE_STOPS.map((mbps) => (
              <button
                key={mbps}
                type="button"
                onClick={() =>
                  onChangeExportConfig((prev) => ({ ...prev, bitrateMbps: mbps }))
                }
                className={`h-7 rounded-md text-[11px] font-mono-tabular font-medium ${
                  currentBitrate === mbps
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B]'
                }`}
              >
                {mbps}M
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[11px] text-[#9E958B]">Codec / Format</span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#100E0D] p-1">
            {formats.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() =>
                  onChangeExportConfig((prev) => ({ ...prev, format: f.id }))
                }
                className={`h-7 rounded-md text-[11px] font-medium ${
                  exportConfig.format === f.id
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
