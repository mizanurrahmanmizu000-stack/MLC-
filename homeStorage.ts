import { BUILTIN_SCENES, DEFAULT_FX } from './presets';
import {
  getAccountTier,
  type CommunityTemplateItem,
  type CreatorAccount,
  type CustomStudioPreset,
  type EffectLayer,
  type InboxNotification,
  type ProjectSourceTag,
  type SavedStudioProject,
  type TrashedStudioProject,
  type UserStudioPreferences,
  type VisualStageState,
} from '../types/studio';

const PROJECTS_STORAGE_KEY = 'mlc_saved_projects_v1';
const TRASH_PROJECTS_STORAGE_KEY = 'mlc_trashed_projects_v1';
const INBOX_STORAGE_KEY = 'mlc_inbox_items_v1';
const PREFS_STORAGE_KEY = 'mlc_profile_prefs_v1';
const ACTIVE_ACCOUNT_KEY = 'mlc_creator_account_v1';
const KNOWN_ACCOUNTS_KEY = 'mlc_known_accounts_v1';
const COMMUNITY_TEMPLATES_KEY = 'mlc_community_templates_v1';
const CUSTOM_PRESETS_KEY = 'mlc_custom_presets_v1';

export const DEFAULT_USER_PREFERENCES: UserStudioPreferences = {
  displayName: 'MLC Official',
  channelHandle: '@mlc.official',
  defaultWatermark: false,
  defaultAspectRatio: '16:9',
  defaultResolution: '1080p',
  defaultFps: 30,
  autoSaveDrafts: true,
};

const DEFAULT_INBOX_ITEMS: InboxNotification[] = [
  {
    id: 'inbox-welcome-mlc',
    kind: 'update',
    title: 'MLC Studio Workspace Ready',
    body: 'Multi-layer video & audio timeline, voice changer layers, and offline export are ready on mobile and desktop.',
    timestamp: Date.now() - 1000 * 60 * 45,
    read: false,
  },
  {
    id: 'inbox-tip-bangla',
    kind: 'tip',
    title: 'Tip: Publish Your Editing Setup as a Template',
    body: 'Sign in with Gmail on the Me tab, then post your effects, filters, text styling, and audio mix to the Templates feed.',
    timestamp: Date.now() - 1000 * 60 * 60 * 5,
    read: false,
  },
  {
    id: 'inbox-tip-layers',
    kind: 'tip',
    title: 'Tip: Tap Audio or Video Tracks in the Timeline',
    body: 'Tapping the audio waveform opens Speed, Volume, Fade, Beats, Voice Isolation, and Audio FX controls directly.',
    timestamp: Date.now() - 1000 * 60 * 60 * 24,
    read: true,
  },
];

