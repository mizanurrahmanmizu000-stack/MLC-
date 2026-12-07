import {
  VIDEO_EFFECT_CATEGORIES,
  type EffectLayer,
  type ParametricEffectParams,
  type ParametricModuleId,
  type VideoEffectCategory,
  type VideoEffectPreset,
} from '../types/studio';

export interface ParametricModuleMeta {
  id: ParametricModuleId;
  label: string;
  family: 'shake' | 'camera' | 'blur' | 'glitch' | 'light' | 'split' | 'grade';
  iconType:
    | 'shake'
    | 'zoom'
    | 'spin'
    | 'blur'
    | 'bokeh'
    | 'glitch'
    | 'vhs'
    | 'pixel'
    | 'flare'
    | 'sparkle'
    | 'split'
    | 'slash'
    | 'frame'
    | 'grade';
}

export const PARAMETRIC_MODULE_META: Record<ParametricModuleId, ParametricModuleMeta> = {
  'mod-shake-camera': { id: 'mod-shake-camera', label: 'Camera Shake', family: 'shake', iconType: 'shake' },
  'mod-shake-jitter': { id: 'mod-shake-jitter', label: 'Micro Quake', family: 'shake', iconType: 'shake' },
  'mod-shake-pendulum': { id: 'mod-shake-pendulum', label: 'Pendulum Sway', family: 'shake', iconType: 'shake' },
  'mod-shake-pulse': { id: 'mod-shake-pulse', label: 'Beat Impact', family: 'shake', iconType: 'zoom' },
  'mod-shake-bounce': { id: 'mod-shake-bounce', label: 'Spring Bounce', family: 'shake', iconType: 'shake' },

  'mod-cam-zoom-pulse': { id: 'mod-cam-zoom-pulse', label: 'Dolly Zoom', family: 'camera', iconType: 'zoom' },
  'mod-cam-diamond': { id: 'mod-cam-diamond', label: 'Diamond Zoom', family: 'camera', iconType: 'zoom' },
  'mod-cam-spin': { id: 'mod-cam-spin', label: 'Vortex Spin', family: 'camera', iconType: 'spin' },
  'mod-cam-pan-whip': { id: 'mod-cam-pan-whip', label: 'Whip Sweep', family: 'camera', iconType: 'slash' },
  'mod-cam-dolly-skew': { id: 'mod-cam-dolly-skew', label: 'Butterfly Skew', family: 'camera', iconType: 'spin' },

  'mod-blur-gaussian': { id: 'mod-blur-gaussian', label: 'Soft Defocus', family: 'blur', iconType: 'blur' },
  'mod-blur-motion': { id: 'mod-blur-motion', label: 'Motion Streak', family: 'blur', iconType: 'blur' },
  'mod-blur-radial': { id: 'mod-blur-radial', label: 'Radial Blur', family: 'blur', iconType: 'zoom' },
  'mod-blur-bokeh': { id: 'mod-blur-bokeh', label: 'Bokeh Aperture', family: 'blur', iconType: 'bokeh' },
  'mod-blur-tiltshift': { id: 'mod-blur-tiltshift', label: 'Tilt-Shift Focus', family: 'blur', iconType: 'blur' },

  'mod-glitch-rgb': { id: 'mod-glitch-rgb', label: 'RGB Chromatic', family: 'glitch', iconType: 'glitch' },
  'mod-glitch-slice': { id: 'mod-glitch-slice', label: 'Horizontal Tear', family: 'glitch', iconType: 'glitch' },
  'mod-glitch-vhs': { id: 'mod-glitch-vhs', label: 'VHS Tape Scan', family: 'glitch', iconType: 'vhs' },
  'mod-glitch-pixel': { id: 'mod-glitch-pixel', label: 'Mosaic Pixel', family: 'glitch', iconType: 'pixel' },
  'mod-glitch-wave': { id: 'mod-glitch-wave', label: 'Hologram Wave', family: 'glitch', iconType: 'vhs' },
  'mod-glitch-negative': { id: 'mod-glitch-negative', label: 'Invert Strobe', family: 'glitch', iconType: 'glitch' },

  'mod-light-leak': { id: 'mod-light-leak', label: 'Light Leak', family: 'light', iconType: 'flare' },
  'mod-light-flare': { id: 'mod-light-flare', label: 'Anamorphic Flare', family: 'light', iconType: 'flare' },
  'mod-light-glow': { id: 'mod-light-glow', label: 'Soft Bloom', family: 'light', iconType: 'flare' },
  'mod-light-sparkle': { id: 'mod-light-sparkle', label: 'Star Sparkle', family: 'light', iconType: 'sparkle' },
  'mod-light-particles': { id: 'mod-light-particles', label: 'Floating Motes', family: 'light', iconType: 'sparkle' },
  'mod-light-strobe': { id: 'mod-light-strobe', label: 'Beat Flash', family: 'light', iconType: 'flare' },

  'mod-split-grid': { id: 'mod-split-grid', label: 'Multi-Split Grid', family: 'split', iconType: 'split' },
  'mod-split-slash': { id: 'mod-split-slash', label: 'Slash Reveal', family: 'split', iconType: 'slash' },
  'mod-split-mirror': { id: 'mod-split-mirror', label: 'Mirror Fold', family: 'split', iconType: 'split' },
  'mod-split-frame': { id: 'mod-split-frame', label: 'Cinema Frame', family: 'split', iconType: 'frame' },
  'mod-split-pip': { id: 'mod-split-pip', label: 'Echo Tunnel', family: 'split', iconType: 'split' },

  'mod-grade-cine': { id: 'mod-grade-cine', label: 'Cinema Grade', family: 'grade', iconType: 'grade' },
  'mod-grade-retro': { id: 'mod-grade-retro', label: '8mm Vintage', family: 'grade', iconType: 'vhs' },
  'mod-grade-duotone': { id: 'mod-grade-duotone', label: 'Duotone Wash', family: 'grade', iconType: 'grade' },
  'mod-grade-vignette': { id: 'mod-grade-vignette', label: 'Prism Halo', family: 'grade', iconType: 'grade' },
};

interface SeedRecipe {
  name: string;
  moduleId: ParametricModuleId;
  isPro?: boolean;
  tags: string[];
  color?: string;
  color2?: string;
  blendMode?: GlobalCompositeOperation;
  angle?: number;
  scale?: number;
  spread?: number;
  intensity?: number;
  speed?: number;
  variant?: number;
}

const PALETTES: readonly [string, string][] = [
  ['#E59A4C', '#F7C893'],
  ['#FF5E7E', '#7B61FF'],
  ['#38BDF8', '#22D3EE'],
  ['#FB7185', '#FBBF24'],
  ['#A78BFA', '#F472B6'],
  ['#34D399', '#3B82F6'],
  ['#F97316', '#EF4444'],
  ['#FDE047', '#F97316'],
  ['#C084FC', '#38BDF8'],
  ['#E2E8F0', '#94A3B8'],
  ['#FCA5A5', '#93C5FD'],
  ['#F59E0B', '#78350F'],
];

