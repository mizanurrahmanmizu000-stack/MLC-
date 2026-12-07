export type SpeedCurvePreset =
  | 'constant'
  | 'montage'
  | 'hero-dip'
  | 'bullet'
  | 'jump-cut'
  | 'flash-in'
  | 'flash-out';

export const SPEED_CURVE_PRESETS: {
  id: SpeedCurvePreset;
  label: string;
  description: string;
  proOnly?: boolean;
}[] = [
  { id: 'constant', label: 'Constant', description: 'Steady playback speed' },
  { id: 'montage', label: 'Montage', description: 'Slow start · fast mid · smooth out' },
  { id: 'hero-dip', label: 'Hero Dip', description: 'Fast entry · dramatic slow-mo dip', proOnly: true },
  { id: 'bullet', label: 'Bullet', description: 'Crisp cut into deep slow motion', proOnly: true },
  { id: 'jump-cut', label: 'Jump Cut', description: 'Rhythmic beat-synced speed steps', proOnly: true },
  { id: 'flash-in', label: 'Flash In', description: 'Fast burst easing to base tempo' },
  { id: 'flash-out', label: 'Flash Out', description: 'Smooth ramp up into clip outro', proOnly: true },
];

export function getDefaultSpeedCurvePoints(curve: SpeedCurvePreset | undefined): number[] {
  switch (curve) {
    case 'montage':
      return [0.72, 1.35, 1.32, 1.15, 0.8];
    case 'hero-dip':
      return [1.32, 0.82, 0.58, 0.82, 1.32];
    case 'bullet':
      return [1.18, 0.65, 0.45, 0.65, 1.18];
    case 'jump-cut':
      return [1.32, 0.76, 1.32, 0.76, 1.25];
    case 'flash-in':
      return [1.65, 1.35, 1.16, 1.04, 1.0];
    case 'flash-out':
      return [0.92, 0.96, 1.1, 1.32, 1.64];
    case 'constant':
    default:
      return [1, 1, 1, 1, 1];
  }
}

export function hasNonFlatSpeedCurve(
  curve?: SpeedCurvePreset,
  customPoints?: number[]
): boolean {
  if (customPoints && customPoints.length >= 2) {
    return customPoints.some((pt) => Math.abs((pt ?? 1) - 1) > 0.015);
  }
  return Boolean(curve && curve !== 'constant');
}

export function evaluateSpeedCurve(
  curve: SpeedCurvePreset | undefined,
  progressNorm: number,
  baseSpeed: number,
  customPoints?: number[]
): number {
  const p = Math.max(0, Math.min(1, progressNorm));
  if (customPoints && customPoints.length >= 2) {
    const segs = customPoints.length - 1;
    const scaled = p * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const localT = scaled - idx;
    // Smooth cosine blend between control points for silky speed ramps
    const smoothT = 0.5 - 0.5 * Math.cos(localT * Math.PI);
    const a = customPoints[idx] ?? 1;
    const b = customPoints[idx + 1] ?? 1;
    const mult = a + (b - a) * smoothT;
    return Math.max(0.25, Math.min(2.2, baseSpeed * mult));
  }
  let mult = 1;
  switch (curve) {
    case 'montage':
      mult = p < 0.28 ? 0.72 + (p / 0.28) * 0.68 : p < 0.72 ? 1.4 - ((p - 0.28) / 0.44) * 0.15 : 1.25 - ((p - 0.72) / 0.28) * 0.45;
      break;
    case 'hero-dip':
      mult = 1.32 - 0.74 * Math.sin(p * Math.PI);
      break;
    case 'bullet':
      mult = p > 0.25 && p < 0.75 ? 0.52 + 0.15 * Math.cos(((p - 0.5) / 0.25) * Math.PI) : 1.18;
      break;
    case 'jump-cut': {
      const step = Math.floor(p * 4);
      mult = step % 2 === 0 ? 1.32 : 0.76;
      break;
    }
    case 'flash-in':
      mult = 1 + 0.65 * Math.pow(1 - p, 2);
      break;
    case 'flash-out':
      mult = 0.92 + 0.72 * Math.pow(p, 2);
      break;
    case 'constant':
    default:
      mult = 1;
      break;
  }
  return Math.max(0.25, Math.min(2.2, baseSpeed * mult));
}