function createStarterStageSnapshot(
  opts: {
    sceneId: string;
    aspectRatio: VisualStageState['aspectRatio'];
    motionMode: VisualStageState['motionMode'];
    colorTone: VisualStageState['colorTone'];
    warmthGrade: number;
    rainOverlay: boolean;
    filmGrain: boolean;
    headline: string;
    subtitle: string;
    fontFamily: VisualStageState['textLayers'][number]['fontFamily'];
    effectLayers: EffectLayer[];
  }
): VisualStageState {
  const scene = BUILTIN_SCENES.find((s) => s.id === opts.sceneId) || BUILTIN_SCENES[0];
  return {
    imageSrc: scene.src,
    imageLabel: scene.label,
    videoClips: [
      {
        id: 'clip-1',
        label: scene.label,
        imageSrc: scene.src,
        durationSec: 12,
      },
      {
        id: 'clip-2',
        label: BUILTIN_SCENES[1].label,
        imageSrc: BUILTIN_SCENES[1].src,
        durationSec: 12,
      },
    ],
    activeVideoClipId: 'clip-1',
    aspectRatio: opts.aspectRatio,
    canvasFit: 'cover',
    canvasZoom: 1,
    canvasOffsetX: 0,
    canvasOffsetY: 0,
    motionMode: opts.motionMode,
    motionIntensity: 0.72,
    motionSpeed: 1,
    warmthGrade: opts.warmthGrade,
    colorTone: opts.colorTone,
    brightness: 1,
    contrast: 1.04,
    saturation: 1,
    exposure: 0,
    sharpen: 0,
    temperature: 0,
    vignetteIntensity: 0.56,
    retouchIntensity: 0.15,
    removeBgEnabled: false,
    removeBgMode: 'edge-fade',
    bgFillType: 'dark',
    bgFillColor: '#0E0C0A',
    overlay: {
      enabled: false,
      label: BUILTIN_SCENES[2].label,
      imageSrc: BUILTIN_SCENES[2].src,
      opacity: 0.55,
      scale: 0.42,
      x: 0.78,
      y: 0.28,
      blendMode: 'screen',
    },
    filmGrain: opts.filmGrain,
    filmDustIntensity: 0.68,
    rainOverlay: opts.rainOverlay,
    rainIntensity: 0.62,
    showWatermark: true,
    watermarkPosition: 'top-left',
    textLayers: [
      {
        id: 'title',
        label: 'Main Title',
        text: opts.headline,
        visible: true,
        fontFamily: opts.fontFamily,
        fontSize: 32,
        color: '#F4EFEA',
        opacity: 0.96,
        bgEnabled: false,
        bgColor: '#0D0C0B',
        bgOpacity: 0.6,
        shadowEnabled: true,
        outlineEnabled: false,
        outlineColor: '#0D0C0B',
        animation: 'fade',
        x: 0.5,
        y: 0.8,
      },
      {
        id: 'subtitle',
        label: 'Subtitle',
        text: opts.subtitle,
        visible: true,
        fontFamily: 'modern',
        fontSize: 18,
        color: '#E59A4C',
        opacity: 0.9,
        bgEnabled: false,
        bgColor: '#0D0C0B',
        bgOpacity: 0.6,
        shadowEnabled: true,
        outlineEnabled: false,
        outlineColor: '#0D0C0B',
        animation: 'slide-up',
        x: 0.5,
        y: 0.89,
      },
    ],
    activeTextLayerId: 'title',
    stickerLayers: [],
    activeStickerLayerId: null,
    captionsEnabled: false,
    captionStyle: 'lofi-bar',
    captions: [],
    transcriptText: '',
    effectLayers: opts.effectLayers,
    activeEffectLayerId: opts.effectLayers[0]?.id ?? null,
  };
}