const SIGNATURE_SEEDS: Record<VideoEffectCategory, SeedRecipe[]> = {
  Trending: [
    { name: 'Shake', moduleId: 'mod-shake-camera', isPro: false, tags: ['trending', 'shake', 'beat'], intensity: 0.62, speed: 0.56, color: '#E59A4C', color2: '#F7C893' },
    { name: 'Slash Reveal', moduleId: 'mod-split-slash', isPro: false, tags: ['slash', 'reveal', 'wipe', 'trending'], angle: 34, spread: 0.58, intensity: 0.72, speed: 0.5, color: '#38BDF8', color2: '#F4EFEA' },
    { name: 'Slanted Slice', moduleId: 'mod-split-slash', isPro: true, tags: ['slice', 'diagonal', 'split', 'trending'], angle: 128, spread: 0.65, intensity: 0.75, speed: 0.58, color: '#FF5E7E', color2: '#7B61FF', variant: 1 },
    { name: 'Butterfly Dream', moduleId: 'mod-cam-dolly-skew', isPro: true, tags: ['butterfly', 'dream', 'flutter', 'trending'], intensity: 0.68, speed: 0.44, scale: 1.18, color: '#C084FC', color2: '#F472B6', variant: 1 },
    { name: 'Diamond Zoom', moduleId: 'mod-cam-diamond', isPro: false, tags: ['diamond', 'zoom', 'trending'], intensity: 0.7, speed: 0.52, scale: 1.24, angle: 45, color: '#F7C893', color2: '#38BDF8' },
    { name: 'Error Quake', moduleId: 'mod-shake-jitter', isPro: true, tags: ['error', 'quake', 'glitch', 'shake'], intensity: 0.78, speed: 0.82, spread: 0.72, color: '#EF4444', color2: '#22D3EE', variant: 2 },
    { name: 'Beat Flash', moduleId: 'mod-light-strobe', isPro: false, tags: ['beat', 'flash', 'strobe', 'trending'], intensity: 0.66, speed: 0.64, color: '#F4EFEA', color2: '#E59A4C', blendMode: 'screen' },
    { name: 'Velocity Pump', moduleId: 'mod-shake-pulse', isPro: false, tags: ['velocity', 'pump', 'beat'], intensity: 0.65, speed: 0.6, scale: 1.15, color: '#E59A4C', color2: '#FB7185' },
    { name: 'Neon Rim Flash', moduleId: 'mod-light-glow', isPro: true, tags: ['neon', 'rim', 'trending'], intensity: 0.7, speed: 0.54, color: '#38BDF8', color2: '#A78BFA', blendMode: 'screen' },
    { name: 'Halo Blur Intro', moduleId: 'mod-blur-radial', isPro: false, tags: ['halo', 'blur', 'intro'], intensity: 0.62, speed: 0.45, spread: 0.68, color: '#FDE047', color2: '#FB7185' },
    { name: 'Prism Wipe', moduleId: 'mod-split-slash', isPro: true, tags: ['prism', 'wipe'], angle: 62, intensity: 0.72, speed: 0.55, color: '#A78BFA', color2: '#22D3EE', variant: 2 },
    { name: 'Rebound Snap', moduleId: 'mod-shake-bounce', isPro: false, tags: ['rebound', 'snap'], intensity: 0.64, speed: 0.62, color: '#34D399', color2: '#3B82F6' },
  ],
  Classic: [
    { name: 'Lo-Fi Chill', moduleId: 'mod-grade-cine', isPro: false, tags: ['lofi', 'chill', 'warm', 'classic'], intensity: 0.64, speed: 0.32, color: '#E59A4C', color2: '#78350F', blendMode: 'soft-light' },
    { name: 'Retro 8mm', moduleId: 'mod-grade-retro', isPro: false, tags: ['retro', '8mm', 'vintage', 'classic'], intensity: 0.68, speed: 0.48, spread: 0.6, color: '#D97706', color2: '#FEF3C7' },
    { name: 'Cinema Matte', moduleId: 'mod-split-frame', isPro: false, tags: ['cinema', 'letterbox', 'classic'], intensity: 0.8, speed: 0.25, variant: 0, color: '#0B0A09', color2: '#E59A4C' },
    { name: 'Polaroid Snap', moduleId: 'mod-split-frame', isPro: false, tags: ['polaroid', 'frame', 'classic'], intensity: 0.85, speed: 0.22, variant: 1, color: '#F4EFEA', color2: '#E59A4C' },
    { name: 'Teal & Amber', moduleId: 'mod-grade-cine', isPro: true, tags: ['teal', 'amber', 'cinema'], intensity: 0.72, speed: 0.3, color: '#0EA5E9', color2: '#F59E0B', blendMode: 'soft-light' },
    { name: 'Vignette Noir', moduleId: 'mod-grade-vignette', isPro: false, tags: ['vignette', 'noir', 'classic'], intensity: 0.7, speed: 0.25, color: '#09090B', color2: '#94A3B8' },
    { name: 'Super 16mm Gate', moduleId: 'mod-grade-retro', isPro: true, tags: ['16mm', 'film', 'classic'], intensity: 0.74, speed: 0.52, color: '#F59E0B', color2: '#451A03' },
    { name: 'Sepia Memory', moduleId: 'mod-grade-duotone', isPro: false, tags: ['sepia', 'memory', 'classic'], intensity: 0.65, speed: 0.25, color: '#B45309', color2: '#FDE68A', blendMode: 'soft-light' },
    { name: 'REC Viewfinder', moduleId: 'mod-split-frame', isPro: false, tags: ['rec', 'camera', 'camcorder'], intensity: 0.82, speed: 0.5, variant: 3, color: '#EF4444', color2: '#F4EFEA' },
    { name: '35mm Sprocket', moduleId: 'mod-split-frame', isPro: true, tags: ['35mm', 'filmstrip'], intensity: 0.82, speed: 0.42, variant: 2, color: '#F59E0B', color2: '#1C1917' },
  ],
  Blur: [
    { name: 'Bokeh Blur', moduleId: 'mod-blur-bokeh', isPro: false, tags: ['bokeh', 'blur', 'aperture'], intensity: 0.68, speed: 0.4, spread: 0.65, color: '#F7C893', color2: '#38BDF8', blendMode: 'screen' },
    { name: 'Gaussian Mist', moduleId: 'mod-blur-gaussian', isPro: false, tags: ['gaussian', 'mist', 'soft'], intensity: 0.65, speed: 0.35, spread: 0.68, color: '#F4EFEA', color2: '#94A3B8' },
    { name: 'Radial Zoom Blur', moduleId: 'mod-blur-radial', isPro: false, tags: ['radial', 'zoom', 'blur'], intensity: 0.68, speed: 0.48, spread: 0.7, color: '#E2E8F0', color2: '#38BDF8' },
    { name: 'Tilt Shift Mini', moduleId: 'mod-blur-tiltshift', isPro: true, tags: ['tilt', 'shift', 'miniature'], intensity: 0.75, speed: 0.3, angle: 0, spread: 0.64, color: '#F4EFEA', color2: '#E59A4C' },
    { name: 'Directional Whip', moduleId: 'mod-blur-motion', isPro: false, tags: ['motion', 'streak', 'whip'], intensity: 0.66, speed: 0.55, angle: 18, spread: 0.7, color: '#E2E8F0', color2: '#38BDF8' },
    { name: 'Dreamy Iris Blur', moduleId: 'mod-blur-bokeh', isPro: true, tags: ['iris', 'dreamy', 'bokeh'], intensity: 0.74, speed: 0.46, spread: 0.78, color: '#F472B6', color2: '#C084FC', blendMode: 'screen' },
    { name: 'Vertical Silk', moduleId: 'mod-blur-motion', isPro: false, tags: ['vertical', 'silk', 'blur'], intensity: 0.6, speed: 0.42, angle: 90, spread: 0.65, color: '#BAE6FD', color2: '#F4EFEA' },
    { name: 'Chrome Soft Focus', moduleId: 'mod-blur-gaussian', isPro: true, tags: ['chrome', 'soft', 'focus'], intensity: 0.72, speed: 0.4, spread: 0.74, color: '#A5F3FC', color2: '#C4B5FD' },
  ],
  Glitch: [
    { name: 'RGB Glitch', moduleId: 'mod-glitch-rgb', isPro: false, tags: ['rgb', 'glitch', 'chromatic'], intensity: 0.68, speed: 0.62, spread: 0.65, angle: 8, color: '#FF3B5C', color2: '#22D3EE' },
    { name: 'VHS Noise', moduleId: 'mod-glitch-vhs', isPro: false, tags: ['vhs', 'noise', 'tape', 'scanline'], intensity: 0.66, speed: 0.54, spread: 0.6, color: '#22D3EE', color2: '#FB7185' },
    { name: 'Data Tear', moduleId: 'mod-glitch-slice', isPro: false, tags: ['tear', 'slice', 'glitch'], intensity: 0.7, speed: 0.68, spread: 0.66, color: '#38BDF8', color2: '#F43F5E' },
    { name: 'Pixel Melt', moduleId: 'mod-glitch-pixel', isPro: true, tags: ['pixel', 'mosaic', 'melt'], intensity: 0.72, speed: 0.56, scale: 1.2, color: '#A78BFA', color2: '#34D399' },
    { name: 'Hologram Drift', moduleId: 'mod-glitch-wave', isPro: true, tags: ['hologram', 'wave', 'cyber'], intensity: 0.7, speed: 0.6, spread: 0.62, color: '#22D3EE', color2: '#818CF8' },
    { name: 'Bad Signal', moduleId: 'mod-glitch-negative', isPro: false, tags: ['signal', 'invert', 'strobe'], intensity: 0.65, speed: 0.74, color: '#F4EFEA', color2: '#EF4444' },
    { name: 'CRT Tracking', moduleId: 'mod-glitch-vhs', isPro: false, tags: ['crt', 'tracking'], intensity: 0.64, speed: 0.48, color: '#67E8F9', color2: '#FCA5A5' },
    { name: 'Cyber Aberration', moduleId: 'mod-glitch-rgb', isPro: true, tags: ['cyber', 'aberration'], intensity: 0.78, speed: 0.7, spread: 0.78, angle: 35, color: '#F43F5E', color2: '#06B6D4' },
  ],
  Light: [
    { name: 'Soft Glow', moduleId: 'mod-light-glow', isPro: false, tags: ['soft', 'glow', 'bloom'], intensity: 0.64, speed: 0.35, spread: 0.65, color: '#F7C893', color2: '#FDE68A', blendMode: 'screen' },
    { name: 'Golden Light Leak', moduleId: 'mod-light-leak', isPro: false, tags: ['golden', 'leak', 'warm'], intensity: 0.68, speed: 0.42, angle: 28, color: '#F59E0B', color2: '#FB7185', blendMode: 'screen' },
    { name: 'Anamorphic Flare', moduleId: 'mod-light-flare', isPro: true, tags: ['anamorphic', 'flare', 'cinema'], intensity: 0.74, speed: 0.48, angle: 0, color: '#38BDF8', color2: '#E0F2FE', blendMode: 'screen' },
    { name: 'Fairy Sparkle', moduleId: 'mod-light-sparkle', isPro: false, tags: ['fairy', 'sparkle', 'star'], intensity: 0.68, speed: 0.52, color: '#FEF08A', color2: '#F472B6', blendMode: 'screen' },
    { name: 'Firefly Drift', moduleId: 'mod-light-particles', isPro: false, tags: ['firefly', 'particles', 'glow'], intensity: 0.66, speed: 0.4, color: '#FBBF24', color2: '#FDE68A', blendMode: 'screen' },
    { name: 'Prism Sunbeam', moduleId: 'mod-light-strobe', isPro: true, tags: ['prism', 'sunbeam', 'flash'], intensity: 0.72, speed: 0.56, color: '#C084FC', color2: '#38BDF8', blendMode: 'screen' },
    { name: 'Club Strobe', moduleId: 'mod-light-strobe', isPro: false, tags: ['club', 'strobe', 'party'], intensity: 0.7, speed: 0.82, color: '#F4EFEA', color2: '#EC4899', blendMode: 'screen' },
    { name: 'Sunset Halo', moduleId: 'mod-light-leak', isPro: true, tags: ['sunset', 'halo', 'leak'], intensity: 0.74, speed: 0.36, angle: 145, color: '#F97316', color2: '#F43F5E', blendMode: 'screen' },
  ],
  Split: [
    { name: '2-Screen Split', moduleId: 'mod-split-grid', isPro: false, tags: ['2-screen', 'split', 'duo'], intensity: 0.82, speed: 0.35, variant: 2, color: '#F4EFEA', color2: '#E59A4C' },
    { name: '4-Grid Collage', moduleId: 'mod-split-grid', isPro: false, tags: ['4-grid', 'quad', 'split'], intensity: 0.85, speed: 0.35, variant: 4, color: '#38BDF8', color2: '#F4EFEA' },
    { name: '9-Tile Matrix', moduleId: 'mod-split-grid', isPro: true, tags: ['9-tile', 'matrix', 'grid'], intensity: 0.88, speed: 0.4, variant: 9, color: '#A78BFA', color2: '#22D3EE' },
    { name: 'Mirror Horizon', moduleId: 'mod-split-mirror', isPro: false, tags: ['mirror', 'horizon', 'flip'], intensity: 0.8, speed: 0.4, variant: 0, color: '#E59A4C', color2: '#38BDF8' },
    { name: 'Quad Kaleidoscope', moduleId: 'mod-split-mirror', isPro: true, tags: ['quad', 'kaleidoscope', 'mirror'], intensity: 0.86, speed: 0.48, variant: 2, color: '#F472B6', color2: '#38BDF8' },
    { name: 'Infinity Tunnel', moduleId: 'mod-split-pip', isPro: true, tags: ['infinity', 'tunnel', 'pip'], intensity: 0.78, speed: 0.56, scale: 0.82, color: '#22D3EE', color2: '#A78BFA' },
    { name: 'Diagonal Twin Cut', moduleId: 'mod-split-slash', isPro: false, tags: ['diagonal', 'cut', 'slash'], angle: 42, intensity: 0.74, speed: 0.45, color: '#F7C893', color2: '#F4EFEA' },
    { name: 'Triple Frame', moduleId: 'mod-split-grid', isPro: false, tags: ['triple', 'three', 'split'], intensity: 0.82, speed: 0.35, variant: 3, color: '#FB7185', color2: '#FDE047' },
  ],
  Shake: [
    { name: 'Handheld Drift', moduleId: 'mod-shake-camera', isPro: false, tags: ['handheld', 'drift', 'camera'], intensity: 0.54, speed: 0.42, color: '#E59A4C', color2: '#F4EFEA' },
    { name: 'Bass Thump', moduleId: 'mod-shake-pulse', isPro: false, tags: ['bass', 'thump', 'beat'], intensity: 0.72, speed: 0.66, color: '#F97316', color2: '#FDE047' },
    { name: 'Pendulum Swing', moduleId: 'mod-shake-pendulum', isPro: false, tags: ['pendulum', 'swing', 'tilt'], intensity: 0.62, speed: 0.46, color: '#38BDF8', color2: '#C084FC' },
    { name: 'Subwoofer Shock', moduleId: 'mod-shake-jitter', isPro: true, tags: ['subwoofer', 'shock', 'earthquake'], intensity: 0.82, speed: 0.84, color: '#EF4444', color2: '#F59E0B' },
    { name: 'Drop Bounce', moduleId: 'mod-shake-bounce', isPro: false, tags: ['drop', 'bounce', 'spring'], intensity: 0.68, speed: 0.62, color: '#34D399', color2: '#22D3EE' },
    { name: 'Vortex Whip', moduleId: 'mod-cam-spin', isPro: true, tags: ['vortex', 'spin', 'whip'], intensity: 0.72, speed: 0.64, color: '#A78BFA', color2: '#F472B6' },
    { name: 'Pan Impact', moduleId: 'mod-cam-pan-whip', isPro: false, tags: ['pan', 'impact'], intensity: 0.66, speed: 0.58, angle: 0, color: '#F7C893', color2: '#FB7185' },
    { name: 'Tectonic Jolt', moduleId: 'mod-shake-camera', isPro: true, tags: ['tectonic', 'jolt', 'heavy'], intensity: 0.84, speed: 0.76, color: '#FB7185', color2: '#F97316' },
  ],
  Artistic: [
    { name: 'Vaporwave Neon', moduleId: 'mod-grade-duotone', isPro: false, tags: ['vaporwave', 'neon', 'retro'], intensity: 0.7, speed: 0.42, color: '#FF5E7E', color2: '#22D3EE', blendMode: 'soft-light' },
    { name: 'Midnight Indigo', moduleId: 'mod-grade-cine', isPro: false, tags: ['midnight', 'indigo', 'night'], intensity: 0.68, speed: 0.3, color: '#3B82F6', color2: '#1E1B4B', blendMode: 'soft-light' },
    { name: 'Amber Nocturne', moduleId: 'mod-grade-vignette', isPro: false, tags: ['amber', 'nocturne', 'warm'], intensity: 0.66, speed: 0.32, color: '#E59A4C', color2: '#451A03' },
    { name: 'Cyber Duotone', moduleId: 'mod-grade-duotone', isPro: true, tags: ['cyber', 'duotone'], intensity: 0.76, speed: 0.46, color: '#A855F7', color2: '#06B6D4', blendMode: 'overlay' },
    { name: 'Pastel Dream', moduleId: 'mod-light-glow', isPro: false, tags: ['pastel', 'dream', 'soft'], intensity: 0.62, speed: 0.34, color: '#FBCFE8', color2: '#BAE6FD', blendMode: 'screen' },
    { name: 'Prism Halation', moduleId: 'mod-grade-vignette', isPro: true, tags: ['prism', 'halation', 'artistic'], intensity: 0.74, speed: 0.44, color: '#F472B6', color2: '#38BDF8' },
    { name: 'Archival Print', moduleId: 'mod-grade-retro', isPro: false, tags: ['archival', 'print', 'film'], intensity: 0.64, speed: 0.3, color: '#D6D3D1', color2: '#78716C' },
    { name: 'Crimson Velvet', moduleId: 'mod-grade-cine', isPro: true, tags: ['crimson', 'velvet', 'moody'], intensity: 0.74, speed: 0.36, color: '#E11D48', color2: '#31102F', blendMode: 'soft-light' },
  ],
};