export interface AudioFxState {
  /** Playback speed multiplier (0.25 to 2.00) */
  speed: number;
  /** Preset speed ramp curve synced to timeline progress */
  speedCurve?: SpeedCurvePreset;
  /** Optional 5 editable normalized ramp points (0%, 25%, 50%, 75%, 100%) */
  speedCurvePoints?: number[];
  /** Pitch adjustment in semitones (-12 to +12) */
  pitchSemitones: number;
  /** When true, speed naturally shifts pitch like vinyl/tape; when false, pitch shifts independently */
  tapeLink: boolean;
  /** Convolution reverb wet mix (0 to 1) */
  reverbMix: number;
  /** Convolution reverb tail decay in seconds (0.6 to 6.0) */
  reverbDecay: number;
  /** Low-pass filter cutoff frequency in Hz (400 to 18000) */
  lowPassHz: number;
  /** Vinyl crackle layer gain (0 to 1) */
  vinylVolume: number;
  /** Rain ambience layer gain (0 to 1) */
  rainVolume: number;
  /** Master output gain (0 to 1.2) */
  masterVolume: number;
  /** Source audio trim start in seconds */
  trimStart: number;
  /** Source audio trim end in seconds (0 means full track duration) */
  trimEnd: number;
  /** Fade-in duration in seconds (0 to 5) */
  fadeInSec: number;
  /** Fade-out duration in seconds (0 to 5) */
  fadeOutSec: number;
  /** Vocal isolation focus intensity (0 to 1) */
  isolateVoice: number;
  /** Vocal presence & clarity enhancement (0 to 1) */
  enhanceVoice: number;
  /** Hum & hiss noise reduction strength (0 to 1) */
  reduceNoise: number;
}

export type DemoLoopId = 'midnight-rhodes' | 'rainy-piano' | 'cassette-guitar';

export interface DemoLoopOption {
  id: DemoLoopId;
  name: string;
  subtitle: string;
  durationSec: number;
}

export interface ColorFilterAssetItem {
  id: VisualColorTone;
  label: string;
  desc: string;
}

export interface StickerAssetItem {
  glyph: StickerGlyphId;
  label: string;
}

export interface AmbienceAssetItem {
  id: 'vinylVolume' | 'rainVolume';
  label: string;
  description: string;
}

export type VisualMotionMode = 'drift' | 'zoom' | 'pulse' | 'static';
export type VisualAspectRatio = '16:9' | '9:16' | '1:1' | '4:5';
export type CanvasFitMode = 'cover' | 'contain-blur' | 'contain-dark';
export type ExportResolution = '480p' | '720p' | '1080p' | '2k' | '4k';
export type ExportFps = 24 | 25 | 30 | 50 | 60;
export type ExportBitrateMbps = 5 | 10 | 20 | 50;
export type ExportMode = 'video' | 'gif';
export type ExportFormat = 'auto' | 'webm-vp9' | 'webm-vp8' | 'mp4';
export type ExportQualityTier = 'standard' | 'high' | 'studio';

export const EXPORT_RESOLUTION_STOPS: ExportResolution[] = ['480p', '720p', '1080p', '2k', '4k'];
export const EXPORT_FPS_STOPS: ExportFps[] = [24, 25, 30, 50];
export const EXPORT_BITRATE_STOPS: ExportBitrateMbps[] = [5, 10, 20, 50];
export type CaptionPosition = 'top' | 'center' | 'bottom';
export type WatermarkPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';
export type CaptionFontFamily =
  | 'editorial'
  | 'modern'
  | 'display'
  | 'bengali-sans'
  | 'bengali-serif'
  | 'mono';
export type CaptionAnimation = 'none' | 'fade' | 'slide-up' | 'typewriter' | 'float';
export type VisualColorTone = 'amber' | 'indigo' | 'sepia' | 'faded' | 'neutral';

export interface CaptionFontOption {
  id: CaptionFontFamily;
  label: string;
  primaryFamily: string;
  preloadFamily: string;
}

export const CAPTION_FONT_OPTIONS: CaptionFontOption[] = [
  {
    id: 'editorial',
    label: 'Editorial Serif',
    primaryFamily: '"Fraunces", "Noto Serif Bengali", Georgia, serif',
    preloadFamily: 'Fraunces',
  },
  {
    id: 'modern',
    label: 'Clean Sans',
    primaryFamily: '"Plus Jakarta Sans", "Hind Siliguri", sans-serif',
    preloadFamily: 'Plus Jakarta Sans',
  },
  {
    id: 'display',
    label: 'Lo-Fi Display',
    primaryFamily: '"Atma", "Plus Jakarta Sans", cursive, sans-serif',
    preloadFamily: 'Atma',
  },
  {
    id: 'bengali-sans',
    label: 'Bangla Sans',
    primaryFamily: '"Hind Siliguri", "Plus Jakarta Sans", sans-serif',
    preloadFamily: 'Hind Siliguri',
  },
  {
    id: 'bengali-serif',
    label: 'Bangla Serif',
    primaryFamily: '"Noto Serif Bengali", "Fraunces", Georgia, serif',
    preloadFamily: 'Noto Serif Bengali',
  },
  {
    id: 'mono',
    label: 'Tape Mono',
    primaryFamily: '"JetBrains Mono", "Hind Siliguri", monospace',
    preloadFamily: 'JetBrains Mono',
  },
];

export const CAPTION_ANIMATION_OPTIONS: { id: CaptionAnimation; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade In' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'float', label: 'Float / Pulse' },
];

export type KeyframeEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';

export const KEYFRAME_EASING_OPTIONS: { id: KeyframeEasing; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'ease-in', label: 'Ease In' },
  { id: 'ease-out', label: 'Ease Out' },
  { id: 'ease-in-out', label: 'Ease In-Out' },
];

export interface LayerKeyframe {
  id: string;
  timeSec: number;
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
  opacity?: number;
  easing?: KeyframeEasing;
}

