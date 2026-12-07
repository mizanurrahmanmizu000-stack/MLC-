import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Lock,
  Mic,
  Plus,
  Power,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { PARAMETRIC_MODULE_META, type ParametricModuleMeta } from '../../engine/parametricEffects';
import {
  isProEffect,
  VIDEO_EFFECT_CATEGORIES,
  type AccountTier,
  type ColorFilterAssetItem,
  type CustomStudioPreset,
  type EffectCatalogItem,
  type EffectCategory,
  type EffectKind,
  type EffectLayer,
  type VideoEffectCategory,
  type VideoEffectPreset,
  type VisualMotionMode,
  type VisualStageState,
} from '../../types/studio';
import { OfflineAssetsNotice } from '../OfflineIndicator';
import { StudioSlider } from '../StudioSlider';

interface EffectsTabProps {
  stage: VisualStageState;
  initialCategory?: EffectCategory;
  accountTier?: AccountTier;
  onlineEffects: EffectCatalogItem[];
  onlineVideoEffects?: VideoEffectPreset[];
  onlineFilters: ColorFilterAssetItem[];
  assetsOnlineAvailable: boolean;
  assetsLoading: boolean;
  onRetryAssets: () => void;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
  onUnlockAudio?: () => void;
  customPresets?: CustomStudioPreset[];
  onSaveCustomPreset?: (name: string) => void;
  onApplyCustomPreset?: (preset: CustomStudioPreset) => void;
  onDeleteCustomPreset?: (id: string) => void;
}

const CATEGORY_TABS: {
  id: EffectCategory;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}[] = [
  { id: 'visual', label: 'Video FX', icon: Sparkles },
  { id: 'audio', label: 'Audio FX', icon: Volume2 },
  { id: 'voice', label: 'Voice', icon: Mic },
];

const CATEGORY_BADGE_STYLES: Record<
  EffectCategory,
  { label: string; badgeClass: string }
> = {
  audio: {
    label: 'Audio',
    badgeClass: 'border-[#E59A4C]/35 bg-[#E59A4C]/12 text-[#E59A4C]',
  },
  voice: {
    label: 'Voice',
    badgeClass: 'border-sky-400/35 bg-sky-400/12 text-sky-300',
  },
  visual: {
    label: 'Video',
    badgeClass: 'border-violet-400/35 bg-violet-400/12 text-violet-300',
  },
};

function formatParam2Value(
  kind: EffectKind,
  param2: number,
  intensity: number
): string {
  switch (kind) {
    case 'reverb':
      return `${(0.8 + param2 * 3.8).toFixed(1)} s`;
    case 'super-reverb':
      return `${(2.5 + param2 * 3.5).toFixed(1)} s`;
    case 'echo':
      return `${Math.round(120 + param2 * 580)} ms`;
    case 'lofi-warmth':
      return `${Math.round(param2 * 100)}%`;
    case 'bass-boost':
      return `${Math.round(65 + param2 * 105)} Hz`;
    case 'chorus':
      return `${(0.25 + param2 * 2.1).toFixed(2)} Hz`;
    case 'voice-deep': {
      const st = -(1.5 + param2 * 6.5) * intensity;
      return `${st.toFixed(1)} st`;
    }
    case 'voice-bright': {
      const st = (1.0 + param2 * 4.5) * intensity;
      return `+${st.toFixed(1)} st`;
    }
    case 'voice-chipmunk': {
      const st = (4.0 + param2 * 8.0) * intensity;
      return `+${st.toFixed(1)} st`;
    }
    case 'voice-robot':
      return `${Math.round(32 + param2 * 105)} Hz`;
    case 'voice-radio':
      return `${Math.round(param2 * 100)}%`;
    case 'vis-dust':
      return `${Math.round(param2 * 100)}%`;
    case 'vis-rain':
      return `${(0.45 + param2 * 1.45).toFixed(2)}x`;
    case 'vis-vignette':
      return `${Math.round(param2 * 100)}%`;
    case 'vis-vhs':
      return `${(0.4 + param2 * 1.7).toFixed(2)}x`;
    case 'vis-retro':
      return `${Math.round(param2 * 100)}%`;
    case 'vis-parametric':
      return `${(0.25 + param2 * 2.35).toFixed(2)}x`;
    default:
      return `${Math.round(param2 * 100)}%`;
  }
}