interface CategoryPoolConfig {
  modules: ParametricModuleId[];
  prefixes: string[];
  cores: string[];
  suffixes: string[];
  tags: string[];
  blendModes: GlobalCompositeOperation[];
}

const CATEGORY_POOLS: Record<VideoEffectCategory, CategoryPoolConfig> = {
  Trending: {
    modules: [
      'mod-shake-pulse',
      'mod-split-slash',
      'mod-cam-diamond',
      'mod-light-strobe',
      'mod-cam-dolly-skew',
      'mod-glitch-rgb',
      'mod-blur-radial',
      'mod-light-glow',
    ],
    prefixes: ['Viral', 'Reel', 'Studio', 'Beat', 'Hyper', 'Kinetic', 'Aura', 'Nova', 'Pulse', 'Velvet'],
    cores: ['Snap', 'Zoom', 'Slash', 'Flash', 'Wave', 'Drift', 'Bloom', 'Shift'],
    suffixes: ['Pro', 'II', 'Max', 'Glow', 'Edge', 'Cut', 'X', 'Lite'],
    tags: ['trending', 'reels', 'shorts', 'sync', 'viral'],
    blendModes: ['screen', 'overlay', 'soft-light'],
  },
  Classic: {
    modules: [
      'mod-grade-retro',
      'mod-grade-cine',
      'mod-split-frame',
      'mod-grade-vignette',
      'mod-light-glow',
      'mod-blur-gaussian',
      'mod-cam-zoom-pulse',
      'mod-grade-duotone',
    ],
    prefixes: ['Silver', 'Kodak', 'Golden', 'Warm', 'Studio', 'Matte', 'Analog', 'Vintage', 'Amber', 'Soft'],
    cores: ['Reel', 'Frame', 'Fade', 'Print', 'Grain', 'Tone', 'Iris', 'Wash'],
    suffixes: ['35', 'Classic', 'Tape', 'Matte', 'Lux', 'Shade', 'Film', 'Archive'],
    tags: ['classic', 'cinema', 'film', 'vintage', 'lofi'],
    blendModes: ['soft-light', 'overlay', 'screen'],
  },
  Blur: {
    modules: [
      'mod-blur-bokeh',
      'mod-blur-gaussian',
      'mod-blur-motion',
      'mod-blur-radial',
      'mod-blur-tiltshift',
      'mod-light-glow',
    ],
    prefixes: ['Silk', 'Velvet', 'Soft', 'Cloud', 'Dream', 'Prism', 'Halo', 'Vapor', 'Optic', 'Satin'],
    cores: ['Bokeh', 'Focus', 'Haze', 'Streak', 'Tilt', 'Defocus', 'Mist', 'Lens'],
    suffixes: ['Blur', 'Bloom', 'Veil', 'Soft', 'Sweep', 'Depth', 'Glow', 'Drift'],
    tags: ['blur', 'bokeh', 'defocus', 'depth', 'soft'],
    blendModes: ['screen', 'soft-light'],
  },
  Glitch: {
    modules: [
      'mod-glitch-rgb',
      'mod-glitch-slice',
      'mod-glitch-vhs',
      'mod-glitch-pixel',
      'mod-glitch-wave',
      'mod-glitch-negative',
    ],
    prefixes: ['Cyber', 'Static', 'Digital', 'Chroma', 'Analog', 'Corrupt', 'Matrix', 'Plasma', 'Arcade', 'Scan'],
    cores: ['Glitch', 'Split', 'Noise', 'Mosaic', 'Wave', 'Jitter', 'Signal', 'Warp'],
    suffixes: ['99', 'CRT', 'Sync', 'Byte', 'Pulse', 'Shift', 'Tear', 'Flux'],
    tags: ['glitch', 'rgb', 'vhs', 'cyberpunk', 'distortion'],
    blendModes: ['screen', 'lighter', 'difference'],
  },
  Light: {
    modules: [
      'mod-light-leak',
      'mod-light-flare',
      'mod-light-glow',
      'mod-light-sparkle',
      'mod-light-particles',
      'mod-light-strobe',
    ],
    prefixes: ['Sun', 'Solar', 'Starlight', 'Moon', 'Prism', 'Crystal', 'Lumen', 'Radiant', 'Aurora', 'Angel'],
    cores: ['Leak', 'Flare', 'Sparkle', 'Glow', 'Beam', 'Ray', 'Halo', 'Dust'],
    suffixes: ['Shine', 'Dust', 'Flash', 'Gleam', 'Light', 'Burst', 'Orb', 'Aura'],
    tags: ['light', 'flare', 'leak', 'sparkle', 'glow'],
    blendModes: ['screen', 'lighter'],
  },
  Split: {
    modules: [
      'mod-split-grid',
      'mod-split-slash',
      'mod-split-mirror',
      'mod-split-frame',
      'mod-split-pip',
    ],
    prefixes: ['Quad', 'Twin', 'Prism', 'Razor', 'Mirror', 'Mosaic', 'Echo', 'Dual', 'Facet', 'Border'],
    cores: ['Split', 'Slice', 'Frame', 'Fold', 'Tunnel', 'Grid', 'Cut', 'Wipe'],
    suffixes: ['Panel', 'View', 'Deck', 'Layer', 'Angle', 'Glass', 'Scope', 'Box'],
    tags: ['split', 'collage', 'mirror', 'frame', 'wipe'],
    blendModes: ['source-over', 'screen'],
  },
  Shake: {
    modules: [
      'mod-shake-camera',
      'mod-shake-jitter',
      'mod-shake-pendulum',
      'mod-shake-pulse',
      'mod-shake-bounce',
      'mod-cam-spin',
      'mod-cam-pan-whip',
    ],
    prefixes: ['Tremor', 'Heavy', 'Rapid', 'Micro', 'Snappy', 'Bass', 'Turbo', 'Elastic', 'Rumble', 'Whip'],
    cores: ['Shake', 'Quake', 'Bounce', 'Swing', 'Jolt', 'Thump', 'Punch', 'Snap'],
    suffixes: ['FX', 'Beat', 'Motion', 'Hit', 'Drive', 'Drop', 'Wave', 'Kick'],
    tags: ['shake', 'motion', 'impact', 'beat', 'camera'],
    blendModes: ['source-over'],
  },
  Artistic: {
    modules: [
      'mod-grade-duotone',
      'mod-grade-cine',
      'mod-grade-vignette',
      'mod-grade-retro',
      'mod-cam-dolly-skew',
      'mod-light-particles',
    ],
    prefixes: ['Indigo', 'Crimson', 'Synth', 'Pastel', 'Nocturne', 'Ethereal', 'Velvet', 'Copper', 'Boreal', 'Mirage'],
    cores: ['Palette', 'Sketch', 'Tint', 'Dream', 'Tone', 'Mood', 'Canvas', 'Shade'],
    suffixes: ['Art', 'Wash', 'Poet', 'Aura', 'Grade', 'Dusk', 'Soul', 'Muse'],
    tags: ['artistic', 'color', 'grade', 'duotone', 'aesthetic'],
    blendModes: ['soft-light', 'overlay', 'screen'],
  },
};