function applyKeyframeEasing(rawT: number, easing: KeyframeEasing = 'ease-in-out'): number {
  const clamped = Math.max(0, Math.min(1, rawT));
  switch (easing) {
    case 'linear':
      return clamped;
    case 'ease-in':
      return clamped * clamped;
    case 'ease-out':
      return 1 - (1 - clamped) * (1 - clamped);
    case 'ease-in-out':
    default:
      return 0.5 - 0.5 * Math.cos(clamped * Math.PI);
  }
}

export function interpolateKeyframes(
  keyframes: LayerKeyframe[] | undefined,
  timeSec: number,
  defaults: {
    x: number;
    y: number;
    scale: number;
    rotation: number;
    opacity: number;
  }
): {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
} {
  if (!keyframes || keyframes.length === 0) return defaults;
  const sorted = [...keyframes].sort((a, b) => a.timeSec - b.timeSec);
  const valAt = (
    kf: LayerKeyframe,
    prop: 'x' | 'y' | 'scale' | 'rotation' | 'opacity'
  ): number => (typeof kf[prop] === 'number' ? (kf[prop] as number) : defaults[prop]);

  if (timeSec <= sorted[0].timeSec) {
    const first = sorted[0];
    return {
      x: valAt(first, 'x'),
      y: valAt(first, 'y'),
      scale: valAt(first, 'scale'),
      rotation: valAt(first, 'rotation'),
      opacity: valAt(first, 'opacity'),
    };
  }
  const last = sorted[sorted.length - 1];
  if (timeSec >= last.timeSec) {
    return {
      x: valAt(last, 'x'),
      y: valAt(last, 'y'),
      scale: valAt(last, 'scale'),
      rotation: valAt(last, 'rotation'),
      opacity: valAt(last, 'opacity'),
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (timeSec >= a.timeSec && timeSec <= b.timeSec) {
      const span = Math.max(0.001, b.timeSec - a.timeSec);
      const rawT = (timeSec - a.timeSec) / span;
      const t = applyKeyframeEasing(rawT, a.easing ?? b.easing ?? 'ease-in-out');
      return {
        x: valAt(a, 'x') + (valAt(b, 'x') - valAt(a, 'x')) * t,
        y: valAt(a, 'y') + (valAt(b, 'y') - valAt(a, 'y')) * t,
        scale: valAt(a, 'scale') + (valAt(b, 'scale') - valAt(a, 'scale')) * t,
        rotation: valAt(a, 'rotation') + (valAt(b, 'rotation') - valAt(a, 'rotation')) * t,
        opacity: valAt(a, 'opacity') + (valAt(b, 'opacity') - valAt(a, 'opacity')) * t,
      };
    }
  }
  return defaults;
}

export interface TextLayer {
  id: string;
  label: string;
  text: string;
  visible: boolean;
  fontFamily: CaptionFontFamily;
  fontSize: number; // 14 to 64
  color: string;
  opacity: number; // 0.1 to 1
  bgEnabled: boolean;
  bgColor: string;
  bgOpacity: number; // 0.1 to 0.95
  shadowEnabled: boolean;
  outlineEnabled: boolean;
  outlineColor: string;
  animation: CaptionAnimation;
  x: number; // 0.06 to 0.94
  y: number; // 0.06 to 0.94
  scale?: number; // 0.5 to 2.0
  rotationDeg?: number; // -45 to 45
  keyframes?: LayerKeyframe[];
}

export type StickerGlyphId =
  | 'cassette'
  | 'vinyl'
  | 'headphones'
  | 'moon'
  | 'coffee'
  | 'rain'
  | 'sparkle'
  | 'heart'
  | 'music'
  | 'lofi-badge';

export interface StickerLayer {
  id: string;
  glyph: StickerGlyphId;
  label: string;
  visible: boolean;
  size: number; // 28 to 110
  opacity: number; // 0.2 to 1
  rotationDeg: number; // -45 to 45
  color: string;
  x: number; // 0.08 to 0.92
  y: number; // 0.08 to 0.92
}

export interface CaptionCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export type CaptionStylePreset = 'lofi-bar' | 'amber-pill' | 'classic-sub';

export type ClipTransitionType = 'none' | 'fade' | 'dissolve' | 'slide' | 'zoom' | 'glitch';

export const CLIP_TRANSITION_OPTIONS: {
  id: ClipTransitionType;
  label: string;
  proOnly?: boolean;
}[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'slide', label: 'Slide', proOnly: true },
  { id: 'zoom', label: 'Zoom', proOnly: true },
  { id: 'glitch', label: 'Glitch', proOnly: true },
];

export interface VideoClip {
  id: string;
  label: string;
  imageSrc: string;
  durationSec: number;
  transitionOut?: ClipTransitionType;
  transitionDurationSec?: number;
  speed?: number; // 0.25 to 2.0 per-clip visual rate multiplier
  isFreezeFrame?: boolean;
  reversed?: boolean;
  keyframes?: LayerKeyframe[];
}

export type OverlayBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light';

export type OverlayMaskShape = 'none' | 'linear' | 'circle' | 'rectangle';