const PresetThumbnailArt: React.FC<{
  preset: VideoEffectPreset;
  isActive: boolean;
}> = React.memo(({ preset, isActive }) => {
  const [c1, c2] = preset.previewColors;
  const meta: ParametricModuleMeta = PARAMETRIC_MODULE_META[preset.moduleId];
  const iconType = meta?.iconType || 'grade';
  const angle = preset.params.angle || 32;

  return (
    <div
      className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#141210]"
      style={{
        backgroundImage: `radial-gradient(circle at 28% 25%, ${c1}55 0%, ${c2}30 48%, #100E0D 100%)`,
      }}
    >
      {/* Parametric motif overlay */}
      {iconType === 'slash' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
        >
          <div
            className="h-[135%] w-[2.5px] shadow-[0_0_8px_currentColor]"
            style={{
              backgroundColor: c1,
              color: c1,
              transform: `rotate(${angle}deg)`,
            }}
          />
        </div>
      )}

      {iconType === 'split' && (
        <div
          aria-hidden="true"
          className="absolute inset-1.5 grid grid-cols-2 grid-rows-2 gap-0.5 opacity-80"
        >
          <div className="rounded-[2px] border border-white/30 bg-white/10" />
          <div className="rounded-[2px] border border-white/25 bg-white/5" />
          <div className="rounded-[2px] border border-white/25 bg-white/5" />
          <div className="rounded-[2px] border border-white/30 bg-white/10" />
        </div>
      )}

      {iconType === 'glitch' && (
        <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-center gap-1 px-1.5">
          <div
            className="h-1.5 w-3/4 rounded-full opacity-90"
            style={{ backgroundColor: c1, transform: 'translateX(-2px)' }}
          />
          <div
            className="h-1 w-4/5 self-end rounded-full opacity-85"
            style={{ backgroundColor: c2, transform: 'translateX(2px)' }}
          />
          <div
            className="h-1.5 w-2/3 rounded-full opacity-80"
            style={{ backgroundColor: c1 }}
          />
        </div>
      )}

      {iconType === 'vhs' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-75"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 1px, transparent 1px, transparent 4px)',
          }}
        >
          <div
            className="mt-4 h-2 w-full opacity-55"
            style={{ backgroundColor: c1 }}
          />
        </div>
      )}

      {iconType === 'pixel' && (
        <div
          aria-hidden="true"
          className="absolute inset-2 grid grid-cols-3 grid-rows-3 gap-0.5 opacity-80"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
            <span
              key={cell}
              className="rounded-[1px]"
              style={{
                backgroundColor: cell % 2 === 0 ? c1 : c2,
                opacity: 0.35 + (cell % 3) * 0.22,
              }}
            />
          ))}
        </div>
      )}

      {iconType === 'zoom' && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-7 w-7 border-2 opacity-90"
            style={{
              borderColor: c1,
              transform: preset.moduleId === 'mod-cam-diamond' ? 'rotate(45deg)' : 'scale(1)',
              borderRadius: preset.moduleId === 'mod-cam-diamond' ? '3px' : '9999px',
            }}
          />
        </div>
      )}

      {iconType === 'shake' && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-7 w-7 rounded-md border border-dashed opacity-70"
            style={{ borderColor: c2, transform: 'translate(-3px, -2px)' }}
          />
          <div
            className="absolute h-7 w-7 rounded-md border-2 opacity-95"
            style={{ borderColor: c1, transform: 'translate(2px, 2px)' }}
          />
        </div>
      )}

      {iconType === 'spin' && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-8 w-8 rounded-full border-2 border-t-transparent"
            style={{ borderColor: c1, borderTopColor: 'transparent', transform: `rotate(${angle}deg)` }}
          />
        </div>
      )}

      {(iconType === 'blur' || iconType === 'bokeh') && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <span
            className="h-5 w-5 rounded-full blur-[2px] opacity-85"
            style={{ backgroundColor: c1, transform: 'translate(-5px, -3px)' }}
          />
          <span
            className="h-4 w-4 rounded-full blur-[1.5px] opacity-80"
            style={{ backgroundColor: c2, transform: 'translate(4px, 5px)' }}
          />
        </div>
      )}

      {(iconType === 'flare' || iconType === 'sparkle') && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <span
            className="h-1 w-10 rounded-full blur-[0.5px]"
            style={{ backgroundColor: c1 }}
          />
          <span
            className="absolute h-7 w-1 rounded-full blur-[0.5px]"
            style={{ backgroundColor: c2 }}
          />
        </div>
      )}

      {iconType === 'frame' && (
        <div aria-hidden="true" className="absolute inset-2 rounded border-2 opacity-85" style={{ borderColor: c1 }}>
          <span
            className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: c2 }}
          />
        </div>
      )}

      {iconType === 'grade' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-75"
          style={{
            background: `linear-gradient(${angle}deg, ${c1}88 0%, ${c2}77 100%)`,
          }}
        />
      )}

      {isActive && (
        <span className="absolute inset-0 rounded-lg ring-2 ring-[#E59A4C] bg-[#E59A4C]/12" />
      )}
    </div>
  );
});

