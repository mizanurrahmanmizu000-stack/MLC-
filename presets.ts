import type { AudioFxState, SceneOption, StudioPreset } from '../types/studio';

export const BUILTIN_SCENES: SceneOption[] = [
  {
    id: 'balcony',
    label: 'Midnight Balcony',
    src: '/src/assets/images/scene_dreamy_balcony_1795156590586.jpg',
  },
  {
    id: 'rainy-study',
    label: 'Rainy Study',
    src: '/src/assets/images/scene_rainy_window_1795156590864.jpg',
  },
  {
    id: 'warm-tape',
    label: 'Analog Corner',
    src: '/src/assets/images/scene_warm_tape_1795156590837.jpg',
  },
];

export const DEFAULT_FX: AudioFxState = {
  speed: 1.0,
  speedCurve: 'constant',
  pitchSemitones: 0,
  tapeLink: true,
  reverbMix: 0,
  reverbDecay: 1.8,
  lowPassHz: 18000,
  vinylVolume: 0,
  rainVolume: 0,
  masterVolume: 0.92,
  trimStart: 0,
  trimEnd: 0,
  fadeInSec: 0,
  fadeOutSec: 0,
  isolateVoice: 0,
  enhanceVoice: 0,
  reduceNoise: 0,
};

export const CLEAN_BASIC_PRESET: StudioPreset = {
  id: 'clean-original',
  name: 'Clean Original',
  description: '1.00x bypass · full bandwidth · zero extra effects',
  sceneId: 'balcony',
  motionMode: 'static',
  warmthGrade: 0.1,
  colorTone: 'neutral',
  filmGrain: false,
  rainOverlay: false,
  fx: {
    speed: 1.0,
    speedCurve: 'constant',
    pitchSemitones: 0,
    tapeLink: true,
    reverbMix: 0.0,
    reverbDecay: 1.8,
    lowPassHz: 18000,
    vinylVolume: 0.0,
    rainVolume: 0.0,
    masterVolume: 0.92,
  },
};