export interface OverlayMaskConfig {
  shape: OverlayMaskShape;
  feather: number; // 0 to 1
  size: number; // 0.25 to 1
  angleDeg: number; // -180 to 180 (for linear)
  invert?: boolean;
}

export interface OverlayLayerState {
  enabled: boolean;
  label: string;
  imageSrc: string;
  opacity: number; // 0.1 to 1
  scale: number; // 0.2 to 1
  x: number; // 0.1 to 0.9
  y: number; // 0.1 to 0.9
  rotationDeg?: number; // -45 to 45
  blendMode: OverlayBlendMode;
  mask?: OverlayMaskConfig;
  keyframes?: LayerKeyframe[];
}

export type RemoveBgMode = 'edge-fade' | 'luma-key';
export type BgFillType = 'dark' | 'amber-glow' | 'custom-color' | 'blur-scene';

export interface VideoExportConfig {
  mode?: ExportMode;
  fastExport?: boolean;
  resolution: ExportResolution;
  fps: ExportFps;
  bitrateMbps?: ExportBitrateMbps;
  format: ExportFormat;
  quality: ExportQualityTier;
  clipLength: '15' | '30' | 'full';
}

export function getCanvasDimensions(
  aspectRatio: VisualAspectRatio,
  resolution: ExportResolution
): { width: number; height: number } {
  const dimensionsByRes: Record<ExportResolution, { shortSide: number; longSide: number }> = {
    '480p': { shortSide: 480, longSide: 854 },
    '720p': { shortSide: 720, longSide: 1280 },
    '1080p': { shortSide: 1080, longSide: 1920 },
    '2k': { shortSide: 1440, longSide: 2560 },
    '4k': { shortSide: 2160, longSide: 3840 },
  };
  const { shortSide, longSide } = dimensionsByRes[resolution] || dimensionsByRes['720p'];

  switch (aspectRatio) {
    case '9:16':
      return { width: shortSide, height: longSide };
    case '4:5':
      return { width: shortSide, height: Math.round((shortSide * 1.25) / 2) * 2 };
    case '1:1':
      return { width: shortSide, height: shortSide };
    case '16:9':
    default:
      return { width: longSide, height: shortSide };
  }
}

export type EffectCategory = 'audio' | 'voice' | 'visual';

export type VideoEffectCategory =
  | 'Trending'
  | 'Classic'
  | 'Blur'
  | 'Glitch'
  | 'Light'
  | 'Split'
  | 'Shake'
  | 'Artistic';

export const VIDEO_EFFECT_CATEGORIES: readonly VideoEffectCategory[] = [
  'Trending',
  'Classic',
  'Blur',
  'Glitch',
  'Light',
  'Split',
  'Shake',
  'Artistic',
] as const;

export type ParametricModuleId =
  | 'mod-shake-camera'
  | 'mod-shake-jitter'
  | 'mod-shake-pendulum'
  | 'mod-shake-pulse'
  | 'mod-shake-bounce'
  | 'mod-cam-zoom-pulse'
  | 'mod-cam-diamond'
  | 'mod-cam-spin'
  | 'mod-cam-pan-whip'
  | 'mod-cam-dolly-skew'
  | 'mod-blur-gaussian'
  | 'mod-blur-motion'
  | 'mod-blur-radial'
  | 'mod-blur-bokeh'
  | 'mod-blur-tiltshift'
  | 'mod-glitch-rgb'
  | 'mod-glitch-slice'
  | 'mod-glitch-vhs'
  | 'mod-glitch-pixel'
  | 'mod-glitch-wave'
  | 'mod-glitch-negative'
  | 'mod-light-leak'
  | 'mod-light-flare'
  | 'mod-light-glow'
  | 'mod-light-sparkle'
  | 'mod-light-particles'
  | 'mod-light-strobe'
  | 'mod-split-grid'
  | 'mod-split-slash'
  | 'mod-split-mirror'
  | 'mod-split-frame'
  | 'mod-split-pip'
  | 'mod-grade-cine'
  | 'mod-grade-retro'
  | 'mod-grade-duotone'
  | 'mod-grade-vignette';

export interface ParametricEffectParams {
  intensity: number;
  speed: number;
  angle: number;
  scale: number;
  spread: number;
  color: string;
  color2?: string;
  blendMode: GlobalCompositeOperation;
  variant?: number;
}

export interface VideoEffectPreset {
  id: string;
  name: string;
  category: VideoEffectCategory;
  moduleId: ParametricModuleId;
  isPro: boolean;
  tags: string[];
  description: string;
  params: ParametricEffectParams;
  previewColors: [string, string];
}

export type EffectKind =
  | 'reverb'
  | 'super-reverb'
  | 'echo'
  | 'lofi-warmth'
  | 'bass-boost'
  | 'chorus'
  | 'voice-deep'
  | 'voice-bright'
  | 'voice-chipmunk'
  | 'voice-robot'
  | 'voice-radio'
  | 'vis-dust'
  | 'vis-rain'
  | 'vis-vignette'
  | 'vis-vhs'
  | 'vis-retro'
  | 'vis-parametric';