export const EffectsTab: React.FC<EffectsTabProps> = ({
  stage,
  initialCategory,
  accountTier = 'normal',
  onlineEffects,
  onlineVideoEffects = [],
  onlineFilters,
  assetsOnlineAvailable,
  assetsLoading,
  onRetryAssets,
  onChangeStage,
  onUnlockAudio,
  customPresets = [],
  onSaveCustomPreset,
  onApplyCustomPreset,
  onDeleteCustomPreset,
}) => {
  const [activeCategory, setActiveCategory] = useState<EffectCategory>(
    initialCategory || 'visual'
  );
  const [activeVideoCategory, setActiveVideoCategory] =
    useState<VideoEffectCategory>('Trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [stackMode, setStackMode] = useState(false);
  const [visibleSearchLimit, setVisibleSearchLimit] = useState(84);
  const [showBaseControls, setShowBaseControls] = useState(false);
  const [proNotice, setProNotice] = useState<string | null>(null);
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [presetDraftName, setPresetDraftName] = useState('');

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (accountTier === 'premium') {
      setProNotice(null);
    }
  }, [accountTier]);

  useEffect(() => {
    setVisibleSearchLimit(84);
  }, [searchQuery, activeVideoCategory]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredVideoEffects = useMemo(() => {
    if (!assetsOnlineAvailable || onlineVideoEffects.length === 0) return [];
    if (normalizedQuery) {
      return onlineVideoEffects.filter(
        (preset) =>
          preset.name.toLowerCase().includes(normalizedQuery) ||
          preset.category.toLowerCase().includes(normalizedQuery) ||
          preset.description.toLowerCase().includes(normalizedQuery) ||
          preset.tags.some((tag) => tag.includes(normalizedQuery))
      );
    }
    return onlineVideoEffects.filter(
      (preset) => preset.category === activeVideoCategory
    );
  }, [
    assetsOnlineAvailable,
    onlineVideoEffects,
    normalizedQuery,
    activeVideoCategory,
  ]);

  const displayedVideoEffects = useMemo(() => {
    if (filteredVideoEffects.length <= visibleSearchLimit) {
      return filteredVideoEffects;
    }
    return filteredVideoEffects.slice(0, visibleSearchLimit);
  }, [filteredVideoEffects, visibleSearchLimit]);

  const catalogForAudioOrVoice = assetsOnlineAvailable
    ? onlineEffects.filter((item) => item.category === activeCategory)
    : [];

  const activeVisualLayer =
    stage.effectLayers.find(
      (l) => l.id === stage.activeEffectLayerId && l.category === 'visual'
    ) ||
    stage.effectLayers.find((l) => l.category === 'visual') ||
    null;

  const selectedLayer =
    stage.effectLayers.find((l) => l.id === stage.activeEffectLayerId) ||
    stage.effectLayers[0] ||
    null;

  const selectedCatalog = selectedLayer
    ? selectedLayer.kind === 'vis-parametric'
      ? {
          kind: 'vis-parametric' as EffectKind,
          category: 'visual' as EffectCategory,
          name: selectedLayer.name,
          description: `${selectedLayer.videoCategory || 'Video'} Parametric Effect`,
          defaultIntensity: selectedLayer.parametric?.intensity ?? 0.65,
          defaultParam2: selectedLayer.parametric?.speed ?? 0.5,
          defaultParam3: selectedLayer.parametric?.spread ?? 0.55,
          intensityLabel: 'Intensity',
          param2Label: 'Speed',
        }
      : onlineEffects.find((c) => c.kind === selectedLayer.kind) || {
          kind: selectedLayer.kind,
          category: selectedLayer.category,
          name: selectedLayer.name,
          description: 'Applied local project layer',
          defaultIntensity: 0.5,
          defaultParam2: 0.5,
          defaultParam3: 0.5,
          intensityLabel: 'Intensity',
          param2Label:
            selectedLayer.category === 'visual' ? 'Speed' : 'Depth / Rate',
          param3Label: selectedLayer.kind === 'echo' ? 'Feedback' : undefined,
        }
    : null;

  const handleClearVisualEffects = () => {
    setProNotice(null);
    onChangeStage((prev) => {
      const remaining = prev.effectLayers.filter((l) => l.category !== 'visual');
      return {
        ...prev,
        effectLayers: remaining,
        activeEffectLayerId:
          prev.activeEffectLayerId &&
          remaining.some((l) => l.id === prev.activeEffectLayerId)
            ? prev.activeEffectLayerId
            : remaining[0]?.id ?? null,
      };
    });
  };

  const handleSelectParametricPreset = (preset: VideoEffectPreset) => {
    const isPro = isProEffect('vis-parametric', preset.isPro);
    if (isPro && accountTier !== 'premium') {
      setProNotice(
        `"${preset.name}" PRO effect applied — available in preview; Premium required to export.`
      );
    } else {
      setProNotice(null);
    }

    const newId = `fx-${preset.id}-${Date.now().toString(36).slice(-4)}`;
    const nextLayer: EffectLayer = {
      id: newId,
      kind: 'vis-parametric',
      category: 'visual',
      name: preset.name,
      enabled: true,
      intensity: preset.params.intensity,
      param2: preset.params.speed,
      param3: preset.params.spread,
      presetId: preset.id,
      moduleId: preset.moduleId,
      videoCategory: preset.category,
      parametric: { ...preset.params },
      isPro: preset.isPro,
    };

    onChangeStage((prev) => {
      const existingSamePreset = prev.effectLayers.find(
        (l) => l.category === 'visual' && l.presetId === preset.id
      );
      if (existingSamePreset) {
        return {
          ...prev,
          activeEffectLayerId: existingSamePreset.id,
        };
      }

      if (!stackMode) {
        const targetId =
          prev.effectLayers.find(
            (l) => l.id === prev.activeEffectLayerId && l.category === 'visual'
          )?.id ||
          prev.effectLayers.find((l) => l.category === 'visual')?.id;

        if (targetId) {
          return {
            ...prev,
            effectLayers: prev.effectLayers.map((l) =>
              l.id === targetId ? nextLayer : l
            ),
            activeEffectLayerId: newId,
          };
        }
      }

      return {
        ...prev,
        effectLayers: [...prev.effectLayers, nextLayer],
        activeEffectLayerId: newId,
      };
    });
  };

  const handleAddLegacyEffect = (item: EffectCatalogItem) => {
    if (isProEffect(item.kind) && accountTier !== 'premium') {
      setProNotice(
        `"${item.name}" PRO effect applied — available in preview; Premium required to export.`
      );
    } else {
      setProNotice(null);
    }
    if (item.category !== 'visual') {
      onUnlockAudio?.();
    }
    const id = `fx-${item.kind}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 5)}`;
    const nextLayer: EffectLayer = {
      id,
      kind: item.kind,
      category: item.category,
      name: item.name,
      enabled: true,
      intensity: item.defaultIntensity,
      param2: item.defaultParam2,
      param3: item.defaultParam3,
    };
    onChangeStage((prev) => ({
      ...prev,
      effectLayers: [...prev.effectLayers, nextLayer],
      activeEffectLayerId: id,
    }));
  };

  const updateLayer = (layerId: string, patch: Partial<EffectLayer>) => {
    onChangeStage((prev) => ({
      ...prev,
      effectLayers: prev.effectLayers.map((l) =>
        l.id === layerId ? { ...l, ...patch } : l
      ),
    }));
  };

  const duplicateLayer = (layer: EffectLayer) => {
    if (layer.category !== 'visual') {
      onUnlockAudio?.();
    }
    const id = `fx-${layer.kind}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 5)}`;
    const copy: EffectLayer = {
      ...layer,
      id,
      parametric: layer.parametric ? { ...layer.parametric } : undefined,
    };
    onChangeStage((prev) => {
      const idx = prev.effectLayers.findIndex((l) => l.id === layer.id);
      const next = [...prev.effectLayers];
      next.splice(idx + 1, 0, copy);
      return {
        ...prev,
        effectLayers: next,
        activeEffectLayerId: id,
      };
    });
  };

  const moveLayer = (layerId: string, direction: -1 | 1) => {
    onChangeStage((prev) => {
      const idx = prev.effectLayers.findIndex((l) => l.id === layerId);
      const targetIdx = idx + direction;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.effectLayers.length) {
        return prev;
      }
      const next = [...prev.effectLayers];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, effectLayers: next };
    });
  };

  const removeLayer = (layerId: string) => {
    onChangeStage((prev) => {
      const remaining = prev.effectLayers.filter((l) => l.id !== layerId);
      const nextActive =
        prev.activeEffectLayerId === layerId
          ? remaining[0]?.id ?? null
          : prev.activeEffectLayerId;
      return {
        ...prev,
        effectLayers: remaining,
        activeEffectLayerId: nextActive,
      };
    });
  };

  const hasFilterAdjustments =
    Math.abs(stage.brightness - 1) > 0.01 ||
    Math.abs(stage.contrast - 1) > 0.01 ||
    Math.abs(stage.saturation - 1) > 0.01;

  const activeVisualCount = stage.effectLayers.filter(
    (l) => l.category === 'visual' && l.enabled
  ).length;

  return (
    <div className="space-y-4">
      {/* 1. Organized Effects Hub Browser */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#F4EFEA]">Effects Studio</h2>
            <p className="mt-0.5 text-[11px] text-[#9E958B]">
              {activeCategory === 'visual'
                ? `${onlineVideoEffects.length > 0 ? `${onlineVideoEffects.length}+` : '640+'} Video FX across 8 categories · Real-time timeline rendering`
                : 'Browse Audio FX and Voice Changer layers.'}
            </p>
          </div>
          {activeCategory === 'visual' && (
            <button
              type="button"
              onClick={() => setStackMode((s) => !s)}
              aria-pressed={stackMode}
              title="Switch between replacing the active effect or stacking multiple effects"
              className={`h-7 rounded-md border px-2 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                stackMode
                  ? 'border-[#E59A4C]/60 bg-[#E59A4C]/18 text-[#F7C893]'
                  : 'border-white/12 bg-[#141210] text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {stackMode ? 'Stack FX: On' : 'Single FX'}
            </button>
          )}
        </div>

        {/* Top Mode Tabs: Video FX | Audio FX | Voice */}
        <div
          role="tablist"
          aria-label="Effect modes"
          className="grid grid-cols-3 gap-1 rounded-lg bg-[#100E0D] p-1"
        >
          {CATEGORY_TABS.map((cat) => {
            const Icon = cat.icon;
            const active = activeCategory === cat.id;
            const activeCount = stage.effectLayers.filter(
              (l) => l.category === cat.id && l.enabled
            ).length;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`flex h-9 items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#26221E] text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{cat.label}</span>
                {activeCount > 0 && (
                  <span className="rounded-full bg-[#E59A4C]/20 px-1.5 py-0.2 text-[10px] font-mono-tabular text-[#E59A4C]">
                    {activeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom Presets Bar (Save & Apply Reusable Effect/Tone/Motion/Sound Presets) */}
        {onSaveCustomPreset && (
          <div className="rounded-lg border border-white/8 bg-[#12100E] px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Bookmark className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                <span className="text-[11px] font-semibold text-[#F4EFEA]">
                  My Presets ({customPresets.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPresetDraftName('');
                  setShowSavePresetForm((v) => !v);
                }}
                className="flex h-7 items-center gap-1 rounded-md border border-[#E59A4C]/45 bg-[#E59A4C]/12 px-2.5 text-[10px] font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/22 whitespace-nowrap"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{showSavePresetForm ? 'Cancel' : 'Save Current as Preset'}</span>
              </button>
            </div>

            {showSavePresetForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = presetDraftName.trim() || `MLC Preset ${customPresets.length + 1}`;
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
                  placeholder="Preset name (e.g. Neon Night Slow)"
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

        {/* Offline Guard or Library Browser */}
        {!assetsOnlineAvailable ? (
          assetsLoading ? (
            <div className="rounded-lg border border-white/8 bg-[#12100E] px-4 py-5 text-center text-xs text-[#9E958B]">
              Loading online Video FX, Audio FX &amp; Voice packs…
            </div>
          ) : (
            <OfflineAssetsNotice
              title="Online Effects Library"
              isLoading={assetsLoading}
              onRetry={onRetryAssets}
            />
          )
        ) : activeCategory === 'visual' ? (
          <div className="space-y-3">
            {/* Search Bar across all 600+ Video Effects */}
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#7D756D]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${onlineVideoEffects.length}+ effects & categories (Shake, Glitch, Blur…)`}
                aria-label="Search video effects"
                className="h-9 w-full rounded-lg border border-white/10 bg-[#100E0D] pl-8 pr-16 text-xs text-[#F4EFEA] placeholder:text-[#7D756D] focus:border-[#E59A4C] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear effect search"
                  className="absolute right-2 flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-medium text-[#9E958B] hover:text-[#F4EFEA]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>{filteredVideoEffects.length}</span>
                </button>
              ) : (
                <span className="pointer-events-none absolute right-2.5 text-[10px] font-mono-tabular text-[#7D756D]">
                  {onlineVideoEffects.length} FX
                </span>
              )}
            </div>

            {/* Horizontal 8 Video Effect Categories */}
            <div
              role="tablist"
              aria-label="Video effect categories"
              className="flex items-center gap-1 overflow-x-auto border-b border-white/8 pb-1 no-scrollbar"
            >
              {VIDEO_EFFECT_CATEGORIES.map((vCat) => {
                const isSelected = !normalizedQuery && activeVideoCategory === vCat;
                return (
                  <button
                    key={vCat}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSearchQuery('');
                      setActiveVideoCategory(vCat);
                    }}
                    className={`relative shrink-0 px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'text-[#E59A4C]'
                        : 'text-[#9E958B] hover:text-[#F4EFEA]'
                    }`}
                  >
                    <span>{vCat}</span>
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-1.5 -bottom-1 h-0.5 rounded-full bg-[#E59A4C]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {normalizedQuery && (
              <div className="flex items-center justify-between text-[11px] text-[#9E958B]">
                <span>
                  {filteredVideoEffects.length} match
                  {filteredVideoEffects.length === 1 ? '' : 'es'} across all 8 categories
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#E59A4C] hover:underline"
                >
                  Reset search
                </button>
              </div>
            )}

            {/* PRO Tier Notice */}
            {proNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-3 py-2 text-[11px] text-[#F4EFEA]"
              >
                <span>{proNotice}</span>
                <button
                  type="button"
                  onClick={() => setProNotice(null)}
                  className="text-[11px] font-semibold text-[#E59A4C] hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Real-time Intensity & Speed Sliders for Active Video FX */}
            {selectedLayer && selectedLayer.category === 'visual' && selectedCatalog && (
              <div className="rounded-lg border border-[#E59A4C]/35 bg-[#12100E] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Sparkles className="h-3.5 w-3.5 text-[#E59A4C] shrink-0" aria-hidden="true" />
                    <span className="truncate text-xs font-semibold text-[#F4EFEA]">
                      {selectedLayer.name}
                    </span>
                    {selectedLayer.videoCategory && (
                      <span className="rounded bg-white/8 px-1.5 py-0.5 text-[9px] text-[#9E958B]">
                        {selectedLayer.videoCategory}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLayer(selectedLayer.id)}
                    className="text-[10px] text-[#9E958B] hover:text-red-300 whitespace-nowrap"
                  >
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <StudioSlider
                    id={`vfx-int-${selectedLayer.id}`}
                    label="Intensity"
                    valueDisplay={`${Math.round(selectedLayer.intensity * 100)}%`}
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.intensity}
                    defaultValue={selectedCatalog.defaultIntensity}
                    onChange={(v) => updateLayer(selectedLayer.id, { intensity: v })}
                  />

                  <StudioSlider
                    id={`vfx-spd-${selectedLayer.id}`}
                    label="Speed"
                    valueDisplay={formatParam2Value(
                      selectedLayer.kind,
                      selectedLayer.param2,
                      selectedLayer.intensity
                    )}
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.param2}
                    defaultValue={selectedCatalog.defaultParam2}
                    onChange={(v) => updateLayer(selectedLayer.id, { param2: v })}
                  />
                </div>
              </div>
            )}

            {/* 4-Column Visual Effects Grid ("None" card first) */}
            <div className="max-h-[340px] overflow-y-auto pr-0.5">
              <div className="grid grid-cols-4 gap-2">
                {/* "None" Card First */}
                <button
                  type="button"
                  onClick={handleClearVisualEffects}
                  aria-label="None — Clear video effects"
                  className={`group flex flex-col items-center gap-1 rounded-lg p-1 text-center transition-colors ${
                    activeVisualCount === 0
                      ? 'bg-[#221D19]'
                      : 'hover:bg-[#181512]'
                  }`}
                >
                  <div
                    className={`relative flex aspect-square w-full items-center justify-center rounded-lg border bg-[#12100E] transition-colors ${
                      activeVisualCount === 0
                        ? 'border-[#E59A4C] ring-1 ring-[#E59A4C]/50'
                        : 'border-white/10 group-hover:border-white/25'
                    }`}
                  >
                    <Ban
                      className={`h-5 w-5 ${
                        activeVisualCount === 0 ? 'text-[#E59A4C]' : 'text-[#9E958B]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <span
                    className={`line-clamp-2 text-[10px] font-medium leading-tight ${
                      activeVisualCount === 0 ? 'text-[#E59A4C]' : 'text-[#D8D0C6]'
                    }`}
                  >
                    None
                  </span>
                </button>

                {/* Preset Tiles */}
                {displayedVideoEffects.map((preset) => {
                  const applied = stage.effectLayers.some(
                    (l) => l.category === 'visual' && l.presetId === preset.id
                  );
                  const isFocused = activeVisualLayer?.presetId === preset.id;
                  const proBadge = preset.isPro;
                  const lockedForNormal = proBadge && accountTier !== 'premium';

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectParametricPreset(preset)}
                      aria-label={`${preset.name}${proBadge ? ' PRO' : ''}`}
                      aria-pressed={applied}
                      className={`group relative flex flex-col items-center gap-1 rounded-lg p-1 text-center transition-colors ${
                        isFocused || applied ? 'bg-[#221D19]' : 'hover:bg-[#181512]'
                      }`}
                    >
                      <div className="relative w-full">
                        <PresetThumbnailArt
                          preset={preset}
                          isActive={isFocused || applied}
                        />

                        {proBadge && (
                          <span
                            className={`absolute right-1 top-1 flex items-center gap-0.5 rounded px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider shadow-sm ${
                              lockedForNormal
                                ? 'bg-[#110F0D]/88 text-[#E59A4C] border border-[#E59A4C]/45'
                                : 'bg-emerald-500/85 text-[#0D0C0B]'
                            }`}
                          >
                            {lockedForNormal ? (
                              <Lock className="h-2 w-2" aria-hidden="true" />
                            ) : (
                              <Check className="h-2 w-2" aria-hidden="true" />
                            )}
                            <span>PRO</span>
                          </span>
                        )}

                        {applied && !proBadge && (
                          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#E59A4C] text-[#0D0C0B]">
                            <Check className="h-2.5 w-2.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <span
                        className={`line-clamp-2 w-full text-[10px] font-medium leading-tight ${
                          isFocused || applied
                            ? 'text-[#E59A4C]'
                            : 'text-[#D8D0C6]'
                        }`}
                      >
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredVideoEffects.length === 0 && (
                <p className="py-5 text-center text-xs text-[#9E958B]">
                  No effects matched &ldquo;{searchQuery}&rdquo;. Try &ldquo;Shake&rdquo;, &ldquo;Glitch&rdquo;, &ldquo;Bokeh&rdquo;, or &ldquo;Glow&rdquo;.
                </p>
              )}

              {filteredVideoEffects.length > displayedVideoEffects.length && (
                <div className="pt-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleSearchLimit((n) => n + 100)}
                    className="rounded-lg border border-white/12 bg-[#141210] px-3 py-1.5 text-[11px] font-medium text-[#E59A4C] hover:border-[#E59A4C]/45"
                  >
                    Show more ({filteredVideoEffects.length - displayedVideoEffects.length} remaining)
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Audio FX & Voice Changer Catalog */
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {catalogForAudioOrVoice.map((item) => {
                const addedCount = stage.effectLayers.filter(
                  (l) => l.kind === item.kind
                ).length;
                const proLocked = isProEffect(item.kind);
                return (
                  <div
                    key={item.kind}
                    className="flex items-center justify-between gap-2.5 rounded-lg border border-white/8 bg-[#12100E] px-3 py-2.5 transition-colors hover:border-white/20"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-[#F4EFEA]">
                          {item.name}
                        </span>
                        {proLocked && (
                          <span className="rounded bg-[#E59A4C]/18 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#E59A4C] shrink-0">
                            {accountTier === 'premium' ? 'PRO · Unlocked' : 'PRO'}
                          </span>
                        )}
                        {addedCount > 0 && (
                          <span className="rounded bg-[#E59A4C]/18 px-1.5 py-0.5 text-[10px] font-mono-tabular text-[#E59A4C] shrink-0">
                            ×{addedCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#9E958B]">
                        {item.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddLegacyEffect(item)}
                      aria-label={`Add ${item.name} effect`}
                      className="flex h-8 items-center gap-1 rounded-md border border-[#E59A4C]/45 bg-[#E59A4C]/12 px-2.5 text-[11px] font-semibold text-[#E59A4C] transition-colors hover:bg-[#E59A4C]/22 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {proLocked && accountTier !== 'premium' ? 'Try PRO' : 'Add'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {proNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-3 py-2 text-[11px] text-[#F4EFEA]"
              >
                <span>{proNotice}</span>
                <button
                  type="button"
                  onClick={() => setProNotice(null)}
                  className="text-[11px] font-semibold text-[#E59A4C] hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Applied Effects / Layers Stack */}
      <div className="space-y-3 border-t border-white/8 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#E59A4C]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#F4EFEA]">
              Applied Effects ({stage.effectLayers.length})
            </h3>
          </div>

          {stage.effectLayers.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onChangeStage((prev) => ({
                  ...prev,
                  effectLayers: [],
                  activeEffectLayerId: null,
                }))
              }
              className="text-[11px] text-[#9E958B] transition-colors hover:text-red-300 whitespace-nowrap shrink-0"
            >
              Clear all
            </button>
          )}
        </div>

        {stage.effectLayers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/10 bg-[#12100E] px-3.5 py-3.5 text-center">
            <p className="text-xs text-[#9E958B]">
              No effect layers applied yet. Tap any Video FX tile above or add Audio / Voice layers to see them on your timeline.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="space-y-1.5">
              {stage.effectLayers.map((layer, index) => {
                const isSelected = selectedLayer?.id === layer.id;
                const badge = CATEGORY_BADGE_STYLES[layer.category];
                return (
                  <div
                    key={layer.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                      isSelected
                        ? 'border-[#E59A4C] bg-[#1E1A16]'
                        : 'border-white/8 bg-[#12100E] hover:border-white/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onChangeStage((prev) => ({
                          ...prev,
                          activeEffectLayerId: layer.id,
                        }))
                      }
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="text-[10px] font-mono-tabular text-[#7D756D] w-4 shrink-0">
                        {index + 1}.
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap shrink-0 ${badge.badgeClass}`}
                      >
                        {layer.videoCategory || badge.label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-xs font-medium ${
                            layer.enabled
                              ? 'text-[#F4EFEA]'
                              : 'text-[#7D756D] line-through'
                          }`}
                        >
                          {layer.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[#9E958B] shrink-0">
                        {layer.enabled
                          ? `${Math.round(layer.intensity * 100)}%`
                          : 'Off'}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`${layer.enabled ? 'Bypass' : 'Enable'} ${layer.name}`}
                        aria-pressed={layer.enabled}
                        onClick={() =>
                          updateLayer(layer.id, { enabled: !layer.enabled })
                        }
                        className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                          layer.enabled
                            ? 'border-[#E59A4C]/45 bg-[#E59A4C]/12 text-[#E59A4C]'
                            : 'border-white/10 bg-[#100E0D] text-[#7D756D]'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${layer.name}`}
                        onClick={() => removeLayer(layer.id)}
                        className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#100E0D] text-[#9E958B] transition-colors hover:border-red-500/40 hover:bg-red-500/12 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Adjustment Controls for Selected Audio/Voice Layer (Visual FX already inline above) */}
            {selectedLayer &&
              selectedLayer.category !== 'visual' &&
              selectedCatalog && (
                <div className="rounded-lg border border-[#E59A4C]/35 bg-[#12100E] p-3.5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-xs font-semibold text-[#F4EFEA]">
                        {selectedLayer.name}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                          CATEGORY_BADGE_STYLES[selectedLayer.category].badgeClass
                        }`}
                      >
                        {CATEGORY_BADGE_STYLES[selectedLayer.category].label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label="Move layer up"
                        disabled={
                          stage.effectLayers.findIndex(
                            (l) => l.id === selectedLayer.id
                          ) <= 0
                        }
                        onClick={() => moveLayer(selectedLayer.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#181512] text-[#9E958B] hover:text-[#F4EFEA] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move layer down"
                        disabled={
                          stage.effectLayers.findIndex(
                            (l) => l.id === selectedLayer.id
                          ) >=
                          stage.effectLayers.length - 1
                        }
                        onClick={() => moveLayer(selectedLayer.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-[#181512] text-[#9E958B] hover:text-[#F4EFEA] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate ${selectedLayer.name}`}
                        onClick={() => duplicateLayer(selectedLayer)}
                        className="flex h-7 items-center gap-1 rounded border border-white/10 bg-[#181512] px-2 text-[11px] text-[#9E958B] hover:text-[#F4EFEA] whitespace-nowrap"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Duplicate</span>
                      </button>
                    </div>
                  </div>

                  <StudioSlider
                    id={`layer-int-${selectedLayer.id}`}
                    label={selectedCatalog.intensityLabel}
                    valueDisplay={`${Math.round(selectedLayer.intensity * 100)}%`}
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.intensity}
                    defaultValue={selectedCatalog.defaultIntensity}
                    onChange={(v) =>
                      updateLayer(selectedLayer.id, { intensity: v })
                    }
                  />

                  <StudioSlider
                    id={`layer-p2-${selectedLayer.id}`}
                    label={selectedCatalog.param2Label}
                    valueDisplay={formatParam2Value(
                      selectedLayer.kind,
                      selectedLayer.param2,
                      selectedLayer.intensity
                    )}
                    min={0}
                    max={1}
                    step={0.01}
                    value={selectedLayer.param2}
                    defaultValue={selectedCatalog.defaultParam2}
                    onChange={(v) =>
                      updateLayer(selectedLayer.id, { param2: v })
                    }
                  />

                  {selectedCatalog.param3Label && (
                    <StudioSlider
                      id={`layer-p3-${selectedLayer.id}`}
                      label={selectedCatalog.param3Label}
                      valueDisplay={`${Math.round((selectedLayer.param3 ?? 0.5) * 100)}%`}
                      min={0}
                      max={1}
                      step={0.01}
                      value={selectedLayer.param3 ?? 0.5}
                      defaultValue={selectedCatalog.defaultParam3}
                      onChange={(v) =>
                        updateLayer(selectedLayer.id, { param3: v })
                      }
                    />
                  )}
                </div>
              )}
          </div>
        )}
      </div>

      {/* 3. Base Motion & Color Grade (Preserved Studio Controls, Compactly Collapsible) */}
      <div className="border-t border-white/8 pt-4">
        <button
          type="button"
          onClick={() => setShowBaseControls((v) => !v)}
          aria-expanded={showBaseControls}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#12100E] px-3.5 py-2.5 text-left transition-colors hover:border-white/20"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sliders
              className="h-4 w-4 text-[#E59A4C] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-xs font-semibold text-[#F4EFEA]">
                Camera Motion &amp; Color Grading
              </span>
              <span className="block truncate text-[11px] text-[#9E958B] capitalize">
                {stage.motionMode} · {stage.colorTone} tone ·{' '}
                {Math.round(stage.vignetteIntensity * 100)}% vignette
              </span>
            </div>
          </div>
          {showBaseControls ? (
            <ChevronUp
              className="h-4 w-4 text-[#9E958B] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className="h-4 w-4 text-[#9E958B] shrink-0"
              aria-hidden="true"
            />
          )}
        </button>

        {showBaseControls && (
          <div className="mt-3.5 space-y-5 rounded-lg border border-white/8 bg-[#12100E] p-3.5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#F4EFEA]">
                  Camera Motion
                </h4>
                <div
                  role="group"
                  aria-label="Camera motion mode"
                  className="flex items-center gap-1 rounded-lg bg-[#0D0C0B] p-1"
                >
                  {(['drift', 'zoom', 'pulse', 'static'] as VisualMotionMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          onChangeStage((prev) => ({
                            ...prev,
                            motionMode: mode,
                          }))
                        }
                        className={`h-7 rounded-md px-2.5 text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                          stage.motionMode === mode
                            ? 'bg-[#26221E] text-[#E59A4C]'
                            : 'text-[#9E958B] hover:text-[#F4EFEA]'
                        }`}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <StudioSlider
                  id="stage-motion-speed"
                  label="Motion Speed"
                  valueDisplay={
                    stage.motionMode === 'static'
                      ? 'Static'
                      : `${stage.motionSpeed.toFixed(2)}x`
                  }
                  min={0.25}
                  max={2.5}
                  step={0.05}
                  value={stage.motionSpeed}
                  defaultValue={1.0}
                  onChange={(v) =>
                    onChangeStage((prev) => ({ ...prev, motionSpeed: v }))
                  }
                />

                <StudioSlider
                  id="stage-motion-intensity"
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
                  onChange={(v) =>
                    onChangeStage((prev) => ({ ...prev, motionIntensity: v }))
                  }
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-white/8 pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#F4EFEA]">
                  Color Filters
                </h4>
                {assetsOnlineAvailable && (
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0D0C0B] p-1">
                    {onlineFilters.map((tone) => (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() =>
                          onChangeStage((prev) => ({
                            ...prev,
                            colorTone: tone.id,
                          }))
                        }
                        className={`h-7 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          stage.colorTone === tone.id
                            ? 'bg-[#26221E] text-[#E59A4C]'
                            : 'text-[#9E958B] hover:text-[#F4EFEA]'
                        }`}
                      >
                        {tone.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!assetsOnlineAvailable && (
                <OfflineAssetsNotice
                  title="Online Filter Pack"
                  isLoading={assetsLoading}
                  onRetry={onRetryAssets}
                  secondaryAction={
                    stage.colorTone !== 'neutral'
                      ? {
                          label: 'Reset to Natural',
                          onClick: () =>
                            onChangeStage((prev) => ({
                              ...prev,
                              colorTone: 'neutral',
                            })),
                        }
                      : undefined
                  }
                />
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <StudioSlider
                  id="stage-tone-strength"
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
                  onChange={(v) =>
                    onChangeStage((prev) => ({ ...prev, warmthGrade: v }))
                  }
                />

                <StudioSlider
                  id="stage-vignette"
                  label="Base Vignette"
                  valueDisplay={`${Math.round(stage.vignetteIntensity * 100)}%`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={stage.vignetteIntensity}
                  defaultValue={0.52}
                  onChange={(v) =>
                    onChangeStage((prev) => ({
                      ...prev,
                      vignetteIntensity: v,
                    }))
                  }
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-white/8 pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#F4EFEA]">
                  Tone Adjustments
                </h4>
                {hasFilterAdjustments && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStage((prev) => ({
                        ...prev,
                        brightness: 1,
                        contrast: 1,
                        saturation: 1,
                      }))
                    }
                    className="flex items-center gap-1 text-[11px] text-[#E59A4C] hover:underline whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StudioSlider
                  id="stage-brightness"
                  label="Brightness"
                  valueDisplay={`${Math.round(stage.brightness * 100)}%`}
                  min={0.6}
                  max={1.4}
                  step={0.02}
                  value={stage.brightness}
                  defaultValue={1}
                  onChange={(v) =>
                    onChangeStage((prev) => ({ ...prev, brightness: v }))
                  }
                />

                <StudioSlider
                  id="stage-contrast"
                  label="Contrast"
                  valueDisplay={`${Math.round(stage.contrast * 100)}%`}
                  min={0.7}
                  max={1.4}
                  step={0.02}
                  value={stage.contrast}
                  defaultValue={1}
                  onChange={(v) =>
                    onChangeStage((prev) => ({ ...prev, contrast: v }))
                  }
                />

                <StudioSlider
                  id="stage-saturation"
                  label="Saturation"
                  valueDisplay={`${Math.round(stage.saturation * 100)}%`}
                  min={0.2}
                  max={1.6}
                  step={0.02}
                  value={stage.saturation}
                  defaultValue={1}
                  onChange={(v) =>
                    onChangeStage((prev) => ({ ...prev, saturation: v }))
                  }
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