const DEFAULT_COMMUNITY_TEMPLATES: CommunityTemplateItem[] = [
  {
    id: 'comm-mlc-amber-slowed',
    title: 'Amber Hall Slowed Edit',
    category: 'Slowed + Reverb',
    thumbnailSrc: BUILTIN_SCENES[0].src,
    authorId: 'creator-mlc-official',
    authorName: 'MLC Official',
    authorHandle: '@mlc.official',
    authorEmail: 'studio@mlc-official.app',
    createdAt: Date.now() - 1000 * 60 * 60 * 6,
    usesCount: 142,
    aspectRatio: '9:16',
    demoLoopId: 'midnight-rhodes',
    summaryText: '0.82x Slowed · Amber Grade · Reverb + Film Dust',
    fxSnapshot: {
      ...DEFAULT_FX,
      speed: 0.82,
      reverbMix: 0.48,
      reverbDecay: 3.8,
      lowPassHz: 4200,
      vinylVolume: 0.22,
      rainVolume: 0.14,
      masterVolume: 0.92,
    },
    stageSnapshot: createStarterStageSnapshot({
      sceneId: 'balcony',
      aspectRatio: '9:16',
      motionMode: 'drift',
      colorTone: 'amber',
      warmthGrade: 0.52,
      rainOverlay: false,
      filmGrain: true,
      headline: 'Midnight Session',
      subtitle: 'MLC Official · Slowed + Reverb',
      fontFamily: 'editorial',
      effectLayers: [
        {
          id: 'seed-fx-reverb',
          kind: 'reverb',
          category: 'audio',
          name: 'Reverb',
          enabled: true,
          intensity: 0.48,
          param2: 0.55,
          param3: 0.5,
        },
        {
          id: 'seed-fx-dust',
          kind: 'vis-dust',
          category: 'visual',
          name: 'Film Dust',
          enabled: true,
          intensity: 0.68,
          param2: 0.5,
          param3: 0.5,
        },
      ],
    }),
  },
  {
    id: 'comm-rain-bangla-card',
    title: 'Monsoon Bangla Lyric Cut',
    category: 'Bangla Lyrics',
    thumbnailSrc: BUILTIN_SCENES[1].src,
    authorId: 'creator-mlc-official',
    authorName: 'MLC Official',
    authorHandle: '@mlc.official',
    authorEmail: 'studio@mlc-official.app',
    createdAt: Date.now() - 1000 * 60 * 60 * 19,
    usesCount: 98,
    aspectRatio: '4:5',
    demoLoopId: 'rainy-piano',
    summaryText: '4:5 Portrait · Bangla Serif · Visual Rain + Super Reverb',
    fxSnapshot: {
      ...DEFAULT_FX,
      speed: 0.78,
      reverbMix: 0.56,
      reverbDecay: 4.5,
      lowPassHz: 2800,
      vinylVolume: 0.18,
      rainVolume: 0.58,
      masterVolume: 0.92,
    },
    stageSnapshot: createStarterStageSnapshot({
      sceneId: 'rainy-study',
      aspectRatio: '4:5',
      motionMode: 'zoom',
      colorTone: 'indigo',
      warmthGrade: 0.34,
      rainOverlay: true,
      filmGrain: true,
      headline: 'বৃষ্টির রাত',
      subtitle: 'MLC Official · Acoustic Edit',
      fontFamily: 'bengali-serif',
      effectLayers: [
        {
          id: 'seed-fx-super-rev',
          kind: 'super-reverb',
          category: 'audio',
          name: 'Super Reverb',
          enabled: true,
          intensity: 0.65,
          param2: 0.82,
          param3: 0.5,
        },
        {
          id: 'seed-fx-rain',
          kind: 'vis-rain',
          category: 'visual',
          name: 'Visual Rain',
          enabled: true,
          intensity: 0.64,
          param2: 0.55,
          param3: 0.5,
        },
      ],
    }),
  },
  {
    id: 'comm-vhs-cassette-mix',
    title: 'Analog Cassette VHS Cut',
    category: 'Retro VHS',
    thumbnailSrc: BUILTIN_SCENES[2].src,
    authorId: 'creator-tape-atelier',
    authorName: 'Tape Atelier',
    authorHandle: '@tape.atelier',
    authorEmail: 'tape.atelier@gmail.com',
    createdAt: Date.now() - 1000 * 60 * 60 * 42,
    usesCount: 74,
    aspectRatio: '16:9',
    demoLoopId: 'cassette-guitar',
    summaryText: '16:9 Cinema · Warm Tape · VHS Scanlines + Echo',
    fxSnapshot: {
      ...DEFAULT_FX,
      speed: 0.9,
      reverbMix: 0.26,
      reverbDecay: 2.1,
      lowPassHz: 2200,
      vinylVolume: 0.46,
      rainVolume: 0.0,
      masterVolume: 0.94,
    },
    stageSnapshot: createStarterStageSnapshot({
      sceneId: 'warm-tape',
      aspectRatio: '16:9',
      motionMode: 'pulse',
      colorTone: 'sepia',
      warmthGrade: 0.74,
      rainOverlay: false,
      filmGrain: true,
      headline: 'Analog Echo',
      subtitle: 'Tape Warmth · VHS Grade',
      fontFamily: 'mono',
      effectLayers: [
        {
          id: 'seed-fx-warmth',
          kind: 'lofi-warmth',
          category: 'audio',
          name: 'Lo-Fi / Vinyl Warmth',
          enabled: true,
          intensity: 0.62,
          param2: 0.55,
          param3: 0.4,
        },
        {
          id: 'seed-fx-vhs',
          kind: 'vis-vhs',
          category: 'visual',
          name: 'Subtle Glitch / VHS',
          enabled: true,
          intensity: 0.58,
          param2: 0.48,
          param3: 0.5,
        },
      ],
    }),
  },
];

function fallbackSceneForLabel(label?: string): string {
  const matched = BUILTIN_SCENES.find((s) => s.label === label);
  return matched ? matched.src : BUILTIN_SCENES[0].src;
}

/**
 * Blob object URLs created in a previous browser session cannot resolve after reload.
 * Replace stale persisted blob: URLs with their matching built-in scene asset so images never render broken.
 */
export function sanitizePersistedStage(stage: VisualStageState): VisualStageState {
  const safeImageSrc =
    stage.imageSrc && !stage.imageSrc.startsWith('blob:')
      ? stage.imageSrc
      : fallbackSceneForLabel(stage.imageLabel);

  return {
    ...stage,
    exposure: typeof stage.exposure === 'number' ? stage.exposure : 0,
    sharpen: typeof stage.sharpen === 'number' ? stage.sharpen : 0,
    temperature: typeof stage.temperature === 'number' ? stage.temperature : 0,
    hueDeg: typeof stage.hueDeg === 'number' ? stage.hueDeg : 0,
    imageSrc: safeImageSrc,
    videoClips: (stage.videoClips || []).map((clip) => ({
      ...clip,
      imageSrc:
        clip.imageSrc && !clip.imageSrc.startsWith('blob:')
          ? clip.imageSrc
          : fallbackSceneForLabel(clip.label),
    })),
    overlay: stage.overlay
      ? {
          ...stage.overlay,
          imageSrc:
            stage.overlay.imageSrc && !stage.overlay.imageSrc.startsWith('blob:')
              ? stage.overlay.imageSrc
              : BUILTIN_SCENES[2].src,
          mask: stage.overlay.mask ?? {
            shape: 'none',
            feather: 0.28,
            size: 0.72,
            angleDeg: 0,
          },
        }
      : stage.overlay,
  };
}