export interface EffectLayer {
  id: string;
  kind: EffectKind;
  category: EffectCategory;
  name: string;
  enabled: boolean;
  /** Primary intensity / wet-dry mix (0 to 1) */
  intensity: number;
  /** Secondary parameter normalized (0 to 1): decay, time, pitch depth, speed, etc. */
  param2: number;
  /** Tertiary parameter normalized (0 to 1): feedback, crackle, warmth, etc. */
  param3: number;
  /** Optional parametric video effect fields */
  presetId?: string;
  moduleId?: ParametricModuleId;
  videoCategory?: VideoEffectCategory;
  parametric?: ParametricEffectParams;
  isPro?: boolean;
}

export interface EffectCatalogItem {
  kind: EffectKind;
  category: EffectCategory;
  name: string;
  description: string;
  defaultIntensity: number;
  defaultParam2: number;
  defaultParam3: number;
  intensityLabel: string;
  param2Label: string;
  param3Label?: string;
}

export interface VisualStageState {
  imageSrc: string;
  imageLabel: string;
  videoClips: VideoClip[];
  activeVideoClipId: string;
  aspectRatio: VisualAspectRatio;
  canvasFit: CanvasFitMode;
  canvasZoom: number; // 1.0 to 2.0
  canvasOffsetX: number; // -0.5 to 0.5
  canvasOffsetY: number; // -0.5 to 0.5
  motionMode: VisualMotionMode;
  motionIntensity: number; // 0 to 1
  motionSpeed: number; // 0.25 to 2.5
  warmthGrade: number; // 0 to 1
  colorTone: VisualColorTone;
  brightness: number; // 0.6 to 1.4
  contrast: number; // 0.7 to 1.4
  saturation: number; // 0.2 to 1.6
  exposure?: number; // -1 to 1
  sharpen?: number; // 0 to 1
  temperature?: number; // -1 (cool) to 1 (warm)
  hueDeg?: number; // -180 to 180 (HSL Hue shift)
  vignetteIntensity: number; // 0 to 1
  retouchIntensity: number; // 0 to 1 (soft halation & skin glow)
  removeBgEnabled: boolean;
  removeBgMode: RemoveBgMode;
  bgFillType: BgFillType;
  bgFillColor: string;
  overlay: OverlayLayerState;
  filmGrain: boolean;
  filmDustIntensity: number; // 0 to 1
  rainOverlay: boolean;
  rainIntensity: number; // 0 to 1
  showWatermark: boolean;
  watermarkPosition: WatermarkPosition;
  textLayers: TextLayer[];
  activeTextLayerId: string;
  stickerLayers: StickerLayer[];
  activeStickerLayerId: string | null;
  captionsEnabled: boolean;
  captionStyle: CaptionStylePreset;
  captions: CaptionCue[];
  transcriptText: string;
  effectLayers: EffectLayer[];
  activeEffectLayerId: string | null;
}

export type RootToolTabId =
  | 'edit'
  | 'audio'
  | 'text'
  | 'effect'
  | 'caption'
  | 'filter'
  | 'adjust'
  | 'sticker'
  | 'transcript'
  | 'aspect-ratio'
  | 'background';

export type AudioLayerToolId =
  | 'record'
  | 'speed'
  | 'volume'
  | 'duplicate'
  | 'delete'
  | 'beats'
  | 'fade'
  | 'isolate-voice'
  | 'audio-effect'
  | 'enhance-voice'
  | 'reduce-noise'
  | 'transcript';

export type VideoLayerToolId =
  | 'animation'
  | 'effect'
  | 'split'
  | 'delete'
  | 'crop'
  | 'duplicate'
  | 'replace'
  | 'overlay'
  | 'adjust'
  | 'filter'
  | 'retouch'
  | 'video-quality'
  | 'remove-background'
  | 'change-background';

export type TimelineLayerFocus = 'root' | 'video' | 'audio';

export interface SceneOption {
  id: string;
  label: string;
  src: string;
}

export interface StudioPreset {
  id: string;
  name: string;
  description: string;
  fx: Omit<
    AudioFxState,
    | 'trimStart'
    | 'trimEnd'
    | 'fadeInSec'
    | 'fadeOutSec'
    | 'isolateVoice'
    | 'enhanceVoice'
    | 'reduceNoise'
  >;
  sceneId: string;
  motionMode: VisualMotionMode;
  warmthGrade: number;
  colorTone: VisualColorTone;
  filmGrain: boolean;
  rainOverlay: boolean;
}

export interface AudioTrackMeta {
  name: string;
  duration: number;
  sampleRate: number;
  channels: number;
  isDemo: boolean;
  demoId?: DemoLoopId;
}

export type HomeNavTabId = 'edit' | 'templates' | 'projects' | 'inbox' | 'me';

export type ProjectSourceTag = 'video' | 'photo' | 'template' | 'camera';
export type ProjectStorageSection = 'local' | 'generated' | 'spaces' | 'gallery';