const TARGET_PER_CATEGORY = 80; // 80 * 8 categories = 640 presets (70-85 range)

let cachedCatalog: VideoEffectPreset[] | null = null;

export function generateParametricVideoEffectsCatalog(): VideoEffectPreset[] {
  if (cachedCatalog) return cachedCatalog;

  const catalog: VideoEffectPreset[] = [];
  const usedNames = new Set<string>();

  for (const cat of VIDEO_EFFECT_CATEGORIES) {
    const seeds = SIGNATURE_SEEDS[cat];
    const pool = CATEGORY_POOLS[cat];
    const catItems: VideoEffectPreset[] = [];

    const pushPreset = (
      name: string,
      moduleId: ParametricModuleId,
      isPro: boolean,
      tags: string[],
      params: ParametricEffectParams
    ) => {
      let finalName = name;
      let disamb = 2;
      while (usedNames.has(finalName.toLowerCase())) {
        finalName = `${name} ${disamb++}`;
      }
      usedNames.add(finalName.toLowerCase());
      const indexInCat = catItems.length + 1;
      const slug = cat.toLowerCase();
      const modLabel = PARAMETRIC_MODULE_META[moduleId].label;
      catItems.push({
        id: `vfx-${slug}-${String(indexInCat).padStart(3, '0')}`,
        name: finalName,
        category: cat,
        moduleId,
        isPro,
        tags: Array.from(new Set([cat.toLowerCase(), modLabel.toLowerCase(), ...tags])),
        description: `${cat} · ${modLabel}`,
        params,
        previewColors: [params.color, params.color2 || '#181512'],
      });
    };

    // 1. Signature curated presets first
    seeds.forEach((seed, idx) => {
      const palette = PALETTES[idx % PALETTES.length];
      pushPreset(
        seed.name,
        seed.moduleId,
        Boolean(seed.isPro),
        seed.tags,
        {
          intensity: seed.intensity ?? 0.65,
          speed: seed.speed ?? 0.5,
          angle: seed.angle ?? (idx * 27) % 360,
          scale: seed.scale ?? 1.08,
          spread: seed.spread ?? 0.55,
          color: seed.color ?? palette[0],
          color2: seed.color2 ?? palette[1],
          blendMode: seed.blendMode ?? pool.blendModes[idx % pool.blendModes.length],
          variant: seed.variant ?? (idx % 4),
        }
      );
    });

    // 2. Programmatically expand to TARGET_PER_CATEGORY (80) with balanced ~60% Free / ~40% PRO
    let seq = 0;
    while (catItems.length < TARGET_PER_CATEGORY) {
      const i = seq++;
      const pIdx = i % pool.prefixes.length;
      const cIdx = Math.floor(i / pool.prefixes.length) % pool.cores.length;
      const sIdx = Math.floor(i / (pool.prefixes.length * pool.cores.length)) % pool.suffixes.length;
      const includeSuffix = Math.floor(i / pool.prefixes.length) >= 1 || i % 3 === 1;
      const candidateName = includeSuffix
        ? `${pool.prefixes[pIdx]} ${pool.cores[cIdx]} ${pool.suffixes[(sIdx + i) % pool.suffixes.length]}`
        : `${pool.prefixes[pIdx]} ${pool.cores[cIdx]}`;

      if (usedNames.has(candidateName.toLowerCase())) continue;

      const mod = pool.modules[i % pool.modules.length];
      const palette = PALETTES[(i + cat.length) % PALETTES.length];

      // Maintain ~60% free (48 per category), ~40% PRO (32 per category)
      const currentProCount = catItems.filter((item) => item.isPro).length;
      const remainingSlots = TARGET_PER_CATEGORY - catItems.length;
      const targetProInCat = 32;
      const proNeeded = Math.max(0, targetProInCat - currentProCount);
      const isPro = proNeeded >= remainingSlots ? true : proNeeded > 0 && (i % 5 === 1 || i % 5 === 3);

      const intensity = Number((0.46 + ((i * 7) % 45) / 100).toFixed(2));
      const speed = Number((0.28 + ((i * 11) % 62) / 100).toFixed(2));
      const angle = (i * 37) % 360;
      const scale = Number((0.92 + ((i * 5) % 48) / 100).toFixed(2));
      const spread = Number((0.32 + ((i * 9) % 58) / 100).toFixed(2));

      pushPreset(
        candidateName,
        mod,
        isPro,
        [...pool.tags, pool.prefixes[pIdx].toLowerCase(), pool.cores[cIdx].toLowerCase()],
        {
          intensity,
          speed,
          angle,
          scale,
          spread,
          color: palette[0],
          color2: palette[1],
          blendMode: pool.blendModes[i % pool.blendModes.length],
          variant: i % 5,
        }
      );
    }

    catalog.push(...catItems);
  }

  cachedCatalog = catalog;
  return catalog;
}

