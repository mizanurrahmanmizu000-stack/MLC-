import React, { useEffect, useState } from 'react';
import { Bookmark, Disc3, Film, Music, Plus, RotateCcw, Scissors, Upload } from 'lucide-react';
import {
  getDefaultSpeedCurvePoints,
  isProSpeedCurve,
  SPEED_CURVE_PRESETS,
  type AccountTier,
  type AmbienceAssetItem,
  type AudioFxState,
  type AudioTrackMeta,
  type CustomStudioPreset,
  type DemoLoopId,
  type DemoLoopOption,
  type SpeedCurvePreset,
  type StudioPreset,
} from '../../types/studio';
import { OfflineAssetsNotice } from '../OfflineIndicator';
import { StudioSlider } from '../StudioSlider';
import { formatTimecode } from '../WaveformScrubber';

interface AudioTabProps {
  trackMeta: AudioTrackMeta;
  fx: AudioFxState;
  activePresetId: string;
  accountTier?: AccountTier;
  focusSection?: 'speed' | 'volume' | 'fade';
  onlineDemoLoops: DemoLoopOption[];
  onlineSoundPresets: StudioPreset[];
  onlineAmbienceAssets: AmbienceAssetItem[];
  assetsOnlineAvailable: boolean;
  assetsLoading: boolean;
  onRetryAssets: () => void;
  onUploadAudio: () => void;
  onExtractAudioFromVideo?: () => void;
  onSelectDemoLoop: (loopId: DemoLoopId) => void;
  onApplyPreset: (preset: StudioPreset) => void;
  onUpdateFx: <K extends keyof AudioFxState>(key: K, val: AudioFxState[K]) => void;
  onUpdateFxPatch?: (patch: Partial<AudioFxState>) => void;
  onResetTrimAndFades: () => void;
  onResetFx: () => void;
  customPresets?: CustomStudioPreset[];
  onSaveCustomPreset?: (name: string) => void;
  onApplyCustomPreset?: (preset: CustomStudioPreset) => void;
  onDeleteCustomPreset?: (id: string) => void;
}

const LOWPASS_MIN = 400;
const LOWPASS_MAX = 18000;

function hzToSlider(hz: number): number {
  const clamped = Math.max(LOWPASS_MIN, Math.min(LOWPASS_MAX, hz));
  return Math.round(
    (Math.log(clamped / LOWPASS_MIN) / Math.log(LOWPASS_MAX / LOWPASS_MIN)) * 1000
  );
}

function sliderToHz(val: number): number {
  const ratio = Math.max(0, Math.min(1, val / 1000));
  return Math.round(LOWPASS_MIN * Math.pow(LOWPASS_MAX / LOWPASS_MIN, ratio));
}