export interface SavedStudioProject {
  id: string;
  title: string;
  updatedAt: number;
  trackName: string;
  demoId?: DemoLoopId;
  durationSec?: number;
  fileSizeBytes?: number;
  sourceTag?: ProjectSourceTag;
  storageSection?: ProjectStorageSection;
  thumbnailSrc?: string;
  lastPlayheadSec?: number;
  stage: VisualStageState;
  fx: AudioFxState;
  exportConfig: VideoExportConfig;
}

export interface TrashedStudioProject extends SavedStudioProject {
  deletedAt: number;
}

export interface InboxNotification {
  id: string;
  kind: 'export' | 'update' | 'tip';
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
}

export interface UserStudioPreferences {
  displayName: string;
  channelHandle: string;
  defaultWatermark: boolean;
  defaultAspectRatio: VisualAspectRatio;
  defaultResolution: ExportResolution;
  defaultFps: ExportFps;
  autoSaveDrafts: boolean;
}

export interface VideoTemplatePreset {
  id: string;
  title: string;
  subtitle: string;
  aspectRatio: VisualAspectRatio;
  loopId: DemoLoopId;
  presetId: string;
  sceneId: string;
  tags: string;
  defaultHeadline: string;
  defaultSubtitle: string;
  rainOverlay: boolean;
  filmGrain: boolean;
  effectKinds: EffectKind[];
}

export const VIDEO_TEMPLATE_PRESETS: VideoTemplatePreset[] = [
  {
    id: 'tpl-midnight-reel',
    title: 'Midnight Balcony Reel',
    subtitle: 'Slowed Rhodes · Warm Amber · Vertical Reel',
    aspectRatio: '9:16',
    loopId: 'midnight-rhodes',
    presetId: 'dreamy-slowed',
    sceneId: 'balcony',
    tags: '9:16 · 0.82x Slowed · Film Dust',
    defaultHeadline: 'Midnight Rhodes',
    defaultSubtitle: 'Slowed + Reverb Session',
    rainOverlay: false,
    filmGrain: true,
    effectKinds: ['reverb', 'vis-dust'],
  },
  {
    id: 'tpl-rainy-window',
    title: 'Rainy Study Loop',
    subtitle: 'Felt Piano · Window Rain · Cinema 16:9',
    aspectRatio: '16:9',
    loopId: 'rainy-piano',
    presetId: 'late-night-rain',
    sceneId: 'rainy-study',
    tags: '16:9 · 0.78x Slowed · Visual Rain',
    defaultHeadline: 'Rainy Window',
    defaultSubtitle: 'Late Night Upright Piano',
    rainOverlay: true,
    filmGrain: true,
    effectKinds: ['super-reverb', 'vis-rain'],
  },
  {
    id: 'tpl-cassette-square',
    title: 'Cassette Corner Cover',
    subtitle: 'Warm Tape Guitar · Vinyl Dust · Square 1:1',
    aspectRatio: '1:1',
    loopId: 'cassette-guitar',
    presetId: 'warm-tape',
    sceneId: 'warm-tape',
    tags: '1:1 · 0.90x Warm Tape · Retro Tone',
    defaultHeadline: 'Cassette Dreams',
    defaultSubtitle: 'Analog Tape Mix',
    rainOverlay: false,
    filmGrain: true,
    effectKinds: ['lofi-warmth', 'vis-retro'],
  },
  {
    id: 'tpl-bangla-lyric',
    title: 'Bangla Lyric Card',
    subtitle: 'Bilingual Serif Type · Portrait 4:5 · Soft Reverb',
    aspectRatio: '4:5',
    loopId: 'rainy-piano',
    presetId: 'dreamy-slowed',
    sceneId: 'balcony',
    tags: '4:5 · Bangla Serif · Vignette',
    defaultHeadline: 'রাতের শহর',
    defaultSubtitle: 'MLC Acoustic Session',
    rainOverlay: false,
    filmGrain: true,
    effectKinds: ['reverb', 'vis-vignette'],
  },
  {
    id: 'tpl-vhs-night',
    title: 'Late Tape Echoes',
    subtitle: 'VHS Scanlines · Deep Echo · Vertical 9:16',
    aspectRatio: '9:16',
    loopId: 'cassette-guitar',
    presetId: 'warm-tape',
    sceneId: 'rainy-study',
    tags: '9:16 · Echo Delay · VHS Drift',
    defaultHeadline: 'Night Echoes',
    defaultSubtitle: 'Tape Session 05',
    rainOverlay: true,
    filmGrain: true,
    effectKinds: ['echo', 'vis-vhs'],
  },
];

export type TemplateCategory =
  | 'Slowed + Reverb'
  | 'Lo-Fi Chill'
  | 'Rain & Night'
  | 'Bangla Lyrics'
  | 'Voice FX'
  | 'Retro VHS';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Slowed + Reverb',
  'Lo-Fi Chill',
  'Rain & Night',
  'Bangla Lyrics',
  'Voice FX',
  'Retro VHS',
];

export type AccountTier = 'normal' | 'premium';

export const NORMAL_WATERMARK_FREE_MAX_SEC = 60;