// ---------- Reusable Scratch Canvas Pool (zero per-frame GC allocation) ----------

const scratchPool = new Map<string, HTMLCanvasElement>();

function getScratchCanvas(key: string, w: number, h: number): HTMLCanvasElement {
  let c = scratchPool.get(key);
  if (!c) {
    c = document.createElement('canvas');
    scratchPool.set(key, c);
  }
  if (c.width !== w || c.height !== h) {
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
  }
  return c;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 229, g: 154, b: 76 };
  }
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function captureSnapshot(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  slot = 'main'
): HTMLCanvasElement {
  const snap = getScratchCanvas(slot, w, h);
  const sCtx = snap.getContext('2d');
  if (sCtx) {
    sCtx.clearRect(0, 0, w, h);
    sCtx.drawImage(ctx.canvas, 0, 0, w, h);
  }
  return snap;
}

function captureDownsampled(
  srcCanvas: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  slot: string
): HTMLCanvasElement {
  const small = getScratchCanvas(slot, targetW, targetH);
  const sCtx = small.getContext('2d');
  if (sCtx) {
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.clearRect(0, 0, targetW, targetH);
    sCtx.drawImage(srcCanvas, 0, 0, targetW, targetH);
  }
  return small;
}

function drawBlurredBackdrop(
  ctx: CanvasRenderingContext2D,
  snap: HTMLCanvasElement,
  w: number,
  h: number,
  spread: number,
  alpha = 1
): void {
  const div = clamp(Math.round(5 + spread * 14), 4, 22);
  const bw = Math.max(24, Math.round(w / div));
  const bh = Math.max(24, Math.round(h / div));
  const small = captureDownsampled(snap, bw, bh, 'blur-down');
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(small, 0, 0, w, h);
  ctx.restore();
}