/**
 * Converts a blob: URL or oversized data URL into a compact persistent JPEG data URL
 * so published template covers and user avatars persist safely across page reloads.
 */
export async function captureSafeDataUrl(
  src: string,
  maxWidth = 640,
  quality = 0.82
): Promise<string> {
  if (!src) return BUILTIN_SCENES[0].src;
  if (!src.startsWith('blob:') && !src.startsWith('data:')) {
    return src;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(BUILTIN_SCENES[0].src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(BUILTIN_SCENES[0].src);
      }
    };
    img.onerror = () => resolve(BUILTIN_SCENES[0].src);
    img.src = src;
  });
}

export function loadSavedProjects(): SavedStudioProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedStudioProject => Boolean(item && item.id && item.stage))
      .map((item) => {
        const sanitizedStage = sanitizePersistedStage(item.stage);
        const safeThumb =
          item.thumbnailSrc && !item.thumbnailSrc.startsWith('blob:')
            ? item.thumbnailSrc
            : sanitizedStage.imageSrc;
        return {
          ...item,
          fx: { ...DEFAULT_FX, ...(item.fx || {}) },
          stage: sanitizedStage,
          thumbnailSrc: safeThumb,
        };
      });
  } catch {
    return [];
  }
}

export function saveProjectsList(projects: SavedStudioProject[]): void {
  try {
    const sanitized = projects.slice(0, 24).map((p) => {
      const sanitizedStage = sanitizePersistedStage(p.stage);
      const safeThumb =
        p.thumbnailSrc && !p.thumbnailSrc.startsWith('blob:')
          ? p.thumbnailSrc
          : sanitizedStage.imageSrc;
      return {
        ...p,
        stage: sanitizedStage,
        thumbnailSrc: safeThumb,
      };
    });
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadTrashedProjects(): TrashedStudioProject[] {
  try {
    const raw = localStorage.getItem(TRASH_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is TrashedStudioProject => Boolean(item && item.id && item.stage))
      .map((item) => {
        const sanitizedStage = sanitizePersistedStage(item.stage);
        const safeThumb =
          item.thumbnailSrc && !item.thumbnailSrc.startsWith('blob:')
            ? item.thumbnailSrc
            : sanitizedStage.imageSrc;
        return {
          ...item,
          deletedAt: typeof item.deletedAt === 'number' ? item.deletedAt : Date.now(),
          fx: { ...DEFAULT_FX, ...(item.fx || {}) },
          stage: sanitizedStage,
          thumbnailSrc: safeThumb,
        };
      });
  } catch {
    return [];
  }
}

export function saveTrashedProjects(projects: TrashedStudioProject[]): void {
  try {
    const sanitized = projects.slice(0, 30).map((p) => {
      const sanitizedStage = sanitizePersistedStage(p.stage);
      const safeThumb =
        p.thumbnailSrc && !p.thumbnailSrc.startsWith('blob:')
          ? p.thumbnailSrc
          : sanitizedStage.imageSrc;
      return {
        ...p,
        stage: sanitizedStage,
        thumbnailSrc: safeThumb,
      };
    });
    localStorage.setItem(TRASH_PROJECTS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadInboxItems(): InboxNotification[] {
  try {
    const raw = localStorage.getItem(INBOX_STORAGE_KEY);
    if (!raw) return DEFAULT_INBOX_ITEMS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_INBOX_ITEMS;
    return parsed;
  } catch {
    return DEFAULT_INBOX_ITEMS;
  }
}

export function saveInboxItems(items: InboxNotification[]): void {
  try {
    localStorage.setItem(INBOX_STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadStudioPrefs(): UserStudioPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_USER_PREFERENCES,
      ...(parsed || {}),
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function saveStudioPrefs(prefs: UserStudioPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function normalizeCreatorAccount(raw: CreatorAccount): CreatorAccount {
  const email = (raw.email || '').trim().toLowerCase();
  const tier = getAccountTier(email);
  return {
    ...raw,
    email,
    tier,
    followersCount: typeof raw.followersCount === 'number' ? raw.followersCount : 0,
    followingCount: typeof raw.followingCount === 'number' ? raw.followingCount : 0,
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
  };
}

export function loadCreatorAccount(): CreatorAccount | null {
  try {
    const raw = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email) return null;
    return normalizeCreatorAccount(parsed as CreatorAccount);
  } catch {
    return null;
  }
}

export function loadKnownAccountByEmail(email: string): CreatorAccount | null {
  try {
    const raw = localStorage.getItem(KNOWN_ACCOUNTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, CreatorAccount>;
    const found = map[email.trim().toLowerCase()];
    return found ? normalizeCreatorAccount(found) : null;
  } catch {
    return null;
  }
}

export function saveCreatorAccount(account: CreatorAccount | null): void {
  try {
    if (!account) {
      localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
      return;
    }
    const normalized = normalizeCreatorAccount(account);
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, JSON.stringify(normalized));
    const rawKnown = localStorage.getItem(KNOWN_ACCOUNTS_KEY);
    const known: Record<string, CreatorAccount> = rawKnown ? JSON.parse(rawKnown) : {};
    known[normalized.email] = normalized;
    localStorage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(known));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadCommunityTemplates(): CommunityTemplateItem[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_TEMPLATES_KEY);
    if (!raw) return DEFAULT_COMMUNITY_TEMPLATES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_COMMUNITY_TEMPLATES;
    return parsed.map((item: CommunityTemplateItem) => ({
      ...item,
      thumbnailSrc:
        item.thumbnailSrc && !item.thumbnailSrc.startsWith('blob:')
          ? item.thumbnailSrc
          : BUILTIN_SCENES[0].src,
      stageSnapshot: sanitizePersistedStage(item.stageSnapshot),
      fxSnapshot: { ...DEFAULT_FX, ...(item.fxSnapshot || {}) },
    }));
  } catch {
    return DEFAULT_COMMUNITY_TEMPLATES;
  }
}

export function saveCommunityTemplates(items: CommunityTemplateItem[]): void {
  try {
    const cleaned = items.slice(0, 40).map((item) => ({
      ...item,
      stageSnapshot: sanitizePersistedStage(item.stageSnapshot),
    }));
    localStorage.setItem(COMMUNITY_TEMPLATES_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadCustomPresets(): CustomStudioPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomStudioPreset => Boolean(item && item.id && item.name)
    );
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: CustomStudioPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets.slice(0, 30)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function formatProjectDateTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) return `Today, ${timeStr}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) return `Yesterday, ${timeStr}`;

  const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${dateStr}, ${timeStr}`;
}

export function formatDurationMmSs(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function estimateProjectSizeBytes(proj: SavedStudioProject): number {
  if (typeof proj.fileSizeBytes === 'number' && proj.fileSizeBytes > 0) {
    return proj.fileSizeBytes;
  }
  const duration = Math.max(
    4,
    proj.durationSec ?? proj.stage.videoClips.reduce((sum, clip) => sum + clip.durationSec, 0)
  );
  const clipFactor = Math.max(1, proj.stage.videoClips.length) * 2.2;
  const fxFactor = proj.stage.effectLayers.length * 1.1;
  const resScaleMap: Record<string, number> = {
    '480p': 0.7,
    '720p': 1.0,
    '1080p': 1.55,
    '2k': 2.25,
    '4k': 3.25,
  };
  const resFactor = resScaleMap[proj.exportConfig?.resolution || '720p'] ?? 1.0;
  const mb = (duration * 0.62 + clipFactor + fxFactor) * resFactor;
  return Math.round(mb * 1024 * 1024);
}

export function formatFileSizeMb(bytes: number): string {
  const mb = Math.max(0.1, bytes / (1024 * 1024));
  return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

export function inferProjectSourceTag(proj: SavedStudioProject): ProjectSourceTag {
  if (proj.sourceTag) return proj.sourceTag;
  if (proj.trackName.toLowerCase().includes('mic recording')) return 'camera';
  if (proj.stage.effectLayers.some((l) => l.id.startsWith('tpl-fx-'))) return 'template';
  if (
    proj.stage.videoClips.length <= 1 &&
    proj.stage.motionMode === 'static' &&
    !proj.stage.rainOverlay
  ) {
    return 'photo';
  }
  return 'video';
}