export const APPROVED_PREMIUM_GMAILS: readonly string[] = [
  'mdmahaburrahman085@gmail.com',
  'mizanurrahmanmizu000@gmail.com',
  'mizanurrahmanmizu000@gmail.com@gmail.com',
  'mdmahaburrahmankhan5@gmail.com',
];

const APPROVED_PREMIUM_GMAIL_SET: ReadonlySet<string> = new Set(
  APPROVED_PREMIUM_GMAILS.map((addr) => addr.trim().toLowerCase())
);

export function getAccountTier(email?: string | null): AccountTier {
  if (!email) return 'normal';
  const normalized = email.trim().toLowerCase();
  return APPROVED_PREMIUM_GMAIL_SET.has(normalized) ? 'premium' : 'normal';
}

export const PRO_EFFECT_KINDS: ReadonlySet<EffectKind> = new Set<EffectKind>([
  'super-reverb',
  'chorus',
  'voice-chipmunk',
  'voice-robot',
  'voice-radio',
  'vis-rain',
  'vis-vhs',
]);

export const PRO_TRANSITION_TYPES: ReadonlySet<ClipTransitionType> = new Set<ClipTransitionType>([
  'slide',
  'zoom',
  'glitch',
]);

export const PRO_SPEED_CURVES: ReadonlySet<SpeedCurvePreset> = new Set<SpeedCurvePreset>([
  'hero-dip',
  'bullet',
  'jump-cut',
  'flash-out',
]);

export const PRO_EXPORT_RESOLUTIONS: ReadonlySet<ExportResolution> = new Set<ExportResolution>([
  '2k',
  '4k',
]);

export function isProEffect(kind: EffectKind, presetPro?: boolean): boolean {
  if (typeof presetPro === 'boolean') return presetPro;
  return PRO_EFFECT_KINDS.has(kind);
}

export function isProTransition(type: ClipTransitionType): boolean {
  return PRO_TRANSITION_TYPES.has(type);
}

export function isProSpeedCurve(curve: SpeedCurvePreset): boolean {
  return PRO_SPEED_CURVES.has(curve);
}

export function isProResolution(res: ExportResolution): boolean {
  return PRO_EXPORT_RESOLUTIONS.has(res);
}

export interface ActiveProItem {
  id: string;
  kind: 'effect' | 'transition' | 'speed-curve' | 'resolution';
  label: string;
  detail: string;
}

export function collectActiveProItems(
  stage: VisualStageState,
  fx: AudioFxState,
  exportConfig: VideoExportConfig
): ActiveProItem[] {
  const items: ActiveProItem[] = [];

  for (const layer of stage.effectLayers || []) {
    if (!layer.enabled) continue;
    if (isProEffect(layer.kind, layer.isPro)) {
      const detail =
        layer.kind === 'vis-parametric'
          ? `${layer.videoCategory || 'Video'} FX`
          : layer.category === 'audio'
            ? 'Audio FX'
            : layer.category === 'voice'
              ? 'Voice FX'
              : 'Visual FX';
      items.push({
        id: `pro-fx-${layer.id}`,
        kind: 'effect',
        label: layer.name,
        detail,
      });
    }
  }

  for (const clip of stage.videoClips || []) {
    if (clip.transitionOut && isProTransition(clip.transitionOut)) {
      items.push({
        id: `pro-tr-${clip.id}`,
        kind: 'transition',
        label: `${clip.transitionOut.charAt(0).toUpperCase()}${clip.transitionOut.slice(1)} Transition`,
        detail: `Clip "${clip.label}"`,
      });
    }
  }

  if (fx.speedCurve && isProSpeedCurve(fx.speedCurve)) {
    const matched = SPEED_CURVE_PRESETS.find((c) => c.id === fx.speedCurve);
    items.push({
      id: `pro-curve-${fx.speedCurve}`,
      kind: 'speed-curve',
      label: `${matched?.label || fx.speedCurve} Speed Curve`,
      detail: 'Audio Speed Ramp',
    });
  }

  if (isProResolution(exportConfig.resolution)) {
    items.push({
      id: `pro-res-${exportConfig.resolution}`,
      kind: 'resolution',
      label: `${exportConfig.resolution.toUpperCase()} Export Resolution`,
      detail: 'Normal max is 1080p',
    });
  }

  return items;
}

export function stripProFeaturesFromStageAndConfig(
  stage: VisualStageState,
  fx: AudioFxState,
  exportConfig: VideoExportConfig
): {
  nextStage: VisualStageState;
  nextFx: AudioFxState;
  nextExportConfig: VideoExportConfig;
} {
  const remainingEffects = (stage.effectLayers || []).filter(
    (layer) => !layer.enabled || !isProEffect(layer.kind, layer.isPro)
  );
  const nextActiveEffectId =
    stage.activeEffectLayerId &&
    remainingEffects.some((l) => l.id === stage.activeEffectLayerId)
      ? stage.activeEffectLayerId
      : remainingEffects[0]?.id ?? null;

  const nextStage: VisualStageState = {
    ...stage,
    effectLayers: remainingEffects,
    activeEffectLayerId: nextActiveEffectId,
    videoClips: (stage.videoClips || []).map((clip) =>
      clip.transitionOut && isProTransition(clip.transitionOut)
        ? { ...clip, transitionOut: 'none' }
        : clip
    ),
  };

  const nextFx: AudioFxState =
    fx.speedCurve && isProSpeedCurve(fx.speedCurve)
      ? { ...fx, speedCurve: 'constant' }
      : fx;

  const nextExportConfig: VideoExportConfig = isProResolution(exportConfig.resolution)
    ? { ...exportConfig, resolution: '1080p' }
    : exportConfig;

  return { nextStage, nextFx, nextExportConfig };
}