function formatHz(hz: number): string {
  if (hz >= 1000) {
    return `${(hz / 1000).toFixed(1)} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

const CURVE_NODE_LABELS = ['0%', '25%', '50%', '75%', '100%'];

const SpeedCurvePointsEditor: React.FC<{
  speedCurve: SpeedCurvePreset;
  points?: number[];
  onChangePoints: (next: number[]) => void;
}> = ({ speedCurve, points, onChangePoints }) => {
  const activePoints =
    points && points.length >= 2
      ? points
      : getDefaultSpeedCurvePoints(speedCurve);

  const svgPoints = activePoints
    .map((val, idx) => {
      const x = (idx / Math.max(1, activePoints.length - 1)) * 240 + 10;
      const clamped = Math.max(0.35, Math.min(2.0, val));
      const y = 62 - ((clamped - 0.35) / (2.0 - 0.35)) * 50;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-2 rounded-lg border border-white/8 bg-[#0D0C0B] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#D8D0C6]">
          Adjustable Curve Points
        </span>
        <button
          type="button"
          onClick={() => onChangePoints(getDefaultSpeedCurvePoints(speedCurve))}
          className="text-[10px] font-medium text-[#E59A4C] hover:underline"
        >
          Reset Points
        </button>
      </div>

      <svg
        viewBox="0 0 260 72"
        className="h-16 w-full rounded bg-[#141210] border border-white/5"
        aria-label="Speed curve visualizer"
      >
        <line x1="10" y1="42" x2="250" y2="42" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
        <polyline
          fill="none"
          stroke="#E59A4C"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={svgPoints}
        />
        {activePoints.map((val, idx) => {
          const x = (idx / Math.max(1, activePoints.length - 1)) * 240 + 10;
          const clamped = Math.max(0.35, Math.min(2.0, val));
          const y = 62 - ((clamped - 0.35) / (2.0 - 0.35)) * 50;
          return <circle key={idx} cx={x} cy={y} r="3.5" fill="#F7C893" />;
        })}
      </svg>

      <div className="grid grid-cols-5 gap-1.5">
        {activePoints.map((pt, idx) => (
          <label key={idx} className="flex flex-col items-center gap-1 text-center">
            <span className="text-[9px] font-mono-tabular text-[#9E958B]">
              {CURVE_NODE_LABELS[idx] ?? `${idx}`}
            </span>
            <input
              type="range"
              aria-label={`Speed point ${CURVE_NODE_LABELS[idx] ?? idx}`}
              min={0.35}
              max={2.0}
              step={0.05}
              value={pt}
              onChange={(e) => {
                const v = Number(e.target.value);
                const next = [...activePoints];
                next[idx] = v;
                onChangePoints(next);
              }}
              className="h-1.5 w-full accent-[#E59A4C] cursor-pointer"
            />
            <span className="text-[9px] font-mono-tabular text-[#F4EFEA]">
              {pt.toFixed(2)}x
            </span>
          </label>
        ))}
      </div>
    </div>
  );
};

export const AudioTab: React.FC<AudioTabProps> = ({
  trackMeta,
  fx,
  activePresetId,
  accountTier = 'normal',
  focusSection,
  onlineDemoLoops,
  onlineSoundPresets,
  onlineAmbienceAssets,
  assetsOnlineAvailable,
  assetsLoading,
  onRetryAssets,
  onUploadAudio,
  onExtractAudioFromVideo,
  onSelectDemoLoop,
  onApplyPreset,
  onUpdateFx,
  onUpdateFxPatch,
  onResetTrimAndFades,
  onResetFx,
  customPresets = [],
  onSaveCustomPreset,
  onApplyCustomPreset,
  onDeleteCustomPreset,
}) => {
  const [proNotice, setProNotice] = useState<string | null>(null);
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [presetDraftName, setPresetDraftName] = useState('');

  useEffect(() => {
    if (accountTier === 'premium') {
      setProNotice(null);
    }
  }, [accountTier]);

  const handleSelectSpeedCurve = (curveId: SpeedCurvePreset, label: string) => {
    if (isProSpeedCurve(curveId) && accountTier !== 'premium') {
      setProNotice(
        `"${label}" PRO speed curve applied — available in preview; Premium required to export.`
      );
    } else {
      setProNotice(null);
    }
    const nextPts = getDefaultSpeedCurvePoints(curveId);
    if (onUpdateFxPatch) {
      onUpdateFxPatch({
        speedCurve: curveId,
        speedCurvePoints: nextPts,
      });
    } else {
      onUpdateFx('speedCurve', curveId);
      onUpdateFx('speedCurvePoints', nextPts);
    }
  };

  const tapePitchShift = 12 * Math.log2(fx.speed);
  const totalPitchSemitones = fx.tapeLink
    ? tapePitchShift + fx.pitchSemitones
    : fx.pitchSemitones;
  const formattedPitchReadout = `${totalPitchSemitones >= 0 ? '+' : ''}${totalPitchSemitones.toFixed(1)} st`;

  const duration = Math.max(1, trackMeta.duration);
  const safeTrimStart = Math.max(0, Math.min(duration - 0.5, fx.trimStart || 0));
  const safeTrimEnd =
    fx.trimEnd > 0.2
      ? Math.min(duration, Math.max(safeTrimStart + 0.5, fx.trimEnd))
      : duration;
  const hasTrimOrFades =
    safeTrimStart > 0.05 ||
    safeTrimEnd < duration - 0.05 ||
    fx.fadeInSec > 0.05 ||
    fx.fadeOutSec > 0.05;

  return (
    <div className="space-y-5">
      {focusSection === 'volume' && (
        <div className="rounded-lg border border-[#E59A4C]/35 bg-[#12100E] p-3.5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Track Volume &amp; Ambience</h2>
          <StudioSlider
            id="quick-fx-master"
            label="Master Volume"
            valueDisplay={`${Math.round(fx.masterVolume * 100)}%`}
            min={0}
            max={1.2}
            step={0.01}
            value={fx.masterVolume}
            defaultValue={0.92}
            onChange={(v) => onUpdateFx('masterVolume', v)}
          />
          {assetsOnlineAvailable && onlineAmbienceAssets.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {onlineAmbienceAssets.map((amb) => (
                <StudioSlider
                  key={amb.id}
                  id={`quick-fx-${amb.id}`}
                  label={amb.label}
                  valueDisplay={`${Math.round(fx[amb.id] * 100)}%`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={fx[amb.id]}
                  defaultValue={0}
                  onChange={(v) => onUpdateFx(amb.id, v)}
                />
              ))}
            </div>
          ) : (
            <OfflineAssetsNotice
              title="Extra Ambience Sound Layers"
              isLoading={assetsLoading}
              onRetry={onRetryAssets}
            />
          )}
        </div>
      )}

      {focusSection === 'speed' && (
        <div className="rounded-lg border border-[#E59A4C]/35 bg-[#12100E] p-3.5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Playback Speed &amp; Curves</h2>
          <StudioSlider
            id="quick-fx-speed"
            label="Speed / Tempo"
            valueDisplay={`${fx.speed.toFixed(2)}x`}
            min={0.25}
            max={2.0}
            step={0.05}
            value={fx.speed}
            defaultValue={1.0}
            onChange={(v) => onUpdateFx('speed', v)}
          />
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#9E958B]">
              Speed Curve Ramp Preset
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {SPEED_CURVE_PRESETS.map((curve) => {
                const active = (fx.speedCurve ?? 'constant') === curve.id;
                const isPro = isProSpeedCurve(curve.id as SpeedCurvePreset);
                return (
                  <button
                    key={curve.id}
                    type="button"
                    onClick={() =>
                      handleSelectSpeedCurve(curve.id as SpeedCurvePreset, curve.label)
                    }
                    className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                      active
                        ? 'border-[#E59A4C] bg-[#E59A4C]/16 text-[#F4EFEA]'
                        : 'border-white/8 bg-[#0D0C0B] text-[#9E958B] hover:text-[#F4EFEA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="block text-[11px] font-semibold truncate">{curve.label}</span>
                      {isPro && (
                        <span className="rounded bg-[#E59A4C]/18 px-1 py-0.2 text-[9px] font-bold uppercase text-[#E59A4C] shrink-0">
                          PRO
                        </span>
                      )}
                    </div>
                    <span className="block text-[9px] opacity-75 truncate">{curve.description}</span>
                  </button>
                );
              })}
            </div>
            {proNotice && (
              <p className="rounded-md border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-2.5 py-1.5 text-[11px] text-[#F4EFEA]">
                {proNotice}
              </p>
            )}
            <SpeedCurvePointsEditor
              speedCurve={fx.speedCurve ?? 'constant'}
              points={fx.speedCurvePoints}
              onChangePoints={(pts) => onUpdateFx('speedCurvePoints', pts)}
            />
          </div>
          <StudioSlider
            id="quick-fx-pitch"
            label={fx.tapeLink ? 'Fine Pitch Offset' : 'Independent Pitch'}
            valueDisplay={`${fx.pitchSemitones >= 0 ? '+' : ''}${fx.pitchSemitones.toFixed(1)} st`}
            min={-12}
            max={12}
            step={0.5}
            value={fx.pitchSemitones}
            defaultValue={0}
            onChange={(v) => onUpdateFx('pitchSemitones', v)}
          />
        </div>
      )}

      {focusSection === 'fade' && (
        <div className="rounded-lg border border-[#E59A4C]/35 bg-[#12100E] p-3.5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F4EFEA]">Audio Fade In &amp; Fade Out</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StudioSlider
              id="quick-fx-fade-in"
              label="Fade In"
              valueDisplay={`${fx.fadeInSec.toFixed(1)} s`}
              min={0}
              max={5}
              step={0.1}
              value={fx.fadeInSec}
              defaultValue={0}
              onChange={(v) => onUpdateFx('fadeInSec', v)}
            />
            <StudioSlider
              id="quick-fx-fade-out"
              label="Fade Out"
              valueDisplay={`${fx.fadeOutSec.toFixed(1)} s`}
              min={0}
              max={5}
              step={0.1}
              value={fx.fadeOutSec}
              defaultValue={0}
              onChange={(v) => onUpdateFx('fadeOutSec', v)}
            />
          </div>
        </div>
      )}

      {/* Audio Source Selection */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#F4EFEA]">Audio Source</h2>
            <p className="mt-0.5 truncate text-xs text-[#9E958B] font-mono-tabular">
              {trackMeta.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onExtractAudioFromVideo && (
              <button
                type="button"
                onClick={onExtractAudioFromVideo}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#12100E] px-2.5 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 whitespace-nowrap shrink-0"
              >
                <Film className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                <span>Extract from Video</span>
              </button>
            )}
            <button
              type="button"
              onClick={onUploadAudio}
              className="flex h-9 items-center gap-2 rounded-lg border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-3 text-xs font-medium text-[#F4EFEA] transition-colors hover:bg-[#E59A4C]/20 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
              <span>Upload MP3 / WAV</span>
            </button>
          </div>
        </div>

        {!assetsOnlineAvailable ? (
          assetsLoading ? (
            <div className="rounded-lg border border-white/8 bg-[#12100E] px-4 py-4 text-center text-xs text-[#9E958B]">
              Loading online sound loops…
            </div>
          ) : (
            <OfflineAssetsNotice
              title="Online Sound Loops Pack"
              isLoading={assetsLoading}
              onRetry={onRetryAssets}
              secondaryAction={{
                label: 'Upload Local Audio',
                onClick: onUploadAudio,
              }}
            />
          )
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {onlineDemoLoops.map((loop) => {
              const active = trackMeta.isDemo && trackMeta.demoId === loop.id;
              return (
                <button
                  key={loop.id}
                  type="button"
                  onClick={() => onSelectDemoLoop(loop.id)}
                  className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                    active
                      ? 'border-[#E59A4C] bg-[#E59A4C]/10'
                      : 'border-white/8 bg-[#12100E] hover:border-white/20 hover:bg-[#1B1815]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 w-full">
                    <Music
                      className={`h-3 w-3 shrink-0 ${active ? 'text-[#E59A4C]' : 'text-[#9E958B]'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-[#F4EFEA]">
                      {loop.name}
                    </span>
                  </div>
                  <span className="mt-0.5 line-clamp-1 text-[10px] text-[#9E958B]">
                    {loop.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Trim & Fade Envelopes */}
      <div className="space-y-3.5 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scissors className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F4EFEA]">Trim &amp; Fades</h3>
          </div>
          {hasTrimOrFades && (
            <button
              type="button"
              onClick={onResetTrimAndFades}
              className="flex items-center gap-1 text-[11px] text-[#E59A4C] hover:underline whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset trim</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StudioSlider
            id="fx-trim-start"
            label="Trim Start"
            valueDisplay={formatTimecode(safeTrimStart)}
            min={0}
            max={Math.max(0, safeTrimEnd - 0.5)}
            step={0.1}
            value={safeTrimStart}
            defaultValue={0}
            onChange={(v) =>
              onUpdateFx('trimStart', Math.min(v, Math.max(0, safeTrimEnd - 0.5)))
            }
          />

          <StudioSlider
            id="fx-trim-end"
            label="Trim End"
            valueDisplay={formatTimecode(safeTrimEnd)}
            min={Math.min(duration, safeTrimStart + 0.5)}
            max={duration}
            step={0.1}
            value={safeTrimEnd}
            defaultValue={duration}
            onChange={(v) =>
              onUpdateFx('trimEnd', Math.max(v, Math.min(duration, safeTrimStart + 0.5)))
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StudioSlider
            id="fx-fade-in"
            label="Fade In"
            valueDisplay={`${fx.fadeInSec.toFixed(1)} s`}
            min={0}
            max={5}
            step={0.1}
            value={fx.fadeInSec}
            defaultValue={0}
            onChange={(v) => onUpdateFx('fadeInSec', v)}
          />

          <StudioSlider
            id="fx-fade-out"
            label="Fade Out"
            valueDisplay={`${fx.fadeOutSec.toFixed(1)} s`}
            min={0}
            max={5}
            step={0.1}
            value={fx.fadeOutSec}
            defaultValue={0}
            onChange={(v) => onUpdateFx('fadeOutSec', v)}
          />
        </div>
      </div>

      {/* Sound Presets (Online Asset Pack) */}
      <div className="space-y-3 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F4EFEA]">Sound Presets</h3>
          <button
            type="button"
            onClick={onResetFx}
            className="flex items-center gap-1.5 text-xs text-[#9E958B] transition-colors hover:text-[#F4EFEA] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Bypass All</span>
          </button>
        </div>

        {!assetsOnlineAvailable ? (
          assetsLoading ? (
            <div className="rounded-lg border border-white/8 bg-[#12100E] px-4 py-4 text-center text-xs text-[#9E958B]">
              Loading online sound effect presets…
            </div>
          ) : (
            <OfflineAssetsNotice
              title="Online Sound Presets"
              isLoading={assetsLoading}
              onRetry={onRetryAssets}
            />
          )
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {onlineSoundPresets.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                    active
                      ? 'border-[#E59A4C] bg-[#E59A4C]/10'
                      : 'border-white/8 bg-[#12100E] hover:border-white/20 hover:bg-[#1B1815]'
                  }`}
                >
                  <span className="max-w-full truncate text-xs font-semibold text-[#F4EFEA]">
                    {preset.name}
                  </span>
                  <span className="mt-0.5 line-clamp-1 text-[11px] text-[#9E958B]">
                    {preset.description}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {onSaveCustomPreset && (
          <div className="rounded-lg border border-white/8 bg-[#12100E] px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F4EFEA]">
                <Bookmark className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                <span>Saved Custom Presets ({customPresets.length})</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setPresetDraftName('');
                  setShowSavePresetForm((v) => !v);
                }}
                className="flex h-7 items-center gap-1 rounded-md border border-[#E59A4C]/45 bg-[#E59A4C]/12 px-2.5 text-[10px] font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{showSavePresetForm ? 'Cancel' : 'Save Current Preset'}</span>
              </button>
            </div>
            {showSavePresetForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = presetDraftName.trim() || `MLC Sound ${customPresets.length + 1}`;
                  onSaveCustomPreset(clean);
                  setPresetDraftName('');
                  setShowSavePresetForm(false);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={presetDraftName}
                  onChange={(e) => setPresetDraftName(e.target.value)}
                  placeholder="Custom preset name…"
                  maxLength={36}
                  className="h-8 flex-1 rounded-md border border-white/12 bg-[#0D0C0B] px-2.5 text-xs text-[#F4EFEA] placeholder:text-[#7D756D] focus:border-[#E59A4C] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-8 rounded-md bg-[#E59A4C] px-3 text-[11px] font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap"
                >
                  Save
                </button>
              </form>
            )}
            {customPresets.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {customPresets.map((cp) => (
                  <div
                    key={cp.id}
                    className="inline-flex items-center rounded-md border border-white/10 bg-[#0D0C0B] text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyCustomPreset?.(cp)}
                      className="px-2.5 py-1 font-medium text-[#F4EFEA] hover:text-[#E59A4C] whitespace-nowrap"
                    >
                      {cp.name}
                    </button>
                    {onDeleteCustomPreset && (
                      <button
                        type="button"
                        aria-label={`Delete preset ${cp.name}`}
                        onClick={() => onDeleteCustomPreset(cp.id)}
                        className="pr-2 text-[#7D756D] hover:text-red-300"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Speed & Pitch */}
      <div className="space-y-3.5 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F4EFEA]">Speed &amp; Pitch</h3>
          <div className="flex items-center gap-1 rounded-lg bg-[#100E0D] p-1">
            <button
              type="button"
              onClick={() => onUpdateFx('tapeLink', true)}
              className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                fx.tapeLink
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              Tape Linked
            </button>
            <button
              type="button"
              onClick={() => onUpdateFx('tapeLink', false)}
              className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                !fx.tapeLink
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              Independent
            </button>
          </div>
        </div>

        <StudioSlider
          id="fx-speed"
          label="Speed / Tempo"
          valueDisplay={`${fx.speed.toFixed(2)}x`}
          min={0.25}
          max={2.0}
          step={0.05}
          value={fx.speed}
          defaultValue={1.0}
          onChange={(v) => onUpdateFx('speed', v)}
        />

        <div className="flex items-center gap-1.5">
          {[0.5, 0.75, 1.0, 1.25, 1.5].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onUpdateFx('speed', spd)}
              className={`h-7 flex-1 rounded-md border text-[11px] font-mono-tabular transition-colors whitespace-nowrap ${
                Math.abs(fx.speed - spd) < 0.01
                  ? 'border-[#E59A4C]/60 bg-[#E59A4C]/12 text-[#F4EFEA]'
                  : 'border-white/8 bg-[#12100E] text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {spd.toFixed(2)}x
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[#9E958B]">
            Preset Speed Curve Ramps
          </span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {SPEED_CURVE_PRESETS.map((curve) => {
              const active = (fx.speedCurve ?? 'constant') === curve.id;
              const isPro = isProSpeedCurve(curve.id as SpeedCurvePreset);
              return (
                <button
                  key={curve.id}
                  type="button"
                  onClick={() =>
                    handleSelectSpeedCurve(curve.id as SpeedCurvePreset, curve.label)
                  }
                  className={`rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                    active
                      ? 'border-[#E59A4C] bg-[#E59A4C]/14 text-[#F4EFEA]'
                      : 'border-white/8 bg-[#12100E] text-[#9E958B] hover:text-[#F4EFEA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="block text-[11px] font-semibold truncate">{curve.label}</span>
                    {isPro && (
                      <span className="rounded bg-[#E59A4C]/18 px-1 py-0.2 text-[9px] font-bold uppercase text-[#E59A4C] shrink-0">
                        PRO
                      </span>
                    )}
                  </div>
                  <span className="block text-[10px] opacity-75 truncate">{curve.description}</span>
                </button>
              );
            })}
          </div>
          {proNotice && (
            <p className="rounded-md border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-2.5 py-1.5 text-[11px] text-[#F4EFEA]">
              {proNotice}
            </p>
          )}
          <SpeedCurvePointsEditor
            speedCurve={fx.speedCurve ?? 'constant'}
            points={fx.speedCurvePoints}
            onChangePoints={(pts) => onUpdateFx('speedCurvePoints', pts)}
          />
        </div>

        <StudioSlider
          id="fx-pitch"
          label={fx.tapeLink ? 'Fine Pitch Offset' : 'Independent Pitch'}
          valueDisplay={`${fx.pitchSemitones >= 0 ? '+' : ''}${fx.pitchSemitones.toFixed(1)} st`}
          min={-12}
          max={12}
          step={0.5}
          value={fx.pitchSemitones}
          defaultValue={0}
          onChange={(v) => onUpdateFx('pitchSemitones', v)}
        />

        <p className="text-[11px] text-[#9E958B] font-mono-tabular">
          Effective pitch shift: {formattedPitchReadout}
          {fx.tapeLink ? ' · vinyl/tape physics' : ' · tempo-decoupled'}
        </p>
      </div>

      {/* Space & Warmth EQ */}
      <div className="space-y-3.5 border-t border-white/8 pt-4">
        <h3 className="text-sm font-semibold text-[#F4EFEA]">Space &amp; Warmth EQ</h3>

        <StudioSlider
          id="fx-reverb-mix"
          label="Reverb Mix"
          valueDisplay={`${Math.round(fx.reverbMix * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={fx.reverbMix}
          defaultValue={0.35}
          onChange={(v) => onUpdateFx('reverbMix', v)}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StudioSlider
            id="fx-reverb-decay"
            label="Reverb Decay"
            valueDisplay={`${fx.reverbDecay.toFixed(1)} s`}
            min={0.6}
            max={6.0}
            step={0.1}
            value={fx.reverbDecay}
            defaultValue={3.0}
            onChange={(v) => onUpdateFx('reverbDecay', v)}
          />

          <StudioSlider
            id="fx-lowpass"
            label="Low-Pass Warmth"
            valueDisplay={formatHz(fx.lowPassHz)}
            min={0}
            max={1000}
            step={5}
            value={hzToSlider(fx.lowPassHz)}
            defaultValue={hzToSlider(18000)}
            onChange={(v) => onUpdateFx('lowPassHz', sliderToHz(v))}
          />
        </div>
      </div>

      {/* Ambience Layers & Master */}
      <div className="space-y-3.5 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F4EFEA]">Ambience &amp; Master</h3>
          <span className="flex items-center gap-1.5 text-[11px] text-[#9E958B]">
            <Disc3 className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>{assetsOnlineAvailable ? 'Online sound textures' : 'Local master active'}</span>
          </span>
        </div>

        {assetsOnlineAvailable && onlineAmbienceAssets.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {onlineAmbienceAssets.map((amb) => (
              <StudioSlider
                key={amb.id}
                id={`fx-${amb.id}`}
                label={amb.label}
                valueDisplay={`${Math.round(fx[amb.id] * 100)}%`}
                min={0}
                max={1}
                step={0.01}
                value={fx[amb.id]}
                defaultValue={0}
                onChange={(v) => onUpdateFx(amb.id, v)}
              />
            ))}
          </div>
        ) : !assetsLoading ? (
          <OfflineAssetsNotice
            title="Online Sound & Ambience Assets"
            isLoading={assetsLoading}
            onRetry={onRetryAssets}
          />
        ) : null}

        <StudioSlider
          id="fx-master"
          label="Master Output"
          valueDisplay={`${Math.round(fx.masterVolume * 100)}%`}
          min={0}
          max={1.2}
          step={0.01}
          value={fx.masterVolume}
          defaultValue={0.92}
          onChange={(v) => onUpdateFx('masterVolume', v)}
        />
      </div>
    </div>
  );
};
