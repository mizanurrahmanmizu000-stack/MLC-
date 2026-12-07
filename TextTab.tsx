import React, { useState } from 'react';
import { Diamond, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import {
  CAPTION_ANIMATION_OPTIONS,
  CAPTION_FONT_OPTIONS,
  KEYFRAME_EASING_OPTIONS,
  type CaptionAnimation,
  type CaptionPosition,
  type KeyframeEasing,
  type LayerKeyframe,
  type TextLayer,
  type VisualStageState,
} from '../../types/studio';
import { StudioSlider } from '../StudioSlider';

interface TextTabProps {
  stage: VisualStageState;
  subtitleSummary: string;
  currentPlayheadSec?: number;
  onSeek?: (sec: number) => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
  onReplayAnimation: () => void;
}

const TEXT_COLOR_SWATCHES = [
  { hex: '#F4EFEA', label: 'Warm Cream' },
  { hex: '#E59A4C', label: 'Tape Amber' },
  { hex: '#FFFFFF', label: 'Pure White' },
  { hex: '#CFE2FF', label: 'Midnight Blue' },
  { hex: '#F2B8B5', label: 'Soft Rose' },
];

const BG_COLOR_SWATCHES = [
  { hex: '#0D0C0B', label: 'Midnight Black' },
  { hex: '#1F1A15', label: 'Warm Espresso' },
  { hex: '#E59A4C', label: 'Tape Amber' },
  { hex: '#F4EFEA', label: 'Cream Paper' },
];

const OUTLINE_COLOR_SWATCHES = [
  { hex: '#0D0C0B', label: 'Deep Black' },
  { hex: '#2A1F14', label: 'Dark Umber' },
  { hex: '#F4EFEA', label: 'Cream' },
];

export const TextTab: React.FC<TextTabProps> = ({
  stage,
  subtitleSummary,
  currentPlayheadSec = 0,
  onSeek,
  onChangeStage,
  onReplayAnimation,
}) => {
  const [defaultEasing, setDefaultEasing] = useState<KeyframeEasing>('ease-in-out');

  const activeLayer =
    stage.textLayers.find((l) => l.id === stage.activeTextLayerId) ||
    stage.textLayers[0];

  const updateActiveLayer = (patch: Partial<TextLayer>) => {
    if (!activeLayer) return;
    onChangeStage((prev) => ({
      ...prev,
      textLayers: prev.textLayers.map((layer) =>
        layer.id === activeLayer.id ? { ...layer, ...patch } : layer
      ),
    }));
  };

  const handleAddLayer = () => {
    if (stage.textLayers.length >= 6) return;
    const nextIdx = stage.textLayers.length + 1;
    const id = `layer-${Date.now().toString(36)}`;
    const ySlots = [0.2, 0.72, 0.34, 0.58, 0.88];
    const y = ySlots[(stage.textLayers.length - 1) % ySlots.length] ?? 0.5;
    const newLayer: TextLayer = {
      id,
      label: `Text ${nextIdx}`,
      text: 'Late night tape session',
      visible: true,
      fontFamily: 'modern',
      fontSize: 22,
      color: '#F4EFEA',
      opacity: 0.92,
      bgEnabled: true,
      bgColor: '#0D0C0B',
      bgOpacity: 0.65,
      shadowEnabled: true,
      outlineEnabled: false,
      outlineColor: '#0D0C0B',
      animation: 'fade',
      x: 0.5,
      y,
    };
    onChangeStage((prev) => ({
      ...prev,
      textLayers: [...prev.textLayers, newLayer],
      activeTextLayerId: id,
    }));
    onReplayAnimation();
  };

  const handleDeleteActiveLayer = () => {
    if (!activeLayer || stage.textLayers.length <= 1) return;
    onChangeStage((prev) => {
      const remaining = prev.textLayers.filter((l) => l.id !== activeLayer.id);
      return {
        ...prev,
        textLayers: remaining,
        activeTextLayerId: remaining[0]?.id ?? '',
      };
    });
  };

  if (!activeLayer) return null;

  return (
    <div className="space-y-4">
      {/* Text Layers Strip */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#F4EFEA]">Text Layers</h2>
            <p className="mt-0.5 text-xs text-[#9E958B]">
              Add titles, artist credits, or বাংলা/English lyrics.
            </p>
          </div>
          <button
            type="button"
            disabled={stage.textLayers.length >= 6}
            onClick={handleAddLayer}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-2.5 text-xs font-medium text-[#F4EFEA] transition-colors hover:bg-[#E59A4C]/20 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Add Layer</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {stage.textLayers.map((layer) => {
            const selected = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() =>
                  onChangeStage((prev) => ({ ...prev, activeTextLayerId: layer.id }))
                }
                className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? 'border-[#E59A4C] bg-[#E59A4C]/14 text-[#F4EFEA]'
                    : 'border-white/10 bg-[#12100E] text-[#9E958B] hover:border-white/25 hover:text-[#F4EFEA]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    layer.visible ? 'bg-[#E59A4C]' : 'bg-white/25'
                  }`}
                />
                <span className="max-w-[110px] truncate">{layer.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Layer Actions & Content */}
      <div className="space-y-3 border-t border-white/8 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            aria-label="Layer name"
            value={activeLayer.label}
            maxLength={24}
            onChange={(e) => updateActiveLayer({ label: e.target.value })}
            className="h-8 w-36 rounded-md border border-white/10 bg-[#100E0D] px-2.5 text-xs font-medium text-[#F4EFEA] focus:border-[#E59A4C] focus:outline-none"
          />

          <div className="flex items-center gap-1.5 shrink-0">
            {activeLayer.id === 'subtitle' && (
              <button
                type="button"
                onClick={() => updateActiveLayer({ text: subtitleSummary })}
                className="h-8 rounded-md border border-white/10 bg-[#12100E] px-2.5 text-[11px] text-[#E59A4C] hover:border-[#E59A4C]/50 whitespace-nowrap"
              >
                Use FX readout
              </button>
            )}

            <button
              type="button"
              onClick={() => updateActiveLayer({ visible: !activeLayer.visible })}
              aria-pressed={activeLayer.visible}
              className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeLayer.visible
                  ? 'border-[#E59A4C]/45 bg-[#E59A4C]/12 text-[#F4EFEA]'
                  : 'border-white/10 bg-[#12100E] text-[#9E958B]'
              }`}
            >
              {activeLayer.visible ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{activeLayer.visible ? 'Visible' : 'Hidden'}</span>
            </button>

            {stage.textLayers.length > 1 && (
              <button
                type="button"
                aria-label={`Delete ${activeLayer.label}`}
                onClick={handleDeleteActiveLayer}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-200 transition-colors hover:bg-red-500/20 shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <textarea
          rows={2}
          aria-label="Layer text content"
          value={activeLayer.text}
          onChange={(e) => updateActiveLayer({ text: e.target.value })}
          placeholder="Enter title, artist, or বাংলা / English lyrics..."
          maxLength={140}
          className="w-full resize-none rounded-lg border border-white/10 bg-[#100E0D] px-3 py-2 text-xs text-[#F4EFEA] placeholder:text-[#6E675F] focus:border-[#E59A4C] focus:outline-none"
        />
      </div>

      {/* Font Family Selector */}
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-[#9E958B]">
          Font Family (English &amp; বাংলা)
        </span>
        <div
          role="group"
          aria-label="Text layer font family"
          className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#100E0D] p-1"
        >
          {CAPTION_FONT_OPTIONS.map((font) => (
            <button
              key={font.id}
              type="button"
              onClick={() => updateActiveLayer({ fontFamily: font.id })}
              className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeLayer.fontFamily === font.id
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {font.label}
            </button>
          ))}
        </div>
      </div>

      {/* Animation Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="block text-[11px] font-medium text-[#9E958B]">
            Animation
          </span>
          {activeLayer.animation !== 'none' && (
            <button
              type="button"
              onClick={onReplayAnimation}
              className="text-[11px] text-[#E59A4C] hover:underline whitespace-nowrap shrink-0"
            >
              Replay animation
            </button>
          )}
        </div>
        <div
          role="group"
          aria-label="Text layer animation"
          className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[#100E0D] p-1"
        >
          {CAPTION_ANIMATION_OPTIONS.map((anim) => (
            <button
              key={anim.id}
              type="button"
              onClick={() => {
                updateActiveLayer({ animation: anim.id as CaptionAnimation });
                onReplayAnimation();
              }}
              className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeLayer.animation === anim.id
                  ? 'bg-[#26221E] text-[#E59A4C]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {anim.label}
            </button>
          ))}
        </div>
      </div>

      {/* Size, Opacity, Scale & Rotation */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StudioSlider
          id="layer-font-size"
          label="Font Size"
          valueDisplay={`${activeLayer.fontSize}px`}
          min={14}
          max={64}
          step={1}
          value={activeLayer.fontSize}
          defaultValue={28}
          onChange={(v) => updateActiveLayer({ fontSize: v })}
        />

        <StudioSlider
          id="layer-opacity"
          label="Layer Opacity"
          valueDisplay={`${Math.round(activeLayer.opacity * 100)}%`}
          min={0.1}
          max={1}
          step={0.01}
          value={activeLayer.opacity}
          defaultValue={0.95}
          onChange={(v) => updateActiveLayer({ opacity: v })}
        />

        <StudioSlider
          id="layer-scale"
          label="Scale"
          valueDisplay={`${(activeLayer.scale ?? 1).toFixed(2)}x`}
          min={0.5}
          max={2.0}
          step={0.02}
          value={activeLayer.scale ?? 1}
          defaultValue={1}
          onChange={(v) => updateActiveLayer({ scale: v })}
        />

        <StudioSlider
          id="layer-rotation"
          label="Rotation"
          valueDisplay={`${Math.round(activeLayer.rotationDeg ?? 0)}°`}
          min={-45}
          max={45}
          step={1}
          value={activeLayer.rotationDeg ?? 0}
          defaultValue={0}
          onChange={(v) => updateActiveLayer({ rotationDeg: v })}
        />
      </div>

      {/* Text Layer Keyframes */}
      <div className="space-y-2 rounded-lg border border-white/8 bg-[#12100E] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F4EFEA]">
            <Diamond className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Text Keyframes (captures X, Y, Scale, Rot, Opacity)</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const t = Number(Math.max(0, currentPlayheadSec).toFixed(2));
                const existing = activeLayer.keyframes ?? [];
                const kf: LayerKeyframe = {
                  id: `tkf-${Date.now().toString(36)}`,
                  timeSec: t,
                  x: activeLayer.x,
                  y: activeLayer.y,
                  scale: activeLayer.scale ?? 1,
                  rotation: activeLayer.rotationDeg ?? 0,
                  opacity: activeLayer.opacity,
                  easing: defaultEasing,
                };
                const filtered = existing.filter((item) => Math.abs(item.timeSec - t) >= 0.08);
                updateActiveLayer({
                  keyframes: [...filtered, kf].sort((a, b) => a.timeSec - b.timeSec),
                });
              }}
              className="flex h-7 items-center gap-1 rounded-md border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-2.5 text-[11px] font-medium text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Save KF @ {currentPlayheadSec.toFixed(1)}s</span>
            </button>
            {(activeLayer.keyframes?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => updateActiveLayer({ keyframes: [] })}
                className="h-7 rounded-md border border-white/10 bg-[#0D0C0B] px-2 text-[10px] text-[#9E958B] hover:text-red-300"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Keyframe Easing Mode */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-[#9E958B]">Easing Curve</span>
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#0D0C0B] p-0.5">
            {KEYFRAME_EASING_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setDefaultEasing(opt.id);
                  if ((activeLayer.keyframes?.length ?? 0) > 0) {
                    updateActiveLayer({
                      keyframes: (activeLayer.keyframes ?? []).map((item) => ({
                        ...item,
                        easing: opt.id,
                      })),
                    });
                  }
                }}
                className={`h-6 rounded px-2 text-[10px] font-medium transition-colors whitespace-nowrap ${
                  defaultEasing === opt.id
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {(activeLayer.keyframes?.length ?? 0) > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {(activeLayer.keyframes ?? []).map((kf) => (
              <div
                key={kf.id}
                className="inline-flex items-center rounded-md border border-amber-400/40 bg-amber-500/12 text-[11px] font-mono-tabular text-amber-200"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSeek?.(kf.timeSec);
                    if (kf.easing) setDefaultEasing(kf.easing);
                    updateActiveLayer({
                      x: kf.x ?? activeLayer.x,
                      y: kf.y ?? activeLayer.y,
                      scale: kf.scale ?? 1,
                      rotationDeg: kf.rotation ?? 0,
                      opacity: kf.opacity ?? activeLayer.opacity,
                    });
                  }}
                  className="px-2 py-1 hover:text-white"
                >
                  ◆ {kf.timeSec.toFixed(1)}s
                </button>
                <button
                  type="button"
                  aria-label={`Remove text keyframe at ${kf.timeSec.toFixed(1)}s`}
                  onClick={() =>
                    updateActiveLayer({
                      keyframes: (activeLayer.keyframes ?? []).filter(
                        (item) => item.id !== kf.id
                      ),
                    })
                  }
                  className="pr-1.5 text-amber-300/70 hover:text-red-200"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Text Color Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#9E958B] whitespace-nowrap">
          Text Color
        </span>
        <div className="flex items-center gap-1.5">
          {TEXT_COLOR_SWATCHES.map((swatch) => {
            const active = activeLayer.color.toUpperCase() === swatch.hex;
            return (
              <button
                key={swatch.hex}
                type="button"
                aria-label={`Select ${swatch.label} text color`}
                onClick={() => updateActiveLayer({ color: swatch.hex })}
                className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 shrink-0 ${
                  active
                    ? 'border-[#E59A4C] ring-2 ring-[#E59A4C]/40'
                    : 'border-white/20'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
          <label className="relative flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#100E0D] px-2 text-[11px] font-mono-tabular text-[#F4EFEA] hover:border-[#E59A4C]/60">
            <span
              className="h-3.5 w-3.5 rounded-xs border border-white/25"
              style={{ backgroundColor: activeLayer.color }}
            />
            <span>{activeLayer.color.toUpperCase()}</span>
            <input
              type="color"
              aria-label="Custom text color picker"
              value={activeLayer.color}
              onChange={(e) => updateActiveLayer({ color: e.target.value })}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Box, Shadow & Outline Styling */}
      <div className="space-y-3 border-t border-white/8 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#9E958B]">
            Box &amp; Edge Style
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updateActiveLayer({ bgEnabled: !activeLayer.bgEnabled })}
              aria-pressed={activeLayer.bgEnabled}
              className={`h-7 rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeLayer.bgEnabled
                  ? 'border-[#E59A4C]/50 bg-[#E59A4C]/12 text-[#F4EFEA]'
                  : 'border-white/10 bg-[#12100E] text-[#9E958B]'
              }`}
            >
              Background Box
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveLayer({ shadowEnabled: !activeLayer.shadowEnabled })
              }
              aria-pressed={activeLayer.shadowEnabled}
              className={`h-7 rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeLayer.shadowEnabled
                  ? 'border-[#E59A4C]/50 bg-[#E59A4C]/12 text-[#F4EFEA]'
                  : 'border-white/10 bg-[#12100E] text-[#9E958B]'
              }`}
            >
              Shadow
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveLayer({ outlineEnabled: !activeLayer.outlineEnabled })
              }
              aria-pressed={activeLayer.outlineEnabled}
              className={`h-7 rounded-md border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeLayer.outlineEnabled
                  ? 'border-[#E59A4C]/50 bg-[#E59A4C]/12 text-[#F4EFEA]'
                  : 'border-white/10 bg-[#12100E] text-[#9E958B]'
              }`}
            >
              Outline
            </button>
          </div>
        </div>

        {activeLayer.bgEnabled && (
          <div className="grid grid-cols-1 gap-3 rounded-lg bg-[#100E0D] p-3 sm:grid-cols-2 sm:items-center">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#9E958B]">Box Color</span>
              <div className="flex items-center gap-1.5">
                {BG_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Select ${swatch.label} background box color`}
                    onClick={() => updateActiveLayer({ bgColor: swatch.hex })}
                    className={`h-5 w-5 rounded-full border shrink-0 ${
                      activeLayer.bgColor.toUpperCase() === swatch.hex
                        ? 'border-[#E59A4C] ring-2 ring-[#E59A4C]/40'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
                <label className="cursor-pointer rounded border border-white/12 px-1.5 py-0.5 text-[10px] font-mono-tabular text-[#F4EFEA]">
                  <span>Pick</span>
                  <input
                    type="color"
                    aria-label="Custom background box color"
                    value={activeLayer.bgColor}
                    onChange={(e) => updateActiveLayer({ bgColor: e.target.value })}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <StudioSlider
              id="layer-bg-opacity"
              label="Box Opacity"
              valueDisplay={`${Math.round(activeLayer.bgOpacity * 100)}%`}
              min={0.15}
              max={0.95}
              step={0.01}
              value={activeLayer.bgOpacity}
              defaultValue={0.65}
              onChange={(v) => updateActiveLayer({ bgOpacity: v })}
            />
          </div>
        )}

        {activeLayer.outlineEnabled && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#100E0D] px-3 py-2">
            <span className="text-[11px] text-[#9E958B]">Outline Color</span>
            <div className="flex items-center gap-1.5">
              {OUTLINE_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  aria-label={`Select ${swatch.label} outline color`}
                  onClick={() => updateActiveLayer({ outlineColor: swatch.hex })}
                  className={`h-5 w-5 rounded-full border shrink-0 ${
                    activeLayer.outlineColor.toUpperCase() === swatch.hex
                      ? 'border-[#E59A4C] ring-2 ring-[#E59A4C]/40'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
              <label className="cursor-pointer rounded border border-white/12 px-1.5 py-0.5 text-[10px] font-mono-tabular text-[#F4EFEA]">
                <span>Pick</span>
                <input
                  type="color"
                  aria-label="Custom outline color"
                  value={activeLayer.outlineColor}
                  onChange={(e) => updateActiveLayer({ outlineColor: e.target.value })}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Position Quick Snap & Free X / Y */}
      <div className="space-y-3 border-t border-white/8 pt-3.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[#9E958B] whitespace-nowrap">
            Quick Snap
          </span>
          <div
            role="group"
            aria-label="Text layer quick position"
            className="flex items-center gap-1 rounded-lg bg-[#100E0D] p-1"
          >
            {(
              [
                { id: 'top', y: 0.14 },
                { id: 'center', y: 0.5 },
                { id: 'bottom', y: 0.84 },
              ] as { id: CaptionPosition; y: number }[]
            ).map((preset) => {
              const isNearSnap =
                Math.abs(activeLayer.x - 0.5) < 0.04 &&
                Math.abs(activeLayer.y - preset.y) < 0.05;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateActiveLayer({ x: 0.5, y: preset.y })}
                  className={`h-7 rounded-md px-3 text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    isNearSnap
                      ? 'bg-[#26221E] text-[#E59A4C]'
                      : 'text-[#9E958B] hover:text-[#F4EFEA]'
                  }`}
                >
                  {preset.id}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StudioSlider
            id="layer-pos-x"
            label="Horizontal (X)"
            valueDisplay={`${Math.round(activeLayer.x * 100)}%`}
            min={0.06}
            max={0.94}
            step={0.01}
            value={activeLayer.x}
            defaultValue={0.5}
            onChange={(v) => updateActiveLayer({ x: v })}
          />

          <StudioSlider
            id="layer-pos-y"
            label="Vertical (Y)"
            valueDisplay={`${Math.round(activeLayer.y * 100)}%`}
            min={0.06}
            max={0.94}
            step={0.01}
            value={activeLayer.y}
            defaultValue={0.82}
            onChange={(v) => updateActiveLayer({ y: v })}
          />
        </div>

        <p className="text-[11px] text-[#7D756D]">
          Tap or drag any text layer directly on the preview frame to select and reposition it.
        </p>
      </div>
    </div>
  );
};
