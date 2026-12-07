import React from 'react';
import { Expand, ImagePlus, Ratio, RotateCcw } from 'lucide-react';
import { BUILTIN_SCENES } from '../../data/presets';
import {
  getCanvasDimensions,
  type CanvasFitMode,
  type ExportResolution,
  type VisualAspectRatio,
  type VisualStageState,
} from '../../types/studio';
import { StudioSlider } from '../StudioSlider';

interface MediaTabProps {
  stage: VisualStageState;
  exportResolution: ExportResolution;
  customScene: { label: string; src: string } | null;
  onSelectScene: (src: string, label: string) => void;
  onTriggerImageUpload: () => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
}

const ASPECT_OPTIONS: {
  id: VisualAspectRatio;
  label: string;
  hint: string;
}[] = [
  { id: '16:9', label: '16:9', hint: 'Widescreen' },
  { id: '9:16', label: '9:16', hint: 'Reels / Shorts' },
  { id: '1:1', label: '1:1', hint: 'Square' },
  { id: '4:5', label: '4:5', hint: 'Portrait Feed' },
];

const FIT_OPTIONS: {
  id: CanvasFitMode;
  label: string;
}[] = [
  { id: 'cover', label: 'Fill / Crop' },
  { id: 'contain-blur', label: 'Blur Fill' },
  { id: 'contain-dark', label: 'Dark Fit' },
];

export const MediaTab: React.FC<MediaTabProps> = ({
  stage,
  exportResolution,
  customScene,
  onSelectScene,
  onTriggerImageUpload,
  onChangeStage,
}) => {
  const dims = getCanvasDimensions(stage.aspectRatio, exportResolution);
  const hasFramingChanges =
    stage.canvasZoom !== 1 ||
    Math.abs(stage.canvasOffsetX) > 0.01 ||
    Math.abs(stage.canvasOffsetY) > 0.01;

  return (
    <div className="space-y-5">
      {/* Background Scene Picker */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#F4EFEA]">Background Scene</h2>
            <p className="mt-0.5 text-xs text-[#9E958B]">
              Pick a built-in scene or upload your own photo or artwork.
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerImageUpload}
            className="flex h-9 items-center gap-2 rounded-lg border border-[#E59A4C]/50 bg-[#E59A4C]/12 px-3 text-xs font-medium text-[#F4EFEA] transition-colors hover:bg-[#E59A4C]/20 focus-visible:outline-2 focus-visible:outline-[#E59A4C] whitespace-nowrap shrink-0"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Upload Image</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {BUILTIN_SCENES.map((scene) => {
            const selected = stage.imageSrc === scene.src;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onSelectScene(scene.src, scene.label)}
                className={`group relative overflow-hidden rounded-lg border text-left transition-all focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                  selected
                    ? 'border-[#E59A4C] ring-1 ring-[#E59A4C]/50'
                    : 'border-white/10 opacity-80 hover:border-white/25 hover:opacity-100'
                }`}
              >
                <div className="aspect-video w-full overflow-hidden bg-[#100E0D]">
                  <img
                    src={scene.src}
                    alt={scene.label}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="bg-[#12100E] px-2.5 py-1.5">
                  <span className="block truncate text-[11px] font-medium text-[#F4EFEA]">
                    {scene.label}
                  </span>
                </div>
              </button>
            );
          })}

          {customScene && (
            <button
              type="button"
              onClick={() => onSelectScene(customScene.src, customScene.label)}
              className={`group relative overflow-hidden rounded-lg border text-left transition-all focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                stage.imageSrc === customScene.src
                  ? 'border-[#E59A4C] ring-1 ring-[#E59A4C]/50'
                  : 'border-white/10 opacity-80 hover:border-white/25 hover:opacity-100'
              }`}
            >
              <div className="aspect-video w-full overflow-hidden bg-[#100E0D]">
                <img
                  src={customScene.src}
                  alt={customScene.label}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="bg-[#12100E] px-2.5 py-1.5">
                <span className="block truncate text-[11px] font-medium text-[#E59A4C]">
                  {customScene.label}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Aspect Ratio Selector */}
      <div className="space-y-3 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ratio className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#F4EFEA]">Aspect Ratio</h2>
          </div>
          <span className="text-xs font-mono-tabular text-[#9E958B]">
            {dims.width}×{dims.height} ({exportResolution})
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ASPECT_OPTIONS.map((opt) => {
            const active = stage.aspectRatio === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onChangeStage((prev) => ({ ...prev, aspectRatio: opt.id }))
                }
                className={`flex flex-col items-center justify-center rounded-lg border px-2.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                  active
                    ? 'border-[#E59A4C] bg-[#E59A4C]/12 text-[#F4EFEA]'
                    : 'border-white/10 bg-[#12100E] text-[#9E958B] hover:border-white/20 hover:text-[#F4EFEA]'
                }`}
              >
                <span className="text-xs font-mono-tabular font-semibold">
                  {opt.label}
                </span>
                <span className="mt-0.5 text-[10px] opacity-80 whitespace-nowrap">
                  {opt.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Canvas Fit, Zoom & Crop Pan */}
      <div className="space-y-3.5 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Expand className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#F4EFEA]">Canvas Fit &amp; Framing</h2>
          </div>

          {hasFramingChanges && (
            <button
              type="button"
              onClick={() =>
                onChangeStage((prev) => ({
                  ...prev,
                  canvasZoom: 1,
                  canvasOffsetX: 0,
                  canvasOffsetY: 0,
                }))
              }
              className="flex items-center gap-1 text-[11px] text-[#E59A4C] hover:underline whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset crop</span>
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Canvas background fit mode"
          className="grid grid-cols-3 gap-1 rounded-lg bg-[#100E0D] p-1"
        >
          {FIT_OPTIONS.map((fit) => {
            const active = stage.canvasFit === fit.id;
            return (
              <button
                key={fit.id}
                type="button"
                onClick={() =>
                  onChangeStage((prev) => ({ ...prev, canvasFit: fit.id }))
                }
                className={`h-8 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {fit.label}
              </button>
            );
          })}
        </div>

        <StudioSlider
          id="media-canvas-zoom"
          label="Canvas Zoom"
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
            id="media-pan-x"
            label="Crop Pan X"
            valueDisplay={`${Math.round(stage.canvasOffsetX * 100)}%`}
            min={-0.5}
            max={0.5}
            step={0.01}
            value={stage.canvasOffsetX}
            defaultValue={0}
            onChange={(v) =>
              onChangeStage((prev) => ({ ...prev, canvasOffsetX: v }))
            }
          />

          <StudioSlider
            id="media-pan-y"
            label="Crop Pan Y"
            valueDisplay={`${Math.round(stage.canvasOffsetY * 100)}%`}
            min={-0.5}
            max={0.5}
            step={0.01}
            value={stage.canvasOffsetY}
            defaultValue={0}
            onChange={(v) =>
              onChangeStage((prev) => ({ ...prev, canvasOffsetY: v }))
            }
          />
        </div>
      </div>
    </div>
  );
};