export function renderParametricVisualEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  visualTimeSec: number,
  bassEnergy: number,
  layers: EffectLayer[]
): void {
  const activeParametric = layers.filter(
    (l) => l.enabled && l.category === 'visual' && l.kind === 'vis-parametric' && l.moduleId
  );
  if (activeParametric.length === 0) return;

  const scaleUnit = Math.min(w, h) / 720;

  for (const layer of activeParametric) {
    const inten = clamp(layer.intensity, 0, 1);
    if (inten <= 0.01) continue;

    const mod = layer.moduleId!;
    const p = layer.parametric ?? {
      intensity: inten,
      speed: layer.param2 ?? 0.5,
      angle: 0,
      scale: 1.08,
      spread: 0.55,
      color: '#E59A4C',
      color2: '#F7C893',
      blendMode: 'screen' as GlobalCompositeOperation,
      variant: 0,
    };

    const spd = 0.25 + clamp(layer.param2 ?? p.speed ?? 0.5, 0, 1) * 2.35;
    const t = visualTimeSec * spd;
    const rad = (p.angle * Math.PI) / 180;
    const spread = clamp(p.spread ?? 0.55, 0.05, 1);
    const col1 = p.color || '#E59A4C';
    const col2 = p.color2 || '#F7C893';
    const variant = p.variant ?? 0;

    switch (mod) {
      // -------------------- 1. MOTION SHAKES (5) --------------------
      case 'mod-shake-camera': {
        const snap = captureSnapshot(ctx, w, h);
        const amp = (4 + inten * 24) * scaleUnit;
        const dx = (Math.sin(t * 9.5) * 0.65 + Math.cos(t * 17.2) * 0.35) * amp;
        const dy = (Math.cos(t * 8.1) * 0.65 + Math.sin(t * 15.7) * 0.35) * amp;
        const rot = Math.sin(t * 6.4) * (inten * 0.032);
        const zoom = 1.06 + inten * 0.09;
        ctx.save();
        ctx.translate(w / 2 + dx, h / 2 + dy);
        ctx.rotate(rot);
        ctx.scale(zoom, zoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        break;
      }

      case 'mod-shake-jitter': {
        const snap = captureSnapshot(ctx, w, h);
        const step = Math.floor(t * 22);
        const jx = (Math.sin(step * 43.17) * 0.7 + Math.cos(step * 91.3) * 0.3) * (6 + inten * 28) * scaleUnit;
        const jy = (Math.cos(step * 37.91) * 0.7 + Math.sin(step * 77.7) * 0.3) * (5 + inten * 22) * scaleUnit;
        const zoom = 1.07 + inten * 0.08;
        ctx.save();
        ctx.translate(w / 2 + jx, h / 2 + jy);
        ctx.scale(zoom, zoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        if (Math.sin(step * 19.3) > 0.45) {
          ctx.save();
          ctx.fillStyle = rgba(col1, 0.08 + inten * 0.14);
          ctx.fillRect(0, ((Math.abs(Math.sin(step * 7.1)) * 0.82) + 0.08) * h, w, (4 + inten * 14) * scaleUnit);
          ctx.restore();
        }
        break;
      }

      case 'mod-shake-pendulum': {
        const snap = captureSnapshot(ctx, w, h);
        const swing = Math.sin(t * 2.8) * (0.045 + inten * 0.095);
        const arcX = Math.sin(t * 2.8) * (w * 0.035 * inten);
        const zoom = 1.12 + inten * 0.12;
        ctx.save();
        ctx.translate(w / 2 + arcX, h * 0.12);
        ctx.rotate(swing);
        ctx.translate(0, h * 0.38);
        ctx.scale(zoom, zoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        break;
      }

      case 'mod-shake-pulse': {
        const snap = captureSnapshot(ctx, w, h);
        const beatCycle = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2.2)), 4);
        const reactive = Math.max(beatCycle, bassEnergy * 0.9);
        const zoom = 1 + reactive * (0.06 + inten * 0.16);
        const dx = Math.sin(t * 14) * reactive * 6 * scaleUnit * inten;
        ctx.save();
        ctx.translate(w / 2 + dx, h / 2);
        ctx.scale(zoom, zoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        if (reactive > 0.35) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = rgba(col1, reactive * inten * 0.16);
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        break;
      }

      case 'mod-shake-bounce': {
        const snap = captureSnapshot(ctx, w, h);
        const bounce = Math.abs(Math.sin(t * 3.6));
        const dy = (0.5 - bounce) * (16 + inten * 42) * scaleUnit;
        const sx = 1.04 + (1 - bounce) * inten * 0.06;
        const sy = 1.04 + bounce * inten * 0.05;
        ctx.save();
        ctx.translate(w / 2, h / 2 + dy);
        ctx.scale(sx, sy);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        break;
      }

      // -------------------- 2. CAMERA ZOOMS / PANS / SPINS (5) --------------------
      case 'mod-cam-zoom-pulse': {
        const snap = captureSnapshot(ctx, w, h);
        const wave = 0.5 - 0.5 * Math.cos(t * 2.2);
        const zoom = 1 + wave * (0.1 + inten * 0.28);
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(zoom, zoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        break;
      }

      case 'mod-cam-diamond': {
        const snap = captureSnapshot(ctx, w, h);
        const wave = 0.5 + 0.5 * Math.sin(t * 1.9);
        const diamSize = Math.min(w, h) * (0.48 + wave * 0.26 * (0.5 + inten * 0.6));
        const outerZoom = 1.06 + inten * 0.08;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(outerZoom, outerZoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.fillStyle = rgba('#0A0908', 0.22 + inten * 0.25);
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();

        // Clipped rotating diamond center punch
        const innerZoom = 1.18 + wave * inten * 0.35;
        const tilt = rad * 0.25 + Math.sin(t * 1.4) * 0.14 * inten;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.moveTo(0, -diamSize);
        ctx.lineTo(diamSize * 0.92, 0);
        ctx.lineTo(0, diamSize);
        ctx.lineTo(-diamSize * 0.92, 0);
        ctx.closePath();
        ctx.save();
        ctx.clip();
        ctx.rotate(-tilt);
        ctx.scale(innerZoom, innerZoom);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        ctx.lineWidth = Math.max(2, (2.5 + inten * 3) * scaleUnit);
        ctx.strokeStyle = rgba(col1, 0.55 + inten * 0.4);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'mod-cam-spin': {
        const snap = captureSnapshot(ctx, w, h);
        const continuous = variant % 2 === 0;
        const rot = continuous
          ? t * (0.65 + inten * 1.4)
          : Math.sin(t * 2.2) * (0.35 + inten * 0.85);
        const coverScale = 1.45 + inten * 0.15;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(rot);
        ctx.scale(coverScale, coverScale);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();
        break;
      }

      case 'mod-cam-pan-whip': {
        const snap = captureSnapshot(ctx, w, h);
        const phase = (t * 0.75) % 1;
        const ease = phase < 0.28 ? Math.sin((phase / 0.28) * Math.PI) : 0;
        const shift = ease * Math.min(w, h) * (0.08 + inten * 0.16);
        const dx = Math.cos(rad) * shift;
        const dy = Math.sin(rad) * shift;
        ctx.save();
        ctx.translate(w / 2 + dx, h / 2 + dy);
        ctx.scale(1.12, 1.12);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.globalAlpha = 0.28 * inten;
        ctx.drawImage(snap, -w / 2 - dx * 0.65, -h / 2 - dy * 0.65, w, h);
        ctx.restore();
        break;
      }

      case 'mod-cam-dolly-skew': {
        // Butterfly Dream / 3D Wing Flutter warp
        const snap = captureSnapshot(ctx, w, h);
        const wing = Math.sin(t * 2.4);
        const flap = 1 + Math.abs(wing) * inten * 0.18;
        const skewY = wing * (0.03 + inten * 0.08);
        ctx.save();
        ctx.fillStyle = '#090807';
        ctx.fillRect(0, 0, w, h);
        // Left & right symmetric wing flutter panels
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w / 2, h);
        ctx.clip();
        ctx.translate(w / 2, h / 2);
        ctx.transform(flap, skewY, 0, 1.06 + inten * 0.08, 0, 0);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(w / 2, 0, w / 2, h);
        ctx.clip();
        ctx.translate(w / 2, h / 2);
        ctx.transform(flap, -skewY, 0, 1.06 + inten * 0.08, 0, 0);
        ctx.drawImage(snap, -w / 2, -h / 2, w, h);
        ctx.restore();

        // Soft dreamy aura
        ctx.globalCompositeOperation = 'screen';
        const aura = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.62);
        aura.addColorStop(0, rgba(col1, 0.14 * inten));
        aura.addColorStop(1, rgba(col2, 0));
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      // -------------------- 3. BLURS (5) --------------------
      case 'mod-blur-gaussian': {
        const snap = captureSnapshot(ctx, w, h);
        drawBlurredBackdrop(ctx, snap, w, h, spread * inten, 0.35 + inten * 0.65);
        break;
      }

      case 'mod-blur-motion': {
        const snap = captureSnapshot(ctx, w, h);
        const dist = (10 + inten * 38) * scaleUnit * (0.4 + spread * 0.6);
        const ux = Math.cos(rad);
        const uy = Math.sin(rad);
        ctx.save();
        const taps = 5;
        for (let k = -2; k <= 2; k++) {
          if (k === 0) continue;
          ctx.globalAlpha = (0.16 + inten * 0.14) / (Math.abs(k) * 0.85);
          ctx.drawImage(snap, ux * k * (dist / taps), uy * k * (dist / taps), w, h);
        }
        ctx.restore();
        break;
      }

      case 'mod-blur-radial': {
        const snap = captureSnapshot(ctx, w, h);
        ctx.save();
        const passes = 4;
        for (let k = 1; k <= passes; k++) {
          const s = 1 + k * (0.015 + inten * 0.032) * (0.6 + 0.4 * Math.sin(t * 1.8));
          ctx.globalAlpha = (0.18 + inten * 0.14) / k;
          ctx.translate(w / 2, h / 2);
          ctx.scale(s, s);
          ctx.drawImage(snap, -w / 2, -h / 2, w, h);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
        ctx.restore();
        break;
      }

      case 'mod-blur-bokeh': {
        const snap = captureSnapshot(ctx, w, h);
        drawBlurredBackdrop(ctx, snap, w, h, 0.35 + spread * 0.45, 0.35 + inten * 0.45);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const orbCount = 16;
        for (let i = 0; i < orbCount; i++) {
          const seedA = (i * 1.73 + 0.31) % 1;
          const seedB = (i * 2.41 + 0.67) % 1;
          const ox = ((seedA + Math.sin(t * 0.35 + i) * 0.08 + 1) % 1) * w;
          const oy = ((seedB + Math.cos(t * 0.28 + i * 1.4) * 0.08 + 1) % 1) * h;
          const r = (18 + (i % 4) * 14 + inten * 24) * scaleUnit;
          const orbColor = i % 2 === 0 ? col1 : col2;
          const pulse = 0.6 + 0.4 * Math.sin(t * 1.5 + i);
          const g = ctx.createRadialGradient(ox, oy, r * 0.15, ox, oy, r);
          g.addColorStop(0, rgba(orbColor, 0.26 * inten * pulse));
          g.addColorStop(0.75, rgba(orbColor, 0.18 * inten * pulse));
          g.addColorStop(1, rgba(orbColor, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'mod-blur-tiltshift': {
        const snap = captureSnapshot(ctx, w, h);
        const blurred = getScratchCanvas('tilt-blur', w, h);
        const bCtx = blurred.getContext('2d');
        if (bCtx) {
          bCtx.clearRect(0, 0, w, h);
          drawBlurredBackdrop(bCtx, snap, w, h, 0.55 + spread * 0.4, 1);
          // Punch out sharp central focus band using destination-out
          bCtx.save();
          bCtx.globalCompositeOperation = 'destination-out';
          bCtx.translate(w / 2, h / 2);
          bCtx.rotate(rad * 0.35);
          const bandGrad = bCtx.createLinearGradient(0, -h * 0.45, 0, h * 0.45);
          bandGrad.addColorStop(0, 'rgba(0,0,0,0)');
          bandGrad.addColorStop(0.28, 'rgba(0,0,0,0.92)');
          bandGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
          bandGrad.addColorStop(0.72, 'rgba(0,0,0,0.92)');
          bandGrad.addColorStop(1, 'rgba(0,0,0,0)');
          bCtx.fillStyle = bandGrad;
          bCtx.fillRect(-w, -h, w * 2, h * 2);
          bCtx.restore();
        }
        ctx.save();
        ctx.globalAlpha = clamp(0.35 + inten * 0.65, 0, 1);
        ctx.drawImage(blurred, 0, 0, w, h);
        ctx.restore();
        break;
      }

      // -------------------- 4. GLITCH & DISTORTION (6) --------------------
      case 'mod-glitch-rgb': {
        const snap = captureSnapshot(ctx, w, h);
        const offset = (4 + inten * 22 * spread) * scaleUnit * (0.6 + 0.4 * Math.sin(t * 8.5));
        const ox = Math.cos(rad) * offset;
        const oy = Math.sin(rad) * offset;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = clamp(0.28 + inten * 0.45, 0, 0.78);
        ctx.drawImage(snap, ox, oy, w, h);
        ctx.fillStyle = rgba(col1, 0.22 * inten);
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(snap, -ox, -oy, w, h);
        ctx.fillStyle = rgba(col2, 0.18 * inten);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-glitch-slice': {
        const snap = captureSnapshot(ctx, w, h);
        const sliceCount = 7;
        const seed = Math.floor(t * 14);
        ctx.save();
        for (let i = 0; i < sliceCount; i++) {
          const trig = Math.sin(seed * 12.7 + i * 5.3);
          if (trig < 0.15) continue;
          const sy = ((Math.abs(Math.sin(seed * 3.1 + i * 7.9)) * 0.85) + 0.05) * h;
          const sh = (10 + Math.abs(Math.cos(i * 4.2 + seed)) * 34) * scaleUnit;
          const shiftX = Math.sin(seed * 19.1 + i * 9.7) * (12 + inten * 46) * scaleUnit;
          ctx.drawImage(snap, 0, sy, w, sh, shiftX, sy, w, sh);
          if (i % 2 === 0) {
            ctx.fillStyle = rgba(i % 4 === 0 ? col1 : col2, 0.16 * inten);
            ctx.fillRect(0, sy, w, Math.max(2, sh * 0.22));
          }
        }
        ctx.restore();
        break;
      }

      case 'mod-glitch-vhs': {
        const snap = captureSnapshot(ctx, w, h);
        const wobble = Math.sin(t * 21) * 2.5 * inten * scaleUnit;
        ctx.save();
        ctx.drawImage(snap, wobble, 0, w, h);
        // Scanlines
        const step = Math.max(4, Math.round(5 * scaleUnit));
        ctx.fillStyle = `rgba(6, 6, 8, ${(0.08 + inten * 0.18).toFixed(3)})`;
        const yOff = Math.floor((t * 32) % step);
        for (let y = yOff; y < h; y += step) {
          ctx.fillRect(0, y, w, Math.max(1, Math.round(1.6 * scaleUnit)));
        }
        // Rolling tracking bar
        const barY = (((t * 0.42) % 1.3) - 0.15) * h;
        const barH = (18 + inten * 38) * scaleUnit;
        ctx.drawImage(snap, 0, clamp(barY, 0, h - 4), w, Math.min(barH, h), (10 + inten * 18) * scaleUnit * Math.sin(t * 17), barY, w, barH);
        ctx.fillStyle = rgba(col1, 0.14 * inten);
        ctx.fillRect(0, barY, w, barH * 0.35);
        ctx.fillStyle = rgba(col2, 0.12 * inten);
        ctx.fillRect(0, barY + barH * 0.4, w, barH * 0.35);
        ctx.restore();
        break;
      }

      case 'mod-glitch-pixel': {
        const snap = captureSnapshot(ctx, w, h);
        const blockFactor = clamp(12 + (1 - inten) * 28 + Math.sin(t * 4) * 6, 8, 48);
        const pw = Math.max(16, Math.round(w / (w / blockFactor)));
        const ph = Math.max(16, Math.round((pw * h) / Math.max(1, w)));
        const tiny = captureDownsampled(snap, pw, ph, 'pixel-down');
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = clamp(0.45 + inten * 0.55, 0, 1);
        ctx.drawImage(tiny, 0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-glitch-wave': {
        const snap = captureSnapshot(ctx, w, h);
        const bands = 22;
        const bandH = Math.ceil(h / bands);
        const amp = (4 + inten * 24) * scaleUnit;
        ctx.save();
        for (let b = 0; b < bands; b++) {
          const sy = b * bandH;
          const dx = Math.sin(t * 5.2 + b * 0.52) * amp;
          ctx.drawImage(snap, 0, sy, w, bandH, dx, sy, w, bandH);
        }
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = rgba(col1, 0.08 * inten);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-glitch-negative': {
        const trig = Math.sin(t * 7.5);
        if (trig > 0.15 - inten * 0.35) {
          ctx.save();
          ctx.globalCompositeOperation = 'difference';
          ctx.fillStyle = rgba('#FFFFFF', clamp(0.35 + inten * 0.55, 0, 0.95));
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = rgba(col1, 0.12 * inten);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      // -------------------- 5. LIGHT LEAKS / FLARES / GLOWS / PARTICLES (6) --------------------
      case 'mod-light-leak': {
        ctx.save();
        ctx.globalCompositeOperation = p.blendMode || 'screen';
        const lx = w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9 + rad)));
        const ly = h * (0.25 + 0.5 * (0.5 + 0.5 * Math.cos(t * 0.7)));
        const r = Math.max(w, h) * (0.45 + spread * 0.45);
        const g1 = ctx.createRadialGradient(lx, ly, r * 0.05, lx, ly, r);
        g1.addColorStop(0, rgba(col1, 0.48 * inten));
        g1.addColorStop(0.5, rgba(col2, 0.24 * inten));
        g1.addColorStop(1, rgba(col2, 0));
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-light-flare': {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const cx = w * (0.5 + Math.sin(t * 0.85) * 0.22);
        const cy = h * (0.38 + Math.cos(t * 0.65) * 0.14);
        const streakW = w * (0.75 + inten * 0.45);
        const streakH = (18 + inten * 38) * scaleUnit;
        ctx.translate(cx, cy);
        ctx.rotate(rad * 0.25);
        const g = ctx.createRadialGradient(0, 0, streakH * 0.1, 0, 0, streakW * 0.5);
        g.addColorStop(0, rgba('#FFFFFF', 0.62 * inten));
        g.addColorStop(0.22, rgba(col1, 0.44 * inten));
        g.addColorStop(1, rgba(col2, 0));
        ctx.fillStyle = g;
        ctx.fillRect(-streakW / 2, -streakH / 2, streakW, streakH);
        // Core flare sun
        const coreR = (42 + inten * 78) * scaleUnit;
        const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
        cg.addColorStop(0, rgba('#FFFFFF', 0.72 * inten));
        cg.addColorStop(0.35, rgba(col2, 0.35 * inten));
        cg.addColorStop(1, rgba(col1, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'mod-light-glow': {
        const snap = captureSnapshot(ctx, w, h);
        const small = captureDownsampled(snap, Math.max(32, Math.round(w / 10)), Math.max(32, Math.round(h / 10)), 'bloom');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = clamp(0.28 + inten * 0.52, 0, 0.85);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(small, 0, 0, w, h);
        ctx.fillStyle = rgba(col1, 0.12 * inten);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-light-sparkle': {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const stars = 18;
        for (let i = 0; i < stars; i++) {
          const sx = (((i * 0.6180339) % 1) * 0.88 + 0.06) * w;
          const sy = (((i * 0.381966) % 1) * 0.84 + 0.08) * h;
          const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * 3.4 + i * 1.9), 2);
          const r = (10 + (i % 3) * 8 + inten * 18) * scaleUnit * (0.4 + 0.8 * twinkle);
          const starCol = i % 2 === 0 ? col1 : col2;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(t * 0.3 + i);
          ctx.fillStyle = rgba('#FFFFFF', (0.35 + inten * 0.55) * twinkle);
          ctx.beginPath();
          for (let pIdx = 0; pIdx < 4; pIdx++) {
            const a = (pIdx * Math.PI) / 2;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.18, Math.sin(a + Math.PI / 4) * r * 0.18);
          }
          ctx.closePath();
          ctx.fill();
          const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.9);
          halo.addColorStop(0, rgba(starCol, 0.35 * inten * twinkle));
          halo.addColorStop(1, rgba(starCol, 0));
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
        break;
      }

      case 'mod-light-particles': {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const count = 34;
        for (let i = 0; i < count; i++) {
          const baseX = (i * 0.371) % 1;
          const baseY = (i * 0.719) % 1;
          const px = ((baseX + Math.sin(t * 0.45 + i) * 0.06 + t * 0.03 * Math.cos(rad) + 10) % 1) * w;
          const py = ((baseY - t * (0.06 + (i % 3) * 0.025) + 10) % 1) * h;
          const pr = (2.2 + (i % 4) * 2.2 + inten * 3) * scaleUnit;
          const alpha = (0.28 + inten * 0.55) * (0.55 + 0.45 * Math.sin(t * 2.2 + i));
          ctx.fillStyle = rgba(i % 2 === 0 ? col1 : col2, alpha);
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'mod-light-strobe': {
        const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 9.5), 4);
        const flashAlpha = (0.14 + inten * 0.58) * Math.max(beat, bassEnergy * 0.85);
        if (flashAlpha > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, Math.max(w, h) * 0.75);
          grad.addColorStop(0, rgba(col1, flashAlpha));
          grad.addColorStop(1, rgba(col2, flashAlpha * 0.35));
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
        break;
      }

      // -------------------- 6. SPLIT SCREENS / FRAMES / WIPES (5) --------------------
      case 'mod-split-grid': {
        const snap = captureSnapshot(ctx, w, h);
        const count = variant === 4 ? 4 : variant === 9 ? 9 : variant === 3 ? 3 : 2;
        const cols = count === 9 ? 3 : count === 4 ? 2 : count === 3 ? 3 : 2;
        const rows = count === 9 ? 3 : count === 4 ? 2 : 1;
        const cellW = w / cols;
        const cellH = h / rows;
        const gap = Math.max(2, Math.round((2 + inten * 4) * scaleUnit));
        ctx.save();
        ctx.fillStyle = '#0D0C0B';
        ctx.fillRect(0, 0, w, h);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            ctx.drawImage(
              snap,
              0,
              0,
              w,
              h,
              c * cellW + gap * 0.5,
              r * cellH + gap * 0.5,
              cellW - gap,
              cellH - gap
            );
          }
        }
        ctx.strokeStyle = rgba(col1, 0.45 * inten);
        ctx.lineWidth = Math.max(1, scaleUnit);
        for (let c = 1; c < cols; c++) {
          ctx.beginPath();
          ctx.moveTo(c * cellW, 0);
          ctx.lineTo(c * cellW, h);
          ctx.stroke();
        }
        for (let r = 1; r < rows; r++) {
          ctx.beginPath();
          ctx.moveTo(0, r * cellH);
          ctx.lineTo(w, r * cellH);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'mod-split-slash': {
        // Slash Reveal / Slanted Slice angled dynamic split wipe
        const snap = captureSnapshot(ctx, w, h);
        const offset = (14 + inten * 46) * scaleUnit * (0.55 + 0.45 * Math.sin(t * 2.4));
        const slope = Math.tan(clamp(rad, -1.1, 1.1) * 0.45 || 0.35);
        const dxTop = w * 0.5 + slope * h * 0.35;
        const dxBot = w * 0.5 - slope * h * 0.35;

        ctx.save();
        ctx.fillStyle = '#090807';
        ctx.fillRect(0, 0, w, h);

        // Left slanted half
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(dxTop, 0);
        ctx.lineTo(dxBot, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(snap, -offset * 0.45, -offset * 0.28, w, h);
        ctx.restore();

        // Right slanted half
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(dxTop, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(dxBot, h);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(snap, offset * 0.45, offset * 0.28, w, h);
        ctx.restore();

        // Glowing razor slash seam
        ctx.strokeStyle = rgba(col1, 0.72 * inten);
        ctx.lineWidth = Math.max(2, (3 + inten * 4) * scaleUnit);
        ctx.beginPath();
        ctx.moveTo(dxTop, 0);
        ctx.lineTo(dxBot, h);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'mod-split-mirror': {
        const snap = captureSnapshot(ctx, w, h);
        ctx.save();
        if (variant % 3 === 2) {
          // 4-way kaleidoscope mirror
          const hw = w / 2;
          const hh = h / 2;
          ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
          ctx.restore();
          ctx.save();
          ctx.translate(0, h);
          ctx.scale(1, -1);
          ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
          ctx.restore();
          ctx.save();
          ctx.translate(w, h);
          ctx.scale(-1, -1);
          ctx.drawImage(snap, 0, 0, hw, hh, 0, 0, hw, hh);
          ctx.restore();
        } else {
          // Horizontal symmetry mirror
          const hw = w / 2;
          ctx.drawImage(snap, 0, 0, hw, h, 0, 0, hw, h);
          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(snap, 0, 0, hw, h, 0, 0, hw, h);
          ctx.restore();
        }
        ctx.restore();
        break;
      }

      case 'mod-split-frame': {
        ctx.save();
        const style = variant % 4;
        if (style === 1) {
          // Polaroid frame
          const padSide = Math.round(w * (0.045 + inten * 0.03));
          const padBot = Math.round(h * (0.1 + inten * 0.04));
          ctx.fillStyle = rgba(col1 || '#F4EFEA', 0.94);
          ctx.fillRect(0, 0, w, padSide);
          ctx.fillRect(0, h - padBot, w, padBot);
          ctx.fillRect(0, 0, padSide, h);
          ctx.fillRect(w - padSide, 0, padSide, h);
        } else if (style === 2) {
          // 35mm sprocket holes border
          const stripW = Math.round(w * 0.065);
          ctx.fillStyle = 'rgba(10, 9, 8, 0.92)';
          ctx.fillRect(0, 0, stripW, h);
          ctx.fillRect(w - stripW, 0, stripW, h);
          ctx.fillStyle = rgba(col1 || '#E59A4C', 0.72);
          const holeH = Math.round(14 * scaleUnit);
          const holeW = Math.round(stripW * 0.45);
          const gap = Math.round(28 * scaleUnit);
          for (let y = Math.round(12 * scaleUnit); y < h - holeH; y += gap) {
            ctx.fillRect(stripW * 0.27, y, holeW, holeH);
            ctx.fillRect(w - stripW * 0.72, y, holeW, holeH);
          }
        } else if (style === 3) {
          // REC Viewfinder brackets
          const pad = Math.round(26 * scaleUnit);
          const leg = Math.round(32 * scaleUnit);
          ctx.strokeStyle = rgba(col2 || '#F4EFEA', 0.85);
          ctx.lineWidth = Math.max(2, 2.5 * scaleUnit);
          const corners = [
            [pad, pad, 1, 1],
            [w - pad, pad, -1, 1],
            [pad, h - pad, 1, -1],
            [w - pad, h - pad, -1, -1],
          ];
          for (const [cx, cy, sx, sy] of corners) {
            ctx.beginPath();
            ctx.moveTo(cx + sx * leg, cy);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx, cy + sy * leg);
            ctx.stroke();
          }
          if (Math.sin(t * 4) > -0.3) {
            ctx.fillStyle = col1 || '#EF4444';
            ctx.beginPath();
            ctx.arc(pad + 18 * scaleUnit, pad + 18 * scaleUnit, 5 * scaleUnit, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.font = `700 ${Math.round(13 * scaleUnit)}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#F4EFEA';
          ctx.fillText('REC', pad + 30 * scaleUnit, pad + 22 * scaleUnit);
        } else {
          // Cinema 2.39:1 letterbox bars
          const barH = Math.round(h * (0.07 + inten * 0.065));
          ctx.fillStyle = 'rgba(7, 6, 5, 0.98)';
          ctx.fillRect(0, 0, w, barH);
          ctx.fillRect(0, h - barH, w, barH);
        }
        ctx.restore();
        break;
      }

      case 'mod-split-pip': {
        // Infinity echo tunnel
        const snap = captureSnapshot(ctx, w, h);
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
        const rings = 3;
        ctx.save();
        for (let r = 1; r <= rings; r++) {
          const s = Math.pow(0.76 - inten * 0.06, r) * (0.96 + pulse * 0.06);
          const dw = w * s;
          const dh = h * s;
          const dx = (w - dw) / 2;
          const dy = (h - dh) / 2;
          ctx.drawImage(snap, dx, dy, dw, dh);
          ctx.strokeStyle = rgba(r % 2 === 0 ? col1 : col2, 0.45 * inten);
          ctx.lineWidth = Math.max(1.5, 2 * scaleUnit);
          ctx.strokeRect(dx, dy, dw, dh);
        }
        ctx.restore();
        break;
      }

      // -------------------- 7. COLOR / RETRO / GRADES (4) --------------------
      case 'mod-grade-cine': {
        ctx.save();
        ctx.globalCompositeOperation = p.blendMode || 'soft-light';
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, rgba(col1, 0.28 + inten * 0.44));
        grad.addColorStop(1, rgba(col2, 0.24 + inten * 0.42));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-grade-retro': {
        const snap = captureSnapshot(ctx, w, h);
        const weaveX = Math.sin(t * 7.2) * 2.2 * inten * scaleUnit;
        const weaveY = Math.cos(t * 5.4) * 1.8 * inten * scaleUnit;
        ctx.save();
        ctx.drawImage(snap, weaveX, weaveY, w, h);
        ctx.globalCompositeOperation = 'soft-light';
        ctx.fillStyle = rgba(col1, 0.22 + inten * 0.34);
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(col2, 0.08 + inten * 0.14);
        ctx.fillRect(0, 0, w, h);
        // Subtle vertical scratch hairs
        ctx.strokeStyle = rgba('#F4EFEA', 0.14 * inten);
        ctx.lineWidth = Math.max(1, scaleUnit);
        for (let s = 0; s < 2; s++) {
          const sx = (((Math.sin(Math.floor(t * 8) * (s + 3.7)) + 1) * 0.5) * 0.8 + 0.1) * w;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + Math.sin(t + s) * 6 * scaleUnit, h);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'mod-grade-duotone': {
        ctx.save();
        const grad = ctx.createLinearGradient(
          Math.cos(rad) > 0 ? 0 : w,
          0,
          Math.cos(rad) > 0 ? w : 0,
          h
        );
        grad.addColorStop(0, rgba(col1, 0.34 + inten * 0.42));
        grad.addColorStop(1, rgba(col2, 0.34 + inten * 0.42));
        ctx.globalCompositeOperation = 'overlay';
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = rgba(col2, 0.12 * inten);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }

      case 'mod-grade-vignette': {
        ctx.save();
        const outerR = Math.max(w, h) * 0.72;
        const innerR = Math.min(w, h) * (0.26 + (1 - spread) * 0.18);
        const vig = ctx.createRadialGradient(w / 2, h / 2, innerR, w / 2, h / 2, outerR);
        vig.addColorStop(0, rgba(col2, 0));
        vig.addColorStop(0.65, rgba(col1, 0.14 * inten));
        vig.addColorStop(1, rgba(col1, 0.55 + inten * 0.35));
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        break;
      }
    }
  }
}