export function calculateEffectiveAudioDuration(
  fx: AudioFxState,
  trackDurationSec: number
): number {
  const safeTrack = Math.max(0.5, trackDurationSec || 24);
  const trimStart = Math.max(0, Math.min(Math.max(0, safeTrack - 0.5), fx.trimStart || 0));
  const trimEnd =
    fx.trimEnd > 0.2
      ? Math.min(safeTrack, Math.max(trimStart + 0.5, fx.trimEnd))
      : safeTrack;
  const span = Math.max(0.5, trimEnd - trimStart);
  const pitchMult = fx.tapeLink ? Math.pow(2, fx.pitchSemitones / 12) : 1;
  const curve = fx.speedCurve ?? 'constant';
  if (!hasNonFlatSpeedCurve(curve, fx.speedCurvePoints)) {
    const rate = Math.max(0.2, (fx.speed || 1) * pitchMult);
    return Number((span / rate).toFixed(2));
  }
  const steps = 48;
  const srcStep = span / steps;
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const norm = (i + 0.5) / steps;
    const spd = Math.max(
      0.2,
      evaluateSpeedCurve(curve, norm, fx.speed || 1, fx.speedCurvePoints) * pitchMult
    );
    total += srcStep / spd;
  }
  return Number(total.toFixed(2));
}

export function calculateEffectiveVideoDuration(stage: VisualStageState): number {
  const clips = stage.videoClips || [];
  if (clips.length === 0) return 0;
  let total = 0;
  for (const clip of clips) {
    const base = Math.max(0.5, clip.durationSec || 8);
    const clipSpd = Math.max(0.25, clip.speed ?? 1);
    total += base / clipSpd;
  }
  return Number(total.toFixed(2));
}

export function calculateEffectiveProjectDuration(
  stage: VisualStageState,
  fx: AudioFxState,
  trackDurationSec: number
): number {
  const videoSec = calculateEffectiveVideoDuration(stage);
  const audioSec = calculateEffectiveAudioDuration(fx, trackDurationSec);
  return Number(Math.max(0.5, videoSec, audioSec).toFixed(2));
}

export function resolveWatermarkPolicy(opts: {
  accountTier: AccountTier;
  effectiveDurationSec: number;
  requestedWatermark?: boolean;
}): {
  showWatermark: boolean;
  locked: boolean;
  reason: string;
} {
  const { accountTier, effectiveDurationSec, requestedWatermark } = opts;
  if (accountTier === 'premium') {
    return {
      showWatermark: false,
      locked: true,
      reason: 'Premium account · No MLC watermark at any duration (≤ 60s or > 60s).',
    };
  }
  if (effectiveDurationSec > NORMAL_WATERMARK_FREE_MAX_SEC) {
    return {
      showWatermark: true,
      locked: true,
      reason: `Normal account (${Math.round(effectiveDurationSec)}s > 60s) · MLC watermark required over 60s.`,
    };
  }
  return {
    showWatermark: Boolean(requestedWatermark),
    locked: false,
    reason: `Normal account (${Math.round(effectiveDurationSec)}s ≤ 60s) · Watermark-free eligible.`,
  };
}

export interface NewProjectConfig {
  title: string;
  aspectRatio: VisualAspectRatio;
  resolution: ExportResolution;
  fps: ExportFps;
  includeWatermark: boolean;
}

export interface CreatorAccount {
  id: string;
  email: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarDataUrl?: string;
  followersCount?: number;
  followingCount?: number;
  likesCount?: number;
  tier?: AccountTier;
  createdAt: number;
}

export interface CommunityTemplateItem {
  id: string;
  title: string;
  category: TemplateCategory;
  thumbnailSrc: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorEmail: string;
  createdAt: number;
  usesCount: number;
  aspectRatio: VisualAspectRatio;
  stageSnapshot: VisualStageState;
  fxSnapshot: AudioFxState;
  demoLoopId?: DemoLoopId;
  summaryText: string;
}

export interface CustomStudioPreset {
  id: string;
  name: string;
  createdAt: number;
  effectLayers: EffectLayer[];
  colorTone: VisualColorTone;
  warmthGrade: number;
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  sharpen: number;
  temperature: number;
  hueDeg?: number;
  vignetteIntensity: number;
  motionMode: VisualMotionMode;
  motionIntensity: number;
  motionSpeed: number;
  fxSnapshot: {
    speed: number;
    speedCurve?: SpeedCurvePreset;
    speedCurvePoints?: number[];
    reverbMix: number;
    reverbDecay: number;
    lowPassHz: number;
    vinylVolume: number;
    rainVolume: number;
  };
}


