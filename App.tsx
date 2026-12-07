import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Pause,
  Play,
  Redo2,
  Repeat,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  createDemoLofiBuffer,
  detectAudioBeats,
  extractWaveformPeaks,
  LofiAudioEngine,
} from './audio/lofiEngine';
import { BottomToolbar } from './components/BottomToolbar';
import { HomeLauncher } from './components/HomeLauncher';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AudioTab } from './components/tabs/AudioTab';
import { EffectsTab } from './components/tabs/EffectsTab';
import { ExportTab } from './components/tabs/ExportTab';
import {
  AdjustPanel,
  AspectRatioPanel,
  AudioBeatsPanel,
  AudioRecordPanel,
  AudioVoiceToolsPanel,
  BackgroundPanel,
  CaptionPanel,
  EditClipPanel,
  FilterPanel,
  StickerPanel,
  TranscriptPanel,
  VideoOverlayPanel,
  VideoQualityPanel,
} from './components/tabs/StudioSubPanels';
import { TextTab } from './components/tabs/TextTab';
import { TimelinePanel } from './components/TimelinePanel';
import { VisualStage } from './components/VisualStage';
import { formatTimecode } from './components/WaveformScrubber';
import {
  captureSafeDataUrl,
  loadCommunityTemplates,
  loadCreatorAccount,
  loadCustomPresets,
  loadInboxItems,
  loadKnownAccountByEmail,
  loadSavedProjects,
  loadStudioPrefs,
  loadTrashedProjects,
  sanitizePersistedStage,
  saveCommunityTemplates,
  saveCreatorAccount,
  saveCustomPresets,
  saveInboxItems,
  saveProjectsList,
  saveStudioPrefs,
  saveTrashedProjects,
} from './data/homeStorage';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { useOnlineAssets } from './hooks/useOnlineAssets';
import { BUILTIN_SCENES, CLEAN_BASIC_PRESET, DEFAULT_FX } from './data/presets';
import {
  calculateEffectiveProjectDuration,
  collectActiveProItems,
  EXPORT_BITRATE_STOPS,
  EXPORT_FPS_STOPS,
  EXPORT_RESOLUTION_STOPS,
  getAccountTier,
  isProResolution,
  NORMAL_WATERMARK_FREE_MAX_SEC,
  resolveWatermarkPolicy,
  type AccountTier,
  type AudioFxState,
  type AudioLayerToolId,
  type AudioTrackMeta,
  type CommunityTemplateItem,
  type CreatorAccount,
  type CustomStudioPreset,
  type DemoLoopId,
  type EffectLayer,
  type HomeNavTabId,
  type InboxNotification,
  type NewProjectConfig,
  type ProjectSourceTag,
  type ProjectStorageSection,
  type RootToolTabId,
  type SavedStudioProject,
  type StudioPreset,
  type TemplateCategory,
  type TimelineLayerFocus,
  type TrashedStudioProject,
  type UserStudioPreferences,
  type VideoClip,
  type VideoExportConfig,
  type VideoLayerToolId,
  type VideoTemplatePreset,
  type VisualStageState,
} from './types/studio';

function createInitialStage(): VisualStageState {
  return {
    imageSrc: BUILTIN_SCENES[0].src,
    imageLabel: BUILTIN_SCENES[0].label,
    videoClips: [
      {
        id: 'clip-1',
        label: BUILTIN_SCENES[0].label,
        imageSrc: BUILTIN_SCENES[0].src,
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
    aspectRatio: '16:9',
    canvasFit: 'cover',
    canvasZoom: 1,
    canvasOffsetX: 0,
    canvasOffsetY: 0,
    motionMode: 'drift',
    motionIntensity: 0.72,
    motionSpeed: 1.0,
    warmthGrade: 0.45,
    colorTone: 'amber',
    brightness: 1,
    contrast: 1,
    saturation: 1,
    exposure: 0,
    sharpen: 0,
    temperature: 0,
    hueDeg: 0,
    vignetteIntensity: 0.52,
    retouchIntensity: 0,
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
      mask: {
        shape: 'none',
        feather: 0.28,
        size: 0.72,
        angleDeg: 0,
        invert: false,
      },
    },
    filmGrain: true,
    filmDustIntensity: 0.65,
    rainOverlay: false,
    rainIntensity: 0.6,
    showWatermark: true,
    watermarkPosition: 'top-left',
    textLayers: [
      {
        id: 'title',
        label: 'Main Title',
        text: 'Midnight Rhodes',
        visible: true,
        fontFamily: 'editorial',
        fontSize: 32,
        color: '#F4EFEA',
        opacity: 0.96,
        bgEnabled: false,
        bgColor: '#0D0C0B',
        bgOpacity: 0.6,
        shadowEnabled: true,
        outlineEnabled: false,
        outlineColor: '#0D0C0B',
        animation: 'none',
        x: 0.5,
        y: 0.81,
      },
      {
        id: 'subtitle',
        label: 'Subtitle',
        text: 'Slowed + Reverb Session',
        visible: true,
        fontFamily: 'modern',
        fontSize: 18,
        color: '#E59A4C',
        opacity: 0.88,
        bgEnabled: false,
        bgColor: '#0D0C0B',
        bgOpacity: 0.6,
        shadowEnabled: true,
        outlineEnabled: false,
        outlineColor: '#0D0C0B',
        animation: 'none',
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
    effectLayers: [],
    activeEffectLayerId: null,
  };
}

interface HistorySnapshot {
  stage: VisualStageState;
  fx: AudioFxState;
}

function formatHz(hz: number): string {
  if (hz >= 1000) {
    return `${(hz / 1000).toFixed(1)} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export default function App() {
  const engineRef = useRef<LofiAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new LofiAudioEngine(DEFAULT_FX);
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const extractAudioInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const addClipInputRef = useRef<HTMLInputElement | null>(null);
  const replaceClipInputRef = useRef<HTMLInputElement | null>(null);
  const overlayInputRef = useRef<HTMLInputElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);
  const decodeSeqRef = useRef(0);
  const lastHistoryPushAtRef = useRef(0);
  const activeProjectIdRef = useRef<string>(`proj-${Date.now().toString(36)}`);
  const activeProjectTitleRef = useRef<string | undefined>(undefined);
  const activeProjectSourceTagRef = useRef<ProjectSourceTag | undefined>(undefined);
  const activeProjectSectionRef = useRef<ProjectStorageSection>('local');
  const projectDirtyRef = useRef<boolean>(false);
  const thumbCacheRef = useRef<Map<string, string>>(new Map());

  // Studio view: starts on Home Launcher so "New Project" and bottom tabs are accessible
  const { isOnline, isChecking: isCheckingNetwork, recheckConnection } = useNetworkStatus();
  const onlineAssets = useOnlineAssets(isOnline, recheckConnection);
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;
  const onlineAssetsRef = useRef(onlineAssets);
  onlineAssetsRef.current = onlineAssets;
  const [viewMode, setViewMode] = useState<'home' | 'editor'>('home');
  const [homeTab, setHomeTab] = useState<HomeNavTabId>('edit');
  const [hasOpenedEditor, setHasOpenedEditor] = useState(true);
  const [studioPrefs, setStudioPrefs] = useState<UserStudioPreferences>(() => loadStudioPrefs());
  const [savedProjects, setSavedProjects] = useState<SavedStudioProject[]>(() =>
    loadSavedProjects()
  );
  const [trashedProjects, setTrashedProjects] = useState<TrashedStudioProject[]>(() =>
    loadTrashedProjects()
  );
  const [inboxItems, setInboxItems] = useState<InboxNotification[]>(() => loadInboxItems());
  const [creatorAccount, setCreatorAccount] = useState<CreatorAccount | null>(() =>
    loadCreatorAccount()
  );
  const [communityTemplates, setCommunityTemplates] = useState<CommunityTemplateItem[]>(() =>
    loadCommunityTemplates()
  );

  const [fx, setFx] = useState<AudioFxState>(DEFAULT_FX);
  const [stage, setStageRaw] = useState<VisualStageState>(() => {
    const initial = createInitialStage();
    const prefs = loadStudioPrefs();
    return {
      ...initial,
      aspectRatio: prefs.defaultAspectRatio,
      showWatermark: prefs.defaultWatermark,
    };
  });
  const [activePresetId, setActivePresetId] = useState<string>('dreamy-slowed');

  // Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  // CapCut-style Toolbar Navigation State
  const [layerFocus, setLayerFocus] = useState<TimelineLayerFocus>('root');
  const [activeRootTab, setActiveRootTab] = useState<RootToolTabId>('edit');
  const [activeAudioTool, setActiveAudioTool] = useState<AudioLayerToolId>('speed');
  const [activeVideoTool, setActiveVideoTool] = useState<VideoLayerToolId>('animation');
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [qualityProNotice, setQualityProNotice] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [waveformResetSeq, setWaveformResetSeq] = useState(0);
  const [isAudioLoading, setIsAudioLoading] = useState(true);
  const [audioStatusMsg, setAudioStatusMsg] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isVideoRecording, setIsVideoRecording] = useState(false);
  const [textAnimResetSeq, setTextAnimResetSeq] = useState(0);
  const [playheadDisplaySec, setPlayheadDisplaySec] = useState(0);
  const timecodeElRef = useRef<HTMLSpanElement | null>(null);

  const [peaks, setPeaks] = useState<number[]>(() =>
    Array.from({ length: 110 }, (_, i) => 0.25 + 0.4 * Math.abs(Math.sin(i * 0.25)))
  );
  const [beatsEnabled, setBeatsEnabled] = useState(false);
  const [snapToBeat, setSnapToBeat] = useState(true);
  const [detectedBpm, setDetectedBpm] = useState(80);
  const [beatMarkers, setBeatMarkers] = useState<number[]>([]);
  const [customPresets, setCustomPresets] = useState<CustomStudioPreset[]>(() =>
    loadCustomPresets()
  );

  const [trackMeta, setTrackMeta] = useState<AudioTrackMeta>({
    name: 'Midnight Rhodes (Demo Loop)',
    duration: 24,
    sampleRate: 44100,
    channels: 2,
    isDemo: true,
    demoId: 'midnight-rhodes',
  });

  const [customScene, setCustomScene] = useState<{ label: string; src: string } | null>(
    null
  );

  const [exportConfig, setExportConfig] = useState<VideoExportConfig>(() => {
    const prefs = loadStudioPrefs();
    return {
      mode: 'video',
      resolution: prefs.defaultResolution,
      fps: prefs.defaultFps,
      bitrateMbps: 10,
      format: 'auto',
      quality: 'high',
      clipLength: 'full',
      fastExport: true,
    };
  });

  const stageRef = useRef(stage);
  stageRef.current = stage;
  const fxRef = useRef(fx);
  fxRef.current = fx;
  const trackMetaRef = useRef(trackMeta);
  trackMetaRef.current = trackMeta;
  const exportConfigRef = useRef(exportConfig);
  exportConfigRef.current = exportConfig;

  const accountTier: AccountTier = useMemo(
    () => getAccountTier(creatorAccount?.email),
    [creatorAccount?.email]
  );

  const effectiveDurationSec = useMemo(
    () => calculateEffectiveProjectDuration(stage, fx, trackMeta.duration),
    [stage, fx, trackMeta.duration]
  );

  const activeProItems = useMemo(
    () => collectActiveProItems(stage, fx, exportConfig),
    [stage, fx, exportConfig]
  );

  const exportDurationForWatermark = useMemo(() => {
    const rawTarget =
      exportConfig.clipLength === 'full'
        ? effectiveDurationSec
        : Number(exportConfig.clipLength);
    return exportConfig.mode === 'gif'
      ? Math.min(10, Math.max(2, rawTarget))
      : rawTarget;
  }, [exportConfig.clipLength, exportConfig.mode, effectiveDurationSec]);

  const effectiveStageWatermark = useMemo(() => {
    const targetSec =
      showExportPanel || isVideoRecording
        ? exportDurationForWatermark
        : effectiveDurationSec;
    return resolveWatermarkPolicy({
      accountTier,
      effectiveDurationSec: targetSec,
      requestedWatermark: stage.showWatermark,
    }).showWatermark;
  }, [
    accountTier,
    effectiveDurationSec,
    exportDurationForWatermark,
    isVideoRecording,
    showExportPanel,
    stage.showWatermark,
  ]);

  const prevOverLimitRef = useRef<boolean>(effectiveDurationSec > NORMAL_WATERMARK_FREE_MAX_SEC);
  const prevAccountTierRef = useRef<AccountTier>(accountTier);

  // Enforce Normal vs Premium watermark policy dynamically as duration/tier changes (PRO items remain previewable until export)
  useEffect(() => {
    const isOverLimit = effectiveDurationSec > NORMAL_WATERMARK_FREE_MAX_SEC;
    if (accountTier === 'premium') {
      setQualityProNotice(null);
      if (stageRef.current.showWatermark) {
        setStageRaw((prev) => ({ ...prev, showWatermark: false }));
      }
    } else {
      if (isOverLimit && !stageRef.current.showWatermark) {
        setStageRaw((prev) => ({ ...prev, showWatermark: true }));
      } else if (
        !isOverLimit &&
        stageRef.current.showWatermark &&
        (prevOverLimitRef.current || prevAccountTierRef.current === 'premium')
      ) {
        setStageRaw((prev) => ({ ...prev, showWatermark: false }));
      }
    }
    prevOverLimitRef.current = isOverLimit;
    prevAccountTierRef.current = accountTier;
  }, [accountTier, effectiveDurationSec]);

  const pushHistorySnapshot = useCallback((nextStage: VisualStageState, nextFx: AudioFxState) => {
    const now = Date.now();
    // Coalesce rapid slider drags (< 450ms) so Undo steps back cleanly per gesture
    setUndoStack((prev) => {
      if (now - lastHistoryPushAtRef.current < 450 && prev.length > 0) {
        return prev;
      }
      lastHistoryPushAtRef.current = now;
      return [...prev.slice(-24), { stage: stageRef.current, fx: fxRef.current }];
    });
    setRedoStack([]);
    void nextStage;
    void nextFx;
  }, []);

  const setStage: React.Dispatch<React.SetStateAction<VisualStageState>> = useCallback(
    (updater) => {
      setStageRaw((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (next !== prev) {
          pushHistorySnapshot(next, fxRef.current);
        }
        return next;
      });
    },
    [pushHistorySnapshot]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r.slice(-24), { stage: stageRef.current, fx: fxRef.current }]);
      setStageRaw(last.stage);
      setFx(last.fx);
      engineRef.current?.updateFx(last.fx);
      engineRef.current?.updateEffectLayers(last.stage.effectLayers);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u.slice(-24), { stage: stageRef.current, fx: fxRef.current }]);
      setStageRaw(next.stage);
      setFx(next.fx);
      engineRef.current?.updateFx(next.fx);
      engineRef.current?.updateEffectLayers(next.stage.effectLayers);
      return prev.slice(0, -1);
    });
  }, []);

  // Sync Loop & Effect Layers
  useEffect(() => {
    engineRef.current?.setLoop(loopEnabled);
  }, [loopEnabled]);

  useEffect(() => {
    engineRef.current?.updateEffectLayers(stage.effectLayers);
  }, [stage.effectLayers]);

  // Lightweight DOM-only playhead timecode sync (zero React re-renders during playback)
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      if (engineRef.current && timecodeElRef.current) {
        timecodeElRef.current.textContent = formatTimecode(engineRef.current.getCurrentTime());
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const subtitleSummary = useMemo(() => {
    const revPct = Math.round(fx.reverbMix * 100);
    return `${fx.speed.toFixed(2)}x · ${revPct}% reverb · ${formatHz(fx.lowPassHz)}`;
  }, [fx.speed, fx.reverbMix, fx.lowPassHz]);

  const updateTitleLayerText = useCallback((nextTitle: string) => {
    setStageRaw((prev) => ({
      ...prev,
      textLayers: prev.textLayers.map((layer) =>
        layer.id === 'title' ? { ...layer, text: nextTitle } : layer
      ),
    }));
  }, []);

  const loadDemoTrack = useCallback(
    async (
      loopId: DemoLoopId = 'midnight-rhodes',
      autoPlay = false,
      preserveStageAndTrim = false
    ) => {
      if (!isOnlineRef.current) {
        if (!preserveStageAndTrim && !engineRef.current?.getBuffer()) {
          setTrackMeta({
            name: 'No Local Audio Loaded',
            duration: 15,
            sampleRate: 44100,
            channels: 2,
            isDemo: false,
          });
        }
        setIsAudioLoading(false);
        setAudioError(null);
        setAudioStatusMsg(
          'Offline Mode · Upload your own MP3/WAV for local editing.'
        );
        return;
      }

      const seq = ++decodeSeqRef.current;
      const fallbackNames: Record<DemoLoopId, string> = {
        'midnight-rhodes': 'Midnight Rhodes',
        'rainy-piano': 'Rainy Felt Piano',
        'cassette-guitar': 'Cassette Guitar',
      };
      const loopOpt = onlineAssetsRef.current.demoLoops.find((l) => l.id === loopId) || {
        id: loopId,
        name: fallbackNames[loopId],
        subtitle: '',
        durationSec: 24,
      };
      setIsAudioLoading(true);
      setAudioError(null);
      setAudioStatusMsg(autoPlay ? `Loading ${loopOpt.name}…` : null);
      try {
        const buffer = await createDemoLofiBuffer(loopOpt.id);
        if (seq !== decodeSeqRef.current) return;
        const engine = engineRef.current;
        if (!engine) return;
        engine.setBuffer(buffer);
        setFx((prev) => {
          const next =
            preserveStageAndTrim && prev.trimEnd > 0.2
              ? prev
              : {
                  ...prev,
                  trimStart: 0,
                  trimEnd: buffer.duration,
                };
          engine.updateFx(next);
          return next;
        });
        setPeaks(extractWaveformPeaks(buffer, 110));
        const detected = detectAudioBeats(buffer);
        setDetectedBpm(detected.bpm);
        setBeatMarkers(detected.beats);
        setTrackMeta({
          name: `${loopOpt.name} (Demo Loop)`,
          duration: buffer.duration,
          sampleRate: buffer.sampleRate,
          channels: buffer.numberOfChannels,
          isDemo: true,
          demoId: loopOpt.id,
        });
        if (!preserveStageAndTrim) {
          updateTitleLayerText(loopOpt.name);
        }
        setWaveformResetSeq((n) => n + 1);
        setPlayheadDisplaySec(0);

        if (autoPlay) {
          const res = await engine.play(0);
          if (res.started) {
            setIsPlaying(true);
            setAudioStatusMsg(null);
          } else {
            setIsPlaying(false);
            setAudioStatusMsg('Demo ready — tap Play to listen.');
          }
        } else {
          setIsPlaying(false);
          setAudioStatusMsg(null);
        }
      } catch {
        if (seq === decodeSeqRef.current) {
          setAudioStatusMsg(null);
          setAudioError('Could not initialize the demo audio buffer.');
        }
      } finally {
        if (seq === decodeSeqRef.current) {
          setIsAudioLoading(false);
        }
      }
    },
    [updateTitleLayerText]
  );

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setOnEnded(() => {
      setIsPlaying(false);
      setPlayheadDisplaySec(engine.getCurrentTime());
      setWaveformResetSeq((n) => n + 1);
    });
    engine.setOnInterrupted(() => {
      setIsPlaying(false);
      setPlayheadDisplaySec(engine.getCurrentTime());
      setWaveformResetSeq((n) => n + 1);
      setAudioStatusMsg('Audio playback paused by browser — press Play to resume.');
    });
    void loadDemoTrack('midnight-rhodes', false);

    return () => {
      for (const u of createdUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      engine.dispose();
    };
  }, [loadDemoTrack]);

  // If app booted offline without an audio buffer and later comes back online with assets ready,
  // load the online starter loop automatically unless user already uploaded custom audio.
  useEffect(() => {
    if (
      onlineAssets.isAvailable &&
      !engineRef.current?.getBuffer() &&
      trackMetaRef.current.name === 'No Local Audio Loaded'
    ) {
      void loadDemoTrack('midnight-rhodes', false);
    }
  }, [onlineAssets.isAvailable, loadDemoTrack]);

  const togglePlayback = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || isAudioLoading) return;
    engine.unlock();
    setAudioError(null);

    if (engine.isPlaying()) {
      engine.pause();
      setIsPlaying(false);
      setPlayheadDisplaySec(engine.getCurrentTime());
      setAudioStatusMsg(null);
    } else {
      const res = await engine.play();
      if (res.started) {
        setIsPlaying(true);
        setAudioStatusMsg(null);
      } else if (res.reason === 'blocked') {
        setIsPlaying(false);
        setAudioStatusMsg('Browser paused autoplay — press Play again to start audio.');
      } else {
        setIsPlaying(false);
        setAudioError('No audio track is loaded yet.');
      }
    }
  }, [isAudioLoading]);

  // Spacebar shortcut & Undo/Redo keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (viewMode === 'editor' && e.code === 'Space') {
        e.preventDefault();
        void togglePlayback();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, togglePlayback, handleUndo, handleRedo]);

  const registerObjectUrl = (file: File): string => {
    const url = URL.createObjectURL(file);
    createdUrlsRef.current.push(url);
    return url;
  };

  const openAudioPicker = () => {
    engineRef.current?.unlock();
    audioInputRef.current?.click();
  };

  const openExtractVideoAudioPicker = () => {
    engineRef.current?.unlock();
    extractAudioInputRef.current?.click();
  };

  const applyDecodedAudioBuffer = async (buffer: AudioBuffer, name: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setBuffer(buffer);
    setFx((prev) => {
      const next = { ...prev, trimStart: 0, trimEnd: buffer.duration };
      engine.updateFx(next);
      return next;
    });
    setPeaks(extractWaveformPeaks(buffer, 110));
    const detected = detectAudioBeats(buffer);
    setDetectedBpm(detected.bpm);
    setBeatMarkers(detected.beats);
    setTrackMeta({
      name,
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
      isDemo: false,
    });
    const cleanTitle = name.replace(/\.[^/.]+$/, '');
    updateTitleLayerText(cleanTitle || 'Custom Track');
    setWaveformResetSeq((n) => n + 1);
    setPlayheadDisplaySec(0);
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = formatTimecode(0);
    }

    const res = await engine.play(0);
    if (res.started) {
      setIsPlaying(true);
      setAudioStatusMsg(null);
    } else {
      setIsPlaying(false);
      setAudioStatusMsg(`Loaded "${name}" — press Play to listen.`);
    }
  };

  const handleAudioFile = async (file: File) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlock();

    const seq = ++decodeSeqRef.current;
    setAudioError(null);
    setAudioStatusMsg(`Preparing audio: "${file.name}"…`);
    setIsAudioLoading(true);

    if (file.type && !file.type.startsWith('audio/') && !file.type.startsWith('video/')) {
      setIsAudioLoading(false);
      setAudioStatusMsg(null);
      setAudioError(
        `"${file.name}" is not an audio file. Please choose MP3, WAV, FLAC, M4A, or OGG.`
      );
      return;
    }

    try {
      const buffer = await engine.decodeAudioFile(file);
      if (seq !== decodeSeqRef.current) return;
      await applyDecodedAudioBuffer(buffer, file.name);
    } catch (err) {
      if (seq !== decodeSeqRef.current) return;
      setIsPlaying(engine.isPlaying());
      setAudioStatusMsg(null);
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setAudioError(`Could not decode "${file.name}"${detail}.`);
    } finally {
      if (seq === decodeSeqRef.current) {
        setIsAudioLoading(false);
      }
    }
  };

  const handleExtractAudioFromVideoFile = async (file: File) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlock();

    const seq = ++decodeSeqRef.current;
    setAudioError(null);
    setAudioStatusMsg(`Extracting audio from "${file.name}"…`);
    setIsAudioLoading(true);

    try {
      const buffer = await engine.extractAudioFromVideoFile(file);
      if (seq !== decodeSeqRef.current) return;
      const base = file.name.replace(/\.[^/.]+$/, '');
      await applyDecodedAudioBuffer(buffer, `${base} (Audio).wav`);
      setAudioStatusMsg(`Audio extracted from "${file.name}" onto Audio track.`);
    } catch (err) {
      if (seq !== decodeSeqRef.current) return;
      setIsPlaying(engine.isPlaying());
      setAudioStatusMsg(null);
      const detail = err instanceof Error && err.message ? err.message : 'Could not extract audio.';
      setAudioError(detail);
    } finally {
      if (seq === decodeSeqRef.current) {
        setIsAudioLoading(false);
      }
    }
  };

  const handleRecordedBlob = async (blob: Blob) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlock();
    setIsAudioLoading(true);
    setAudioError(null);
    try {
      const buffer = await engine.decodeAudioBlob(blob);
      await applyDecodedAudioBuffer(buffer, 'Mic Recording.wav');
      setAudioStatusMsg('Microphone recording loaded into Audio track.');
    } catch {
      setAudioError('Could not decode recorded microphone clip.');
    } finally {
      setIsAudioLoading(false);
    }
  };

  const handleImageFile = useCallback(
    (file: File) => {
      const url = registerObjectUrl(file);
      const label = file.name.replace(/\.[^/.]+$/, '') || 'Custom Scene';
      void captureSafeDataUrl(url, 480, 0.78).then((dataUrl) => {
        thumbCacheRef.current.set(url, dataUrl);
      });
      setCustomScene({ label, src: url });
      setStage((prev) => ({
        ...prev,
        imageSrc: url,
        imageLabel: label,
        videoClips: prev.videoClips.map((c) =>
          c.id === prev.activeVideoClipId ? { ...c, label, imageSrc: url } : c
        ),
        canvasZoom: 1,
        canvasOffsetX: 0,
        canvasOffsetY: 0,
      }));
    },
    [setStage]
  );

  const handleAddClipFile = (file: File) => {
    const url = registerObjectUrl(file);
    const label = file.name.replace(/\.[^/.]+$/, '') || 'Clip';
    const newId = `clip-${Date.now().toString(36)}`;
    void captureSafeDataUrl(url, 480, 0.78).then((dataUrl) => {
      thumbCacheRef.current.set(url, dataUrl);
    });
    setCustomScene({ label, src: url });
    setStage((prev) => ({
      ...prev,
      imageSrc: url,
      imageLabel: label,
      videoClips: [
        ...prev.videoClips,
        { id: newId, label, imageSrc: url, durationSec: 8 },
      ],
      activeVideoClipId: newId,
    }));
  };

  const handleOverlayFile = (file: File) => {
    const url = registerObjectUrl(file);
    const label = file.name.replace(/\.[^/.]+$/, '') || 'Overlay';
    setStage((prev) => ({
      ...prev,
      overlay: { ...prev.overlay, enabled: true, imageSrc: url, label },
    }));
  };

  const saveWorkspaceSnapshot = useCallback(
    (customTitle?: string, createCopy = false, explicitPlayheadSec?: number) => {
      const currentStage = stageRef.current;
      const currentFx = fxRef.current;
      const currentTrack = trackMetaRef.current;
      const projectId = createCopy
        ? `proj-${Date.now().toString(36)}`
        : activeProjectIdRef.current;

      const durationSec = Math.max(
        1,
        Math.round(
          calculateEffectiveProjectDuration(currentStage, currentFx, currentTrack.duration)
        )
      );
      const cachedThumb = currentStage.imageSrc.startsWith('blob:')
        ? thumbCacheRef.current.get(currentStage.imageSrc)
        : currentStage.imageSrc;
      const safeThumb =
        cachedThumb && !cachedThumb.startsWith('blob:') ? cachedThumb : undefined;

      const titleLayer = currentStage.textLayers.find((l) => l.id === 'title');
      const fallbackTitle =
        customTitle?.trim() ||
        activeProjectTitleRef.current?.trim() ||
        titleLayer?.text?.trim() ||
        currentTrack.name.replace(/\s*\(Demo Loop\)$/i, '') ||
        'MLC Project';

      setSavedProjects((prev) => {
        const existing = !createCopy ? prev.find((p) => p.id === projectId) : undefined;
        const nextEntry: SavedStudioProject = {
          id: projectId,
          title: createCopy
            ? `${existing?.title || fallbackTitle} Copy`
            : existing?.title || fallbackTitle,
          updatedAt: Date.now(),
          trackName: currentTrack.name,
          demoId: currentTrack.demoId,
          durationSec,
          fileSizeBytes: existing?.fileSizeBytes,
          sourceTag: existing?.sourceTag ?? activeProjectSourceTagRef.current,
          storageSection: existing?.storageSection ?? activeProjectSectionRef.current,
          thumbnailSrc: safeThumb || existing?.thumbnailSrc,
          lastPlayheadSec:
            explicitPlayheadSec !== undefined
              ? explicitPlayheadSec
              : existing?.lastPlayheadSec ?? 0,
          stage: currentStage,
          fx: currentFx,
          exportConfig: exportConfigRef.current,
        };
        const rest = prev.filter((p) => p.id !== projectId);
        const nextList = [nextEntry, ...rest].slice(0, 24);
        saveProjectsList(nextList);
        return nextList;
      });
    },
    []
  );

  // Auto-save active project whenever edits occur inside the editor
  useEffect(() => {
    if (viewMode !== 'editor') return;
    projectDirtyRef.current = true;
    const timer = window.setTimeout(() => {
      if (studioPrefs.autoSaveDrafts) {
        saveWorkspaceSnapshot(undefined, false, engineRef.current?.getCurrentTime() ?? 0);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    viewMode,
    stage,
    fx,
    exportConfig,
    trackMeta,
    studioPrefs.autoSaveDrafts,
    saveWorkspaceSnapshot,
  ]);

  // Flush auto-save if user backgrounds or closes browser tab while editing
  useEffect(() => {
    if (viewMode !== 'editor') return;
    const flushNow = () => {
      if (studioPrefs.autoSaveDrafts && projectDirtyRef.current) {
        saveWorkspaceSnapshot(undefined, false, engineRef.current?.getCurrentTime() ?? 0);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [viewMode, studioPrefs.autoSaveDrafts, saveWorkspaceSnapshot]);

  const handleCloseToHome = useCallback(() => {
    const playhead = engineRef.current ? engineRef.current.getCurrentTime() : 0;
    engineRef.current?.pause();
    setIsPlaying(false);
    setPlayheadDisplaySec(playhead);
    if (studioPrefs.autoSaveDrafts && projectDirtyRef.current) {
      saveWorkspaceSnapshot(undefined, false, playhead);
    }
    setShowExportPanel(false);
    setViewMode('home');
  }, [saveWorkspaceSnapshot, studioPrefs.autoSaveDrafts]);

  // Android/APK & browser hardware Back navigation safety:
  // Back from Export/Post-Export returns cleanly to the active editor; Back from Editor returns to Home.
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const showExportPanelRef = useRef(showExportPanel);
  showExportPanelRef.current = showExportPanel;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;
    if (viewMode === 'editor' && showExportPanel) {
      if (window.history.state?.mlcNav !== 'export') {
        window.history.pushState({ mlcNav: 'export' }, '');
      }
    } else if (viewMode === 'editor') {
      if (window.history.state?.mlcNav === 'export') {
        window.history.replaceState({ mlcNav: 'editor' }, '');
      } else if (window.history.state?.mlcNav !== 'editor') {
        window.history.pushState({ mlcNav: 'editor' }, '');
      }
    }
  }, [viewMode, showExportPanel]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (showExportPanelRef.current) {
        setShowExportPanel(false);
        return;
      }
      if (viewModeRef.current === 'editor') {
        handleCloseToHome();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleCloseToHome]);

  const handleCreateNewProject = (config?: NewProjectConfig) => {
    engineRef.current?.stop();
    setIsPlaying(false);
    setPlayheadDisplaySec(0);
    setWaveformResetSeq((n) => n + 1);
    activeProjectIdRef.current = `proj-${Date.now().toString(36)}`;
    activeProjectTitleRef.current = config?.title?.trim() || undefined;
    activeProjectSourceTagRef.current = 'video';
    activeProjectSectionRef.current = 'local';
    projectDirtyRef.current = true;
    const freshStage = createInitialStage();
    const chosenRatio = config?.aspectRatio || studioPrefs.defaultAspectRatio || '16:9';
    const chosenRes = config?.resolution || studioPrefs.defaultResolution || '1080p';
    const chosenFps = config?.fps || studioPrefs.defaultFps || 30;
    const freshDuration = calculateEffectiveProjectDuration(
      freshStage,
      { ...DEFAULT_FX, trimStart: 0, trimEnd: trackMeta.duration },
      trackMeta.duration
    );
    const chosenWatermark =
      accountTier === 'premium'
        ? false
        : freshDuration > NORMAL_WATERMARK_FREE_MAX_SEC
          ? true
          : config?.includeWatermark ?? false;

    setStageRaw({
      ...freshStage,
      aspectRatio: chosenRatio,
      showWatermark: chosenWatermark,
      colorTone: onlineAssets.isAvailable ? 'amber' : 'neutral',
      filmGrain: onlineAssets.isAvailable,
      textLayers: config?.title?.trim()
        ? freshStage.textLayers.map((l) =>
            l.id === 'title' ? { ...l, text: config.title.trim() } : l
          )
        : freshStage.textLayers,
    });
    setExportConfig((prev) => ({
      ...prev,
      resolution: chosenRes,
      fps: chosenFps,
      clipLength: 'full',
    }));
    setFx({ ...DEFAULT_FX, trimStart: 0, trimEnd: trackMeta.duration });
    engineRef.current?.updateFx({ ...DEFAULT_FX, trimStart: 0, trimEnd: trackMeta.duration });
    engineRef.current?.updateEffectLayers([]);
    setUndoStack([]);
    setRedoStack([]);
    setLayerFocus('root');
    setActiveRootTab('edit');
    setShowExportPanel(false);
    setPanelCollapsed(false);
    setHasOpenedEditor(true);
    setViewMode('editor');
  };

  const handleResumeProject = (initialRootTab?: RootToolTabId) => {
    setLayerFocus('root');
    if (initialRootTab) {
      setActiveRootTab(initialRootTab);
    }
    setShowExportPanel(false);
    setPanelCollapsed(false);
    setHasOpenedEditor(true);
    setViewMode('editor');
  };

  const handleOpenTemplate = (loopId: DemoLoopId) => {
    if (!isOnline || !onlineAssets.isAvailable) {
      return;
    }
    engineRef.current?.unlock();
    activeProjectIdRef.current = `proj-${Date.now().toString(36)}`;
    projectDirtyRef.current = true;
    const fresh = createInitialStage();
    const targetPresetId =
      loopId === 'rainy-piano'
        ? 'late-night-rain'
        : loopId === 'cassette-guitar'
          ? 'warm-tape'
          : 'dreamy-slowed';
    const matchedPreset =
      onlineAssets.soundPresets.find((p) => p.id === targetPresetId) ||
      onlineAssets.soundPresets[0] ||
      CLEAN_BASIC_PRESET;
    setStageRaw({
      ...fresh,
      aspectRatio: studioPrefs.defaultAspectRatio,
      showWatermark: studioPrefs.defaultWatermark,
      motionMode: matchedPreset.motionMode,
      colorTone: matchedPreset.colorTone,
      warmthGrade: matchedPreset.warmthGrade,
      rainOverlay: matchedPreset.rainOverlay,
    });
    setActivePresetId(matchedPreset.id);
    setLayerFocus('root');
    setActiveRootTab('audio');
    setShowExportPanel(false);
    setHasOpenedEditor(true);
    setViewMode('editor');
    void loadDemoTrack(loopId, true);
  };

  const handleOpenTemplatePreset = (tpl: VideoTemplatePreset) => {
    engineRef.current?.unlock();
    const fresh = createInitialStage();
    const canUseOnlinePacks = isOnline && onlineAssets.isAvailable;
    const matchedPreset = canUseOnlinePacks
      ? onlineAssets.soundPresets.find((p) => p.id === tpl.presetId) ||
        onlineAssets.soundPresets[0] ||
        CLEAN_BASIC_PRESET
      : CLEAN_BASIC_PRESET;
    const matchedScene =
      BUILTIN_SCENES.find((s) => s.id === tpl.sceneId) || BUILTIN_SCENES[0];

    const effectLayers: EffectLayer[] = canUseOnlinePacks
      ? tpl.effectKinds.reduce<EffectLayer[]>((acc, kind, idx) => {
          const cat = onlineAssets.effects.find((c) => c.kind === kind);
          if (cat) {
            acc.push({
              id: `tpl-fx-${kind}-${idx}`,
              kind: cat.kind,
              category: cat.category,
              name: cat.name,
              enabled: true,
              intensity: cat.defaultIntensity,
              param2: cat.defaultParam2,
              param3: cat.defaultParam3,
            });
          }
          return acc;
        }, [])
      : [];

    const nextStage: VisualStageState = {
      ...fresh,
      aspectRatio: tpl.aspectRatio,
      showWatermark: studioPrefs.defaultWatermark,
      imageSrc: matchedScene.src,
      imageLabel: matchedScene.label,
      videoClips: [
        {
          id: 'clip-1',
          label: matchedScene.label,
          imageSrc: matchedScene.src,
          durationSec: 12,
        },
        fresh.videoClips[1],
      ],
      activeVideoClipId: 'clip-1',
      motionMode: matchedPreset.motionMode,
      colorTone: canUseOnlinePacks ? matchedPreset.colorTone : 'neutral',
      warmthGrade: matchedPreset.warmthGrade,
      rainOverlay: canUseOnlinePacks ? tpl.rainOverlay : false,
      filmGrain: canUseOnlinePacks ? tpl.filmGrain : false,
      effectLayers,
      activeEffectLayerId: effectLayers[0]?.id ?? null,
      textLayers: fresh.textLayers.map((layer) => {
        if (layer.id === 'title') {
          return {
            ...layer,
            text: tpl.defaultHeadline,
            fontFamily: tpl.id === 'tpl-bangla-lyric' ? 'bengali-serif' : layer.fontFamily,
          };
        }
        if (layer.id === 'subtitle') {
          return { ...layer, text: tpl.defaultSubtitle };
        }
        return layer;
      }),
    };

    const nextFx: AudioFxState = {
      ...DEFAULT_FX,
      ...matchedPreset.fx,
    };

    setStageRaw(nextStage);
    setFx(nextFx);
    engineRef.current?.updateFx(nextFx);
    engineRef.current?.updateEffectLayers(effectLayers);
    activeProjectIdRef.current = `proj-${Date.now().toString(36)}`;
    activeProjectSourceTagRef.current = 'template';
    activeProjectSectionRef.current = 'local';
    projectDirtyRef.current = true;
    setActivePresetId(matchedPreset.id);
    setUndoStack([]);
    setRedoStack([]);
    setLayerFocus('root');
    setActiveRootTab('edit');
    setShowExportPanel(false);
    setPanelCollapsed(false);
    setHasOpenedEditor(true);
    setViewMode('editor');
    void loadDemoTrack(tpl.loopId, true, true);
  };

  const openSavedProjectInEditor = (projectId: string, openExport = false) => {
    const found = savedProjects.find((p) => p.id === projectId);
    if (!found) return;
    engineRef.current?.stop();
    setIsPlaying(false);
    const resumeTime = found.lastPlayheadSec ?? 0;
    setPlayheadDisplaySec(resumeTime);
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = formatTimecode(resumeTime);
    }
    setWaveformResetSeq((n) => n + 1);
    activeProjectIdRef.current = found.id;
    activeProjectTitleRef.current = found.title;
    activeProjectSourceTagRef.current = found.sourceTag;
    activeProjectSectionRef.current = found.storageSection ?? 'local';
    projectDirtyRef.current = false;
    setStageRaw(found.stage);
    setFx(found.fx);
    setExportConfig({
      mode: 'video',
      bitrateMbps: 10,
      fastExport: true,
      ...found.exportConfig,
    });
    engineRef.current?.updateFx(found.fx);
    engineRef.current?.updateEffectLayers(found.stage.effectLayers);
    if (resumeTime > 0) {
      void engineRef.current?.seek(resumeTime);
    }
    setUndoStack([]);
    setRedoStack([]);
    setLayerFocus('root');
    setActiveRootTab('edit');
    setShowExportPanel(openExport);
    setPanelCollapsed(false);
    setHasOpenedEditor(true);
    setViewMode('editor');
    if (found.demoId && found.demoId !== trackMeta.demoId) {
      void loadDemoTrack(found.demoId, false, true);
    }
  };

  const handleLoadSavedProject = (projectId: string) => {
    openSavedProjectInEditor(projectId, false);
  };

  const handleExportSavedProject = (projectId: string) => {
    openSavedProjectInEditor(projectId, true);
  };

  const handleDuplicateSavedProject = (projectId: string) => {
    setSavedProjects((prev) => {
      const target = prev.find((p) => p.id === projectId);
      if (!target) return prev;
      const copy: SavedStudioProject = {
        ...target,
        id: `proj-${Date.now().toString(36)}`,
        title: `${target.title} Copy`,
        updatedAt: Date.now(),
      };
      const next = [copy, ...prev].slice(0, 24);
      saveProjectsList(next);
      return next;
    });
  };

  const handleRenameSavedProject = (projectId: string, nextTitle: string) => {
    setSavedProjects((prev) => {
      const next = prev.map((p) =>
        p.id === projectId ? { ...p, title: nextTitle, updatedAt: Date.now() } : p
      );
      saveProjectsList(next);
      return next;
    });
  };

  const handleDeleteSavedProject = (projectId: string) => {
    const target = savedProjects.find((p) => p.id === projectId);
    if (!target) return;

    if (activeProjectIdRef.current === projectId) {
      activeProjectIdRef.current = `proj-${Date.now().toString(36)}`;
      projectDirtyRef.current = false;
    }

    const nextActive = savedProjects.filter((p) => p.id !== projectId);
    setSavedProjects(nextActive);
    saveProjectsList(nextActive);

    const trashedEntry: TrashedStudioProject = {
      ...target,
      deletedAt: Date.now(),
    };
    setTrashedProjects((prevTrash) => {
      const nextTrash = [
        trashedEntry,
        ...prevTrash.filter((p) => p.id !== projectId),
      ].slice(0, 30);
      saveTrashedProjects(nextTrash);
      return nextTrash;
    });
  };

  const handleRestoreTrashedProject = (projectId: string) => {
    const target = trashedProjects.find((p) => p.id === projectId);
    if (!target) return;

    const { deletedAt: _deletedAt, ...restoredFields } = target;
    const restoredProject: SavedStudioProject = {
      ...restoredFields,
    };

    setTrashedProjects((prevTrash) => {
      const nextTrash = prevTrash.filter((p) => p.id !== projectId);
      saveTrashedProjects(nextTrash);
      return nextTrash;
    });

    setSavedProjects((prevActive) => {
      const nextActive = [
        restoredProject,
        ...prevActive.filter((p) => p.id !== projectId),
      ].slice(0, 24);
      saveProjectsList(nextActive);
      return nextActive;
    });
  };

  const handleDeleteTrashedPermanently = (projectId: string) => {
    setTrashedProjects((prevTrash) => {
      const nextTrash = prevTrash.filter((p) => p.id !== projectId);
      saveTrashedProjects(nextTrash);
      return nextTrash;
    });
  };

  const handleEmptyTrash = () => {
    setTrashedProjects([]);
    saveTrashedProjects([]);
  };

  const handleBatchDeleteSavedProjects = (projectIds: string[]) => {
    const idSet = new Set(projectIds);
    if (idSet.size === 0) return;

    const targets = savedProjects.filter((p) => idSet.has(p.id));
    if (targets.length === 0) return;

    if (idSet.has(activeProjectIdRef.current)) {
      activeProjectIdRef.current = `proj-${Date.now().toString(36)}`;
      projectDirtyRef.current = false;
    }

    const nextActive = savedProjects.filter((p) => !idSet.has(p.id));
    setSavedProjects(nextActive);
    saveProjectsList(nextActive);

    const now = Date.now();
    const trashedEntries: TrashedStudioProject[] = targets.map((t, idx) => ({
      ...t,
      deletedAt: now + idx,
    }));
    setTrashedProjects((prevTrash) => {
      const nextTrash = [
        ...trashedEntries,
        ...prevTrash.filter((p) => !idSet.has(p.id)),
      ].slice(0, 30);
      saveTrashedProjects(nextTrash);
      return nextTrash;
    });
  };

  const handleBatchDuplicateSavedProjects = (projectIds: string[]) => {
    const idSet = new Set(projectIds);
    if (idSet.size === 0) return;

    setSavedProjects((prev) => {
      const targets = prev.filter((p) => idSet.has(p.id));
      if (targets.length === 0) return prev;
      const now = Date.now();
      const copies: SavedStudioProject[] = targets.map((t, idx) => ({
        ...t,
        id: `proj-${(now + idx).toString(36)}`,
        title: `${t.title} Copy`,
        updatedAt: now + idx,
      }));
      const next = [...copies, ...prev].slice(0, 24);
      saveProjectsList(next);
      return next;
    });
  };

  const handleBatchRestoreTrashedProjects = (projectIds: string[]) => {
    const idSet = new Set(projectIds);
    if (idSet.size === 0) return;

    const targets = trashedProjects.filter((p) => idSet.has(p.id));
    if (targets.length === 0) return;

    const restored: SavedStudioProject[] = targets.map(
      ({ deletedAt: _deletedAt, ...rest }) => rest
    );

    setTrashedProjects((prevTrash) => {
      const nextTrash = prevTrash.filter((p) => !idSet.has(p.id));
      saveTrashedProjects(nextTrash);
      return nextTrash;
    });

    setSavedProjects((prevActive) => {
      const nextActive = [
        ...restored,
        ...prevActive.filter((p) => !idSet.has(p.id)),
      ].slice(0, 24);
      saveProjectsList(nextActive);
      return nextActive;
    });
  };

  const handleBatchDeleteTrashedPermanently = (projectIds: string[]) => {
    const idSet = new Set(projectIds);
    if (idSet.size === 0) return;
    setTrashedProjects((prevTrash) => {
      const nextTrash = prevTrash.filter((p) => !idSet.has(p.id));
      saveTrashedProjects(nextTrash);
      return nextTrash;
    });
  };

  const handleImportProjectMedia = (payload: {
    title: string;
    imageSrc: string;
    section: ProjectStorageSection;
    sourceTag: ProjectSourceTag;
    fileSizeBytes?: number;
  }) => {
    const freshStage = createInitialStage();
    const cleanImg = payload.imageSrc || freshStage.imageSrc;
    const isPhoto = payload.sourceTag === 'photo';
    const nextStage: VisualStageState = {
      ...freshStage,
      aspectRatio: studioPrefs.defaultAspectRatio,
      showWatermark: studioPrefs.defaultWatermark,
      imageSrc: cleanImg,
      imageLabel: payload.title,
      motionMode: isPhoto ? 'static' : freshStage.motionMode,
      videoClips: [
        {
          id: 'clip-1',
          label: payload.title,
          imageSrc: cleanImg,
          durationSec: isPhoto ? 8 : 15,
        },
      ],
      activeVideoClipId: 'clip-1',
      textLayers: freshStage.textLayers.map((l) =>
        l.id === 'title' ? { ...l, text: payload.title } : l
      ),
    };

    const newProject: SavedStudioProject = {
      id: `proj-${Date.now().toString(36)}`,
      title: payload.title,
      updatedAt: Date.now(),
      trackName: 'Midnight Rhodes (Demo Loop)',
      demoId: 'midnight-rhodes',
      durationSec: isPhoto ? 8 : 15,
      fileSizeBytes: payload.fileSizeBytes,
      sourceTag: payload.sourceTag,
      storageSection: payload.section,
      thumbnailSrc: cleanImg,
      lastPlayheadSec: 0,
      stage: nextStage,
      fx: { ...DEFAULT_FX, trimStart: 0, trimEnd: isPhoto ? 8 : 15 },
      exportConfig: {
        ...exportConfigRef.current,
        resolution: studioPrefs.defaultResolution,
        fps: studioPrefs.defaultFps,
      },
    };

    setSavedProjects((prev) => {
      const next = [newProject, ...prev].slice(0, 24);
      saveProjectsList(next);
      return next;
    });
  };

  const handleMarkInboxRead = (id: string) => {
    setInboxItems((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, read: true } : item));
      saveInboxItems(next);
      return next;
    });
  };

  const handleMarkAllInboxRead = () => {
    setInboxItems((prev) => {
      const next = prev.map((item) => ({ ...item, read: true }));
      saveInboxItems(next);
      return next;
    });
  };

  const handleDismissInboxItem = (id: string) => {
    setInboxItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveInboxItems(next);
      return next;
    });
  };

  const handleExportComplete = useCallback(
    (info: { kind: 'video' | 'gif' | 'wav'; filename: string; detail: string }) => {
      const nextItem: InboxNotification = {
        id: `exp-${Date.now().toString(36)}`,
        kind: 'export',
        title:
          info.kind === 'wav'
            ? `Rendered ${info.filename}`
            : `Exported ${info.filename}`,
        body: info.detail,
        timestamp: Date.now(),
        read: false,
      };
      setInboxItems((prev) => {
        const next = [nextItem, ...prev].slice(0, 40);
        saveInboxItems(next);
        return next;
      });
    },
    []
  );

  const handleUpdatePreferences = (patch: Partial<UserStudioPreferences>) => {
    setStudioPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveStudioPrefs(next);
      if (patch.defaultResolution !== undefined || patch.defaultFps !== undefined) {
        setExportConfig((cfg) => ({
          ...cfg,
          resolution: next.defaultResolution,
          fps: next.defaultFps,
        }));
      }
      if (patch.defaultWatermark !== undefined) {
        setStageRaw((s) => ({ ...s, showWatermark: next.defaultWatermark }));
      }
      if (patch.defaultAspectRatio !== undefined) {
        setStageRaw((s) => ({ ...s, aspectRatio: next.defaultAspectRatio }));
      }
      return next;
    });
  };

  const handleSignInWithGmail = (payload: {
    email: string;
    displayName: string;
    bio: string;
  }) => {
    const cleanEmail = payload.email.trim().toLowerCase();
    const existing = loadKnownAccountByEmail(cleanEmail);
    const localSlug = cleanEmail
      .split('@')[0]
      .replace(/[^a-z0-9._-]/gi, '')
      .slice(0, 20);
    const tier = getAccountTier(cleanEmail);
    const nextAccount: CreatorAccount = existing
      ? {
          ...existing,
          tier,
          displayName: payload.displayName || existing.displayName,
          bio: payload.bio || existing.bio,
        }
      : {
          id: `creator-${Date.now().toString(36)}`,
          email: cleanEmail,
          displayName: payload.displayName || 'MLC Official',
          handle: `@${localSlug || 'mlc.creator'}`,
          bio: payload.bio || 'MLC Official · Visual & Audio Studio',
          tier,
          createdAt: Date.now(),
        };
    setCreatorAccount(nextAccount);
    saveCreatorAccount(nextAccount);
    handleUpdatePreferences({
      displayName: nextAccount.displayName,
      channelHandle: nextAccount.handle,
    });
  };

  const handleUpdateCreatorAccount = (patch: Partial<CreatorAccount>) => {
    setCreatorAccount((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      saveCreatorAccount(next);
      return next;
    });
  };

  const handleSignOutAccount = () => {
    setCreatorAccount(null);
    saveCreatorAccount(null);
  };

  const handlePublishCommunityTemplate = (payload: {
    title: string;
    category: TemplateCategory;
    thumbnailSrc: string;
  }) => {
    if (!creatorAccount) return;
    const currentStage = sanitizePersistedStage(stageRef.current);
    const stageCopy: VisualStageState = JSON.parse(
      JSON.stringify({
        ...currentStage,
        imageSrc: payload.thumbnailSrc || currentStage.imageSrc,
        videoClips: currentStage.videoClips.map((c, idx) =>
          idx === 0 ? { ...c, imageSrc: payload.thumbnailSrc || c.imageSrc } : c
        ),
      })
    );
    const fxCopy: AudioFxState = { ...fxRef.current };
    const summaryParts = [
      stageCopy.aspectRatio,
      `${fxCopy.speed.toFixed(2)}x`,
      stageCopy.colorTone,
      `${stageCopy.effectLayers.length} FX`,
    ];

    const newTemplate: CommunityTemplateItem = {
      id: `tpl-comm-${Date.now().toString(36)}`,
      title: payload.title,
      category: payload.category,
      thumbnailSrc: payload.thumbnailSrc || stageCopy.imageSrc,
      authorId: creatorAccount.id,
      authorName: creatorAccount.displayName,
      authorHandle: creatorAccount.handle,
      authorEmail: creatorAccount.email,
      createdAt: Date.now(),
      usesCount: 0,
      aspectRatio: stageCopy.aspectRatio,
      stageSnapshot: stageCopy,
      fxSnapshot: fxCopy,
      demoLoopId: trackMeta.demoId,
      summaryText: summaryParts.join(' · '),
    };

    setCommunityTemplates((prev) => {
      const next = [newTemplate, ...prev].slice(0, 40);
      saveCommunityTemplates(next);
      return next;
    });

    const noticeItem: InboxNotification = {
      id: `tpl-pub-${Date.now().toString(36)}`,
      kind: 'update',
      title: `Published Template "${payload.title}"`,
      body: `${payload.category} · ${summaryParts.join(' · ')}`,
      timestamp: Date.now(),
      read: false,
    };
    setInboxItems((prev) => {
      const next = [noticeItem, ...prev].slice(0, 40);
      saveInboxItems(next);
      return next;
    });
  };

  const handleUseCommunityTemplate = (templateId: string) => {
    const found = communityTemplates.find((t) => t.id === templateId);
    if (!found) return;

    engineRef.current?.unlock();
    engineRef.current?.stop();
    setIsPlaying(false);
    setPlayheadDisplaySec(0);
    setWaveformResetSeq((n) => n + 1);

    const clonedStage: VisualStageState = JSON.parse(JSON.stringify(found.stageSnapshot));
    const clonedFx: AudioFxState = {
      ...found.fxSnapshot,
      trimStart: 0,
      trimEnd: trackMeta.duration,
    };

    setStageRaw(clonedStage);
    setFx(clonedFx);
    engineRef.current?.updateFx(clonedFx);
    engineRef.current?.updateEffectLayers(clonedStage.effectLayers);
    activeProjectIdRef.current = `proj-${Date.now().toString(36)}`;
    activeProjectSourceTagRef.current = 'template';
    activeProjectSectionRef.current = 'local';
    projectDirtyRef.current = true;
    setActivePresetId('custom');
    setUndoStack([]);
    setRedoStack([]);
    setLayerFocus('root');
    setActiveRootTab('edit');
    setShowExportPanel(false);
    setPanelCollapsed(false);
    setHasOpenedEditor(true);
    setViewMode('editor');

    setCommunityTemplates((prev) => {
      const next = prev.map((t) =>
        t.id === templateId ? { ...t, usesCount: (t.usesCount || 0) + 1 } : t
      );
      saveCommunityTemplates(next);
      return next;
    });

    if (found.demoLoopId) {
      void loadDemoTrack(found.demoLoopId, true, true);
    }
  };

  const handleDeleteCommunityTemplate = (templateId: string) => {
    if (!creatorAccount) return;
    setCommunityTemplates((prev) => {
      const next = prev.filter(
        (t) =>
          !(
            t.id === templateId &&
            (t.authorId === creatorAccount.id ||
              t.authorEmail.toLowerCase() === creatorAccount.email.toLowerCase())
          )
      );
      saveCommunityTemplates(next);
      return next;
    });
  };

  const applyPreset = (preset: StudioPreset) => {
    engineRef.current?.unlock();
    setActivePresetId(preset.id);
    setFx((prev) => {
      const next: AudioFxState = {
        ...preset.fx,
        trimStart: prev.trimStart,
        trimEnd: prev.trimEnd,
        fadeInSec: prev.fadeInSec,
        fadeOutSec: prev.fadeOutSec,
        isolateVoice: prev.isolateVoice,
        enhanceVoice: prev.enhanceVoice,
        reduceNoise: prev.reduceNoise,
      };
      pushHistorySnapshot(stageRef.current, next);
      engineRef.current?.updateFx(next);
      return next;
    });
    const matchedScene = BUILTIN_SCENES.find((s) => s.id === preset.sceneId);
    setStage((prev) => {
      const keepingCustom = customScene && prev.imageSrc === customScene.src;
      return {
        ...prev,
        imageSrc: keepingCustom ? prev.imageSrc : matchedScene?.src ?? prev.imageSrc,
        imageLabel: keepingCustom ? prev.imageLabel : matchedScene?.label ?? prev.imageLabel,
        motionMode: preset.motionMode,
        warmthGrade: preset.warmthGrade,
        colorTone: preset.colorTone,
        filmGrain: preset.filmGrain,
        rainOverlay: preset.rainOverlay,
      };
    });
  };

  const updateFxField = useCallback(
    <K extends keyof AudioFxState>(key: K, val: AudioFxState[K]) => {
      engineRef.current?.unlock();
      setActivePresetId('custom');
      const prev = fxRef.current;
      const next = { ...prev, [key]: val };
      fxRef.current = next;
      pushHistorySnapshot(stageRef.current, next);
      engineRef.current?.updateFx(next);
      setFx(next);
    },
    [pushHistorySnapshot]
  );

  const updateFxPatch = useCallback(
    (patch: Partial<AudioFxState>) => {
      engineRef.current?.unlock();
      setActivePresetId('custom');
      const next = { ...fxRef.current, ...patch };
      fxRef.current = next;
      pushHistorySnapshot(stageRef.current, next);
      engineRef.current?.updateFx(next);
      setFx(next);
    },
    [pushHistorySnapshot]
  );

  const resetTrimAndFades = () => {
    engineRef.current?.unlock();
    setFx((prev) => {
      const next = {
        ...prev,
        trimStart: 0,
        trimEnd: trackMeta.duration,
        fadeInSec: 0,
        fadeOutSec: 0,
      };
      pushHistorySnapshot(stageRef.current, next);
      engineRef.current?.updateFx(next);
      return next;
    });
    setWaveformResetSeq((n) => n + 1);
  };

  const resetToClean = () => {
    applyPreset(CLEAN_BASIC_PRESET);
    setStage((prev) => ({
      ...prev,
      effectLayers: [],
      activeEffectLayerId: null,
    }));
  };

  const handleSaveCustomPreset = useCallback((rawName: string) => {
    const clean = rawName.trim() || 'MLC Preset';
    const curStage = stageRef.current;
    const curFx = fxRef.current;
    const preset: CustomStudioPreset = {
      id: `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: clean,
      createdAt: Date.now(),
      effectLayers: curStage.effectLayers.map((l) => ({
        ...l,
        parametric: l.parametric ? { ...l.parametric } : undefined,
      })),
      colorTone: curStage.colorTone,
      warmthGrade: curStage.warmthGrade,
      brightness: curStage.brightness,
      contrast: curStage.contrast,
      saturation: curStage.saturation,
      exposure: curStage.exposure ?? 0,
      sharpen: curStage.sharpen ?? 0,
      temperature: curStage.temperature ?? 0,
      hueDeg: curStage.hueDeg ?? 0,
      vignetteIntensity: curStage.vignetteIntensity,
      motionMode: curStage.motionMode,
      motionSpeed: curStage.motionSpeed,
      motionIntensity: curStage.motionIntensity,
      fxSnapshot: {
        speed: curFx.speed,
        speedCurve: curFx.speedCurve,
        speedCurvePoints: curFx.speedCurvePoints ? [...curFx.speedCurvePoints] : undefined,
        reverbMix: curFx.reverbMix,
        reverbDecay: curFx.reverbDecay,
        lowPassHz: curFx.lowPassHz,
        vinylVolume: curFx.vinylVolume,
        rainVolume: curFx.rainVolume,
      },
    };
    setCustomPresets((prev) => {
      const next = [preset, ...prev].slice(0, 24);
      saveCustomPresets(next);
      return next;
    });
    setAudioStatusMsg(`Saved custom preset "${clean}".`);
  }, []);

  const handleApplyCustomPreset = useCallback(
    (preset: CustomStudioPreset) => {
      engineRef.current?.unlock();
      setActivePresetId(preset.id);
      setFx((prev) => {
        const next: AudioFxState = {
          ...prev,
          speed: preset.fxSnapshot.speed,
          speedCurve: preset.fxSnapshot.speedCurve ?? 'constant',
          speedCurvePoints: preset.fxSnapshot.speedCurvePoints
            ? [...preset.fxSnapshot.speedCurvePoints]
            : undefined,
          reverbMix: preset.fxSnapshot.reverbMix,
          reverbDecay: preset.fxSnapshot.reverbDecay,
          lowPassHz: preset.fxSnapshot.lowPassHz,
          vinylVolume: preset.fxSnapshot.vinylVolume,
          rainVolume: preset.fxSnapshot.rainVolume,
        };
        pushHistorySnapshot(stageRef.current, next);
        engineRef.current?.updateFx(next);
        return next;
      });
      setStage((prev) => {
        const cloned = preset.effectLayers.map((l, i) => ({
          ...l,
          id: `fx-${l.kind}-${Date.now().toString(36)}-${i}`,
          parametric: l.parametric ? { ...l.parametric } : undefined,
        }));
        return {
          ...prev,
          colorTone: preset.colorTone,
          warmthGrade: preset.warmthGrade,
          brightness: preset.brightness,
          contrast: preset.contrast,
          saturation: preset.saturation,
          exposure: preset.exposure,
          sharpen: preset.sharpen,
          temperature: preset.temperature,
          hueDeg: preset.hueDeg ?? 0,
          vignetteIntensity: preset.vignetteIntensity,
          motionMode: preset.motionMode,
          motionSpeed: preset.motionSpeed,
          motionIntensity: preset.motionIntensity,
          effectLayers: cloned,
          activeEffectLayerId: cloned[0]?.id ?? null,
        };
      });
      setAudioStatusMsg(`Applied custom preset "${preset.name}".`);
    },
    [pushHistorySnapshot, setStage]
  );

  const handleDeleteCustomPreset = useCallback((id: string) => {
    setCustomPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveCustomPresets(next);
      return next;
    });
  }, []);

  // Video Clip Actions (Split, Duplicate, Delete, Add, Trim, Transition, Beat Align)
  const handleSplitClip = () => {
    const liveTime = engineRef.current?.getCurrentTime() ?? playheadDisplaySec;
    setStage((prev) => {
      if (prev.videoClips.length === 0) return prev;
      let cum = 0;
      let targetIdx = -1;
      let splitAt = 0;
      for (let i = 0; i < prev.videoClips.length; i++) {
        const d = Math.max(0.5, prev.videoClips[i].durationSec);
        if (liveTime >= cum && liveTime <= cum + d) {
          targetIdx = i;
          splitAt = liveTime - cum;
          break;
        }
        cum += d;
      }
      if (targetIdx < 0) {
        const idx = prev.videoClips.findIndex((c) => c.id === prev.activeVideoClipId);
        targetIdx = idx >= 0 ? idx : 0;
        splitAt = prev.videoClips[targetIdx].durationSec / 2;
      }
      const clip = prev.videoClips[targetIdx];
      if (!clip || clip.durationSec < 1.2) return prev;
      const localSplit =
        splitAt >= 0.5 && clip.durationSec - splitAt >= 0.5
          ? Number(splitAt.toFixed(1))
          : Number((clip.durationSec / 2).toFixed(1));
      const secondDuration = Number((clip.durationSec - localSplit).toFixed(1));
      if (localSplit < 0.5 || secondDuration < 0.5) return prev;

      const secondId = `clip-${Date.now().toString(36)}`;
      const nextClips: VideoClip[] = [...prev.videoClips];
      nextClips.splice(
        targetIdx,
        1,
        { ...clip, durationSec: localSplit },
        {
          id: secondId,
          label: `${clip.label} B`,
          imageSrc: clip.imageSrc,
          durationSec: secondDuration,
        }
      );
      return {
        ...prev,
        videoClips: nextClips,
        activeVideoClipId: secondId,
        imageSrc: clip.imageSrc,
        imageLabel: `${clip.label} B`,
      };
    });
    setAudioStatusMsg('Video clip split at playhead.');
  };

  const handleDuplicateClip = () => {
    setStage((prev) => {
      const idx = prev.videoClips.findIndex((c) => c.id === prev.activeVideoClipId);
      const targetIdx = idx >= 0 ? idx : 0;
      const clip = prev.videoClips[targetIdx];
      if (!clip) return prev;
      const copyId = `clip-${Date.now().toString(36)}`;
      const nextClips = [...prev.videoClips];
      nextClips.splice(targetIdx + 1, 0, {
        ...clip,
        id: copyId,
        label: `${clip.label} Copy`,
      });
      return {
        ...prev,
        videoClips: nextClips,
        activeVideoClipId: copyId,
      };
    });
  };

  const handleDeleteClip = () => {
    setStage((prev) => {
      if (prev.videoClips.length <= 1) return prev;
      const rem = prev.videoClips.filter((c) => c.id !== prev.activeVideoClipId);
      return {
        ...prev,
        videoClips: rem,
        activeVideoClipId: rem[0].id,
        imageSrc: rem[0].imageSrc,
        imageLabel: rem[0].label,
      };
    });
  };

  const handleTrimVideoClipDuration = useCallback(
    (clipId: string, nextDurationSec: number) => {
      const clamped = Math.max(0.5, Math.min(60, Number(nextDurationSec.toFixed(1))));
      setStage((prev) => ({
        ...prev,
        videoClips: prev.videoClips.map((c) =>
          c.id === clipId ? { ...c, durationSec: clamped } : c
        ),
      }));
    },
    [setStage]
  );

  const handleSelectTransitionBetweenClips = useCallback((clipId: string) => {
    setStageRaw((prev) => {
      const chosen = prev.videoClips.find((c) => c.id === clipId);
      return {
        ...prev,
        activeVideoClipId: clipId,
        imageSrc: chosen?.imageSrc || prev.imageSrc,
        imageLabel: chosen?.label || prev.imageLabel,
      };
    });
    setLayerFocus('video');
    setActiveVideoTool('animation');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleAlignActiveClipCutToNearestBeat = useCallback(() => {
    if (beatMarkers.length === 0) return;
    const clips = stageRef.current.videoClips;
    const idx = Math.max(
      0,
      clips.findIndex((c) => c.id === stageRef.current.activeVideoClipId)
    );
    const activeClip = clips[idx];
    if (!activeClip) return;
    let startSec = 0;
    for (let i = 0; i < idx; i++) {
      startSec += Math.max(0.5, clips[i].durationSec);
    }
    const curEnd = startSec + Math.max(0.5, activeClip.durationSec);
    const validBeats = beatMarkers.filter((b) => b >= startSec + 0.6);
    if (validBeats.length === 0) return;
    let best = validBeats[0];
    let bestDist = Math.abs(curEnd - best);
    for (const b of validBeats) {
      const d = Math.abs(curEnd - b);
      if (d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    const nextDur = Math.max(0.5, Math.min(60, Number((best - startSec).toFixed(1))));
    setStage((prev) => ({
      ...prev,
      videoClips: prev.videoClips.map((c) =>
        c.id === activeClip.id ? { ...c, durationSec: nextDur } : c
      ),
    }));
    setAudioStatusMsg(`Clip cut aligned to beat at ${best.toFixed(2)}s.`);
  }, [beatMarkers, setStage]);

  const handleFreezeFrameAtPlayhead = useCallback(() => {
    const liveTime = engineRef.current?.getCurrentTime() ?? playheadDisplaySec;
    setStage((prev) => {
      if (prev.videoClips.length === 0) return prev;
      let cum = 0;
      let targetIdx = 0;
      for (let i = 0; i < prev.videoClips.length; i++) {
        const d = Math.max(0.5, prev.videoClips[i].durationSec);
        if (liveTime >= cum && liveTime <= cum + d) {
          targetIdx = i;
          break;
        }
        cum += d;
      }
      const sourceClip = prev.videoClips[targetIdx] || prev.videoClips[0];
      const freezeId = `clip-freeze-${Date.now().toString(36)}`;
      const freezeClip: VideoClip = {
        id: freezeId,
        label: `${sourceClip.label} (Freeze)`,
        imageSrc: sourceClip.imageSrc,
        durationSec: 2.5,
        isFreezeFrame: true,
        speed: 1,
      };
      const nextClips = [...prev.videoClips];
      nextClips.splice(targetIdx + 1, 0, freezeClip);
      return {
        ...prev,
        videoClips: nextClips,
        activeVideoClipId: freezeId,
        imageSrc: freezeClip.imageSrc,
        imageLabel: freezeClip.label,
      };
    });
    setAudioStatusMsg('Freeze Frame (2.5s) added at playhead.');
  }, [playheadDisplaySec, setStage]);

  const handleAddManualBeat = useCallback(() => {
    const liveTime = Number(
      Math.max(0, engineRef.current?.getCurrentTime() ?? playheadDisplaySec).toFixed(2)
    );
    setBeatMarkers((prev) => {
      if (prev.some((b) => Math.abs(b - liveTime) < 0.12)) {
        return prev;
      }
      return [...prev, liveTime].sort((a, b) => a - b);
    });
    setBeatsEnabled(true);
    setAudioStatusMsg(`Beat marker added at ${liveTime.toFixed(2)}s.`);
  }, [playheadDisplaySec]);

  const handleRemoveBeatAt = useCallback((sec: number) => {
    setBeatMarkers((prev) => prev.filter((b) => Math.abs(b - sec) >= 0.02));
  }, []);

  const handleClearBeats = useCallback(() => {
    setBeatMarkers([]);
    setAudioStatusMsg('Cleared beat markers.');
  }, []);

  const handleQuickAddClip = useCallback(() => {
    addClipInputRef.current?.click();
  }, []);

  const handleTriggerImageUpload = useCallback(() => {
    imageInputRef.current?.click();
  }, []);

  const handleSelectTextLayerFromStage = useCallback((layerId: string) => {
    setStageRaw((prev) => ({ ...prev, activeTextLayerId: layerId }));
    setLayerFocus('root');
    setActiveRootTab('text');
    setShowExportPanel(false);
  }, []);

  const handleUpdateTextLayerPosition = useCallback(
    (layerId: string, x: number, y: number) => {
      setStage((prev) => ({
        ...prev,
        activeTextLayerId: layerId,
        textLayers: prev.textLayers.map((l) =>
          l.id === layerId ? { ...l, x, y } : l
        ),
      }));
    },
    [setStage]
  );

  const handleSelectStickerLayerFromStage = useCallback((layerId: string) => {
    setStageRaw((prev) => ({ ...prev, activeStickerLayerId: layerId }));
    setLayerFocus('root');
    setActiveRootTab('sticker');
    setShowExportPanel(false);
  }, []);

  const handleUpdateStickerPosition = useCallback(
    (layerId: string, x: number, y: number) => {
      setStage((prev) => ({
        ...prev,
        activeStickerLayerId: layerId,
        stickerLayers: prev.stickerLayers.map((s) =>
          s.id === layerId ? { ...s, x, y } : s
        ),
      }));
    },
    [setStage]
  );

  const handleTimelineSeek = useCallback((sec: number) => {
    engineRef.current?.unlock();
    engineRef.current?.seek(sec);
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = formatTimecode(sec);
    }
    setPlayheadDisplaySec(sec);
    if (!engineRef.current?.isPlaying()) {
      const clips = stageRef.current.videoClips || [];
      if (clips.length > 1) {
        const total = clips.reduce(
          (acc, c) => acc + Math.max(0.5, c.durationSec) / Math.max(0.25, c.speed ?? 1),
          0
        );
        const normSec = total > 0 ? ((sec % total) + total) % total : 0;
        let cursor = 0;
        let matchedClip = clips[0];
        for (let i = 0; i < clips.length; i++) {
          const d = Math.max(0.5, clips[i].durationSec) / Math.max(0.25, clips[i].speed ?? 1);
          if (normSec <= cursor + d || i === clips.length - 1) {
            matchedClip = clips[i];
            break;
          }
          cursor += d;
        }
        if (matchedClip && matchedClip.id !== stageRef.current.activeVideoClipId) {
          setStageRaw((prev) => ({
            ...prev,
            activeVideoClipId: matchedClip.id,
            imageSrc: matchedClip.imageSrc,
            imageLabel: matchedClip.label,
          }));
        }
      }
    }
  }, []);

  const handleScrubPreview = useCallback((sec: number) => {
    if (timecodeElRef.current) {
      timecodeElRef.current.textContent = formatTimecode(sec);
    }
  }, []);

  const handleSelectVideoClipFromTimeline = useCallback((clipId: string) => {
    setStageRaw((prev) => {
      const chosen = prev.videoClips.find((c) => c.id === clipId);
      return {
        ...prev,
        activeVideoClipId: clipId,
        imageSrc: chosen?.imageSrc || prev.imageSrc,
        imageLabel: chosen?.label || prev.imageLabel,
      };
    });
    setLayerFocus('video');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleSelectAudioFromTimeline = useCallback(() => {
    setLayerFocus('audio');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleSelectTextFromTimeline = useCallback((layerId: string) => {
    setStageRaw((prev) => ({ ...prev, activeTextLayerId: layerId }));
    setLayerFocus('root');
    setActiveRootTab('text');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleSelectEffectFromTimeline = useCallback((layerId: string) => {
    setStageRaw((prev) => ({ ...prev, activeEffectLayerId: layerId }));
    setLayerFocus('root');
    setActiveRootTab('effect');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleSelectStickerFromTimeline = useCallback((layerId: string) => {
    setStageRaw((prev) => ({ ...prev, activeStickerLayerId: layerId }));
    setLayerFocus('root');
    setActiveRootTab('sticker');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleSelectCaptionFromTimeline = useCallback(() => {
    setLayerFocus('root');
    setActiveRootTab('caption');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  const handleSelectOverlayFromTimeline = useCallback(() => {
    setLayerFocus('video');
    setActiveVideoTool('overlay');
    setShowExportPanel(false);
    setPanelCollapsed(false);
  }, []);

  // Immediate tool clicks from Layer Toolbars
  const handleSelectVideoTool = (tool: VideoLayerToolId) => {
    setShowExportPanel(false);
    setPanelCollapsed(false);
    if (tool === 'split') {
      handleSplitClip();
      setActiveVideoTool('split');
      return;
    }
    if (tool === 'duplicate') {
      handleDuplicateClip();
      setActiveVideoTool('duplicate');
      return;
    }
    if (tool === 'delete') {
      handleDeleteClip();
      setActiveVideoTool('delete');
      return;
    }
    if (tool === 'replace') {
      replaceClipInputRef.current?.click();
      setActiveVideoTool('replace');
      return;
    }
    setActiveVideoTool(tool);
  };

  const handleSelectAudioTool = (tool: AudioLayerToolId) => {
    setShowExportPanel(false);
    setPanelCollapsed(false);
    if (tool === 'duplicate') {
      setStage((prev) => ({
        ...prev,
        effectLayers: [
          ...prev.effectLayers,
          {
            id: `fx-echo-${Date.now().toString(36)}`,
            kind: 'echo',
            category: 'audio',
            name: 'Echo / Delay',
            enabled: true,
            intensity: 0.32,
            param2: 0.35,
            param3: 0.38,
          },
        ],
      }));
      setAudioStatusMsg('Duplicated & layered rhythmic audio repeat.');
      setActiveAudioTool('duplicate');
      return;
    }
    if (tool === 'delete') {
      engineRef.current?.pause();
      setIsPlaying(false);
      updateFxField('masterVolume', 0);
      setAudioStatusMsg('Audio muted/cleared — tap Undo or upload a new track.');
      setActiveAudioTool('delete');
      return;
    }
    setActiveAudioTool(tool);
  };

  const getAudioMetrics = useCallback(() => {
    if (!engineRef.current) {
      return { bassEnergy: 0, bins: new Uint8Array(64) };
    }
    return engineRef.current.getAudioVisualMetrics();
  }, []);

  const getCurrentTime = useCallback(() => {
    return engineRef.current ? engineRef.current.getCurrentTime() : 0;
  }, []);

  const getEffectiveSpeed = useCallback(() => {
    return engineRef.current?.getEffectivePlaybackSpeed() ?? fxRef.current.speed;
  }, []);

  if (viewMode === 'home') {
    return (
      <>
        <HomeLauncher
          activeTab={homeTab}
          onSelectTab={setHomeTab}
          hasExistingWork={hasOpenedEditor}
          trackName={trackMeta.name}
          stage={stage}
          fx={fx}
          savedProjects={savedProjects}
          trashedProjects={trashedProjects}
          inboxItems={inboxItems}
          preferences={studioPrefs}
          creatorAccount={creatorAccount}
          accountTier={accountTier}
          communityTemplates={communityTemplates}
          onCreateNewProject={handleCreateNewProject}
          onResumeProject={handleResumeProject}
          onOpenDemoLoop={handleOpenTemplate}
          onOpenTemplatePreset={handleOpenTemplatePreset}
          onUseCommunityTemplate={handleUseCommunityTemplate}
          onPublishCommunityTemplate={handlePublishCommunityTemplate}
          onDeleteCommunityTemplate={handleDeleteCommunityTemplate}
          onSignInWithGmail={handleSignInWithGmail}
          onUpdateCreatorAccount={handleUpdateCreatorAccount}
          onSignOutAccount={handleSignOutAccount}
          onSaveCurrentProject={(title) => saveWorkspaceSnapshot(title, true)}
          onLoadSavedProject={handleLoadSavedProject}
          onExportSavedProject={handleExportSavedProject}
          onDuplicateSavedProject={handleDuplicateSavedProject}
          onRenameSavedProject={handleRenameSavedProject}
          onDeleteSavedProject={handleDeleteSavedProject}
          onRestoreTrashedProject={handleRestoreTrashedProject}
          onDeleteTrashedPermanently={handleDeleteTrashedPermanently}
          onEmptyTrash={handleEmptyTrash}
          onBatchDeleteSavedProjects={handleBatchDeleteSavedProjects}
          onBatchDuplicateSavedProjects={handleBatchDuplicateSavedProjects}
          onBatchRestoreTrashedProjects={handleBatchRestoreTrashedProjects}
          onBatchDeleteTrashedPermanently={handleBatchDeleteTrashedPermanently}
          onImportProjectMedia={handleImportProjectMedia}
          isOnline={isOnline}
          isCheckingNetwork={isCheckingNetwork}
          onRetryConnection={recheckConnection}
          onlineDemoLoops={onlineAssets.demoLoops}
          assetsOnlineAvailable={onlineAssets.isAvailable}
          assetsLoading={onlineAssets.isLoading}
          onRetryAssets={() => void onlineAssets.retryFetchAssets()}
          onMarkInboxRead={handleMarkInboxRead}
          onMarkAllInboxRead={handleMarkAllInboxRead}
          onDismissInboxItem={handleDismissInboxItem}
          onUpdatePreferences={handleUpdatePreferences}
        />
      </>
    );
  }

  // Decide which tool sub-panel to render inside the expandable panel dock
  const renderToolPanelContent = () => {
    if (showExportPanel) return null; // ExportTab stays permanently mounted below

    if (layerFocus === 'video') {
      switch (activeVideoTool) {
        case 'animation':
        case 'split':
        case 'duplicate':
        case 'delete':
        case 'replace':
          return (
            <EditClipPanel
              stage={stage}
              accountTier={accountTier}
              currentPlayheadSec={playheadDisplaySec}
              beats={beatMarkers}
              onSeek={handleTimelineSeek}
              onChangeStage={setStage}
              onSplitClip={handleSplitClip}
              onDuplicateClip={handleDuplicateClip}
              onDeleteClip={handleDeleteClip}
              onAddClip={handleQuickAddClip}
              onReplaceClipImage={() => replaceClipInputRef.current?.click()}
              onFreezeFrame={handleFreezeFrameAtPlayhead}
              onExtractAudio={openExtractVideoAudioPicker}
            />
          );
        case 'effect':
          return (
            <EffectsTab
              stage={stage}
              initialCategory="visual"
              accountTier={accountTier}
              onlineEffects={onlineAssets.effects}
              onlineVideoEffects={onlineAssets.videoEffects}
              onlineFilters={onlineAssets.filters}
              assetsOnlineAvailable={onlineAssets.isAvailable}
              assetsLoading={onlineAssets.isLoading}
              onRetryAssets={() => void onlineAssets.retryFetchAssets()}
              onChangeStage={setStage}
              onUnlockAudio={() => engineRef.current?.unlock()}
              customPresets={customPresets}
              onSaveCustomPreset={handleSaveCustomPreset}
              onApplyCustomPreset={handleApplyCustomPreset}
              onDeleteCustomPreset={handleDeleteCustomPreset}
            />
          );
        case 'crop':
          return (
            <AspectRatioPanel
              stage={stage}
              exportResolution={exportConfig.resolution}
              onChangeStage={setStage}
            />
          );
        case 'overlay':
          return (
            <VideoOverlayPanel
              stage={stage}
              currentPlayheadSec={playheadDisplaySec}
              onSeek={handleTimelineSeek}
              onChangeStage={setStage}
              onUploadOverlayImage={() => overlayInputRef.current?.click()}
            />
          );
        case 'adjust':
          return <AdjustPanel stage={stage} onChangeStage={setStage} />;
        case 'retouch':
          return <AdjustPanel stage={stage} focusRetouch onChangeStage={setStage} />;
        case 'filter':
          return (
            <FilterPanel
              stage={stage}
              onlineFilters={onlineAssets.filters}
              assetsOnlineAvailable={onlineAssets.isAvailable}
              assetsLoading={onlineAssets.isLoading}
              onRetryAssets={() => void onlineAssets.retryFetchAssets()}
              onChangeStage={setStage}
            />
          );
        case 'video-quality':
          return (
            <VideoQualityPanel
              exportConfig={exportConfig}
              accountTier={accountTier}
              onChangeExportConfig={setExportConfig}
              onOpenExport={() => setShowExportPanel(true)}
            />
          );
        case 'remove-background':
          return (
            <BackgroundPanel
              stage={stage}
              customScene={customScene}
              focusRemoveBg
              onSelectScene={(src, label) =>
                setStage((prev) => ({
                  ...prev,
                  imageSrc: src,
                  imageLabel: label,
                  videoClips: prev.videoClips.map((c) =>
                    c.id === prev.activeVideoClipId
                      ? { ...c, label, imageSrc: src }
                      : c
                  ),
                }))
              }
              onTriggerImageUpload={() => imageInputRef.current?.click()}
              onChangeStage={setStage}
            />
          );
        case 'change-background':
        default:
          return (
            <BackgroundPanel
              stage={stage}
              customScene={customScene}
              onSelectScene={(src, label) =>
                setStage((prev) => ({
                  ...prev,
                  imageSrc: src,
                  imageLabel: label,
                  videoClips: prev.videoClips.map((c) =>
                    c.id === prev.activeVideoClipId
                      ? { ...c, label, imageSrc: src }
                      : c
                  ),
                }))
              }
              onTriggerImageUpload={() => imageInputRef.current?.click()}
              onChangeStage={setStage}
            />
          );
      }
    }

    if (layerFocus === 'audio') {
      switch (activeAudioTool) {
        case 'record':
          return <AudioRecordPanel onRecordedBlob={handleRecordedBlob} />;
        case 'beats':
          return (
            <AudioBeatsPanel
              beatsEnabled={beatsEnabled}
              bpm={detectedBpm}
              beatCount={beatMarkers.length}
              beats={beatMarkers}
              currentPlayheadSec={playheadDisplaySec}
              snapToBeat={snapToBeat}
              onToggleBeats={() => setBeatsEnabled((v) => !v)}
              onToggleSnapToBeat={() => setSnapToBeat((v) => !v)}
              onDetectBeats={() => {
                const buf = engineRef.current?.getBuffer();
                if (buf) {
                  const res = detectAudioBeats(buf);
                  setDetectedBpm(res.bpm);
                  setBeatMarkers(res.beats);
                  setBeatsEnabled(true);
                }
              }}
              onAddManualBeat={handleAddManualBeat}
              onRemoveBeatAt={handleRemoveBeatAt}
              onClearBeats={handleClearBeats}
              onSeek={handleTimelineSeek}
              onAlignCutToNearestBeat={handleAlignActiveClipCutToNearestBeat}
            />
          );
        case 'isolate-voice':
        case 'enhance-voice':
        case 'reduce-noise':
          return (
            <AudioVoiceToolsPanel
              mode={activeAudioTool}
              fx={fx}
              onUpdateFx={updateFxField}
            />
          );
        case 'audio-effect':
          return (
            <EffectsTab
              stage={stage}
              initialCategory="audio"
              accountTier={accountTier}
              onlineEffects={onlineAssets.effects}
              onlineVideoEffects={onlineAssets.videoEffects}
              onlineFilters={onlineAssets.filters}
              assetsOnlineAvailable={onlineAssets.isAvailable}
              assetsLoading={onlineAssets.isLoading}
              onRetryAssets={() => void onlineAssets.retryFetchAssets()}
              onChangeStage={setStage}
              onUnlockAudio={() => engineRef.current?.unlock()}
              customPresets={customPresets}
              onSaveCustomPreset={handleSaveCustomPreset}
              onApplyCustomPreset={handleApplyCustomPreset}
              onDeleteCustomPreset={handleDeleteCustomPreset}
            />
          );
        case 'transcript':
          return (
            <TranscriptPanel
              stage={stage}
              duration={trackMeta.duration}
              onChangeStage={setStage}
            />
          );
        case 'speed':
        case 'volume':
        case 'fade':
        case 'duplicate':
        case 'delete':
        default:
          return (
            <AudioTab
              trackMeta={trackMeta}
              fx={fx}
              activePresetId={activePresetId}
              accountTier={accountTier}
              focusSection={
                activeAudioTool === 'speed' ||
                activeAudioTool === 'volume' ||
                activeAudioTool === 'fade'
                  ? activeAudioTool
                  : undefined
              }
              onlineDemoLoops={onlineAssets.demoLoops}
              onlineSoundPresets={onlineAssets.soundPresets}
              onlineAmbienceAssets={onlineAssets.ambienceAssets}
              assetsOnlineAvailable={onlineAssets.isAvailable}
              assetsLoading={onlineAssets.isLoading}
              onRetryAssets={() => void onlineAssets.retryFetchAssets()}
              onUploadAudio={openAudioPicker}
              onExtractAudioFromVideo={openExtractVideoAudioPicker}
              onSelectDemoLoop={(loopId) => {
                engineRef.current?.unlock();
                void loadDemoTrack(loopId, true);
              }}
              onApplyPreset={applyPreset}
              onUpdateFx={updateFxField}
              onUpdateFxPatch={updateFxPatch}
              onResetTrimAndFades={resetTrimAndFades}
              onResetFx={resetToClean}
              customPresets={customPresets}
              onSaveCustomPreset={handleSaveCustomPreset}
              onApplyCustomPreset={handleApplyCustomPreset}
              onDeleteCustomPreset={handleDeleteCustomPreset}
            />
          );
      }
    }

    // Root Editor Toolbar Tabs
    switch (activeRootTab) {
      case 'edit':
        return (
          <EditClipPanel
            stage={stage}
            accountTier={accountTier}
            currentPlayheadSec={playheadDisplaySec}
            beats={beatMarkers}
            onSeek={handleTimelineSeek}
            onChangeStage={setStage}
            onSplitClip={handleSplitClip}
            onDuplicateClip={handleDuplicateClip}
            onDeleteClip={handleDeleteClip}
            onAddClip={handleQuickAddClip}
            onReplaceClipImage={() => replaceClipInputRef.current?.click()}
            onFreezeFrame={handleFreezeFrameAtPlayhead}
            onExtractAudio={openExtractVideoAudioPicker}
          />
        );
      case 'audio':
        return (
          <AudioTab
            trackMeta={trackMeta}
            fx={fx}
            activePresetId={activePresetId}
            accountTier={accountTier}
            onlineDemoLoops={onlineAssets.demoLoops}
            onlineSoundPresets={onlineAssets.soundPresets}
            onlineAmbienceAssets={onlineAssets.ambienceAssets}
            assetsOnlineAvailable={onlineAssets.isAvailable}
            assetsLoading={onlineAssets.isLoading}
            onRetryAssets={() => void onlineAssets.retryFetchAssets()}
            onUploadAudio={openAudioPicker}
            onExtractAudioFromVideo={openExtractVideoAudioPicker}
            onSelectDemoLoop={(loopId) => {
              engineRef.current?.unlock();
              void loadDemoTrack(loopId, true);
            }}
            onApplyPreset={applyPreset}
            onUpdateFx={updateFxField}
            onUpdateFxPatch={updateFxPatch}
            onResetTrimAndFades={resetTrimAndFades}
            onResetFx={resetToClean}
            customPresets={customPresets}
            onSaveCustomPreset={handleSaveCustomPreset}
            onApplyCustomPreset={handleApplyCustomPreset}
            onDeleteCustomPreset={handleDeleteCustomPreset}
          />
        );
      case 'text':
        return (
          <TextTab
            stage={stage}
            subtitleSummary={subtitleSummary}
            currentPlayheadSec={playheadDisplaySec}
            onSeek={handleTimelineSeek}
            onChangeStage={setStage}
            onReplayAnimation={() => setTextAnimResetSeq((n) => n + 1)}
          />
        );
      case 'effect':
        return (
          <EffectsTab
            stage={stage}
            initialCategory="visual"
            accountTier={accountTier}
            onlineEffects={onlineAssets.effects}
            onlineVideoEffects={onlineAssets.videoEffects}
            onlineFilters={onlineAssets.filters}
            assetsOnlineAvailable={onlineAssets.isAvailable}
            assetsLoading={onlineAssets.isLoading}
            onRetryAssets={() => void onlineAssets.retryFetchAssets()}
            onChangeStage={setStage}
            onUnlockAudio={() => engineRef.current?.unlock()}
            customPresets={customPresets}
            onSaveCustomPreset={handleSaveCustomPreset}
            onApplyCustomPreset={handleApplyCustomPreset}
            onDeleteCustomPreset={handleDeleteCustomPreset}
          />
        );
      case 'caption':
        return (
          <CaptionPanel
            stage={stage}
            duration={trackMeta.duration}
            onChangeStage={setStage}
          />
        );
      case 'filter':
        return (
          <FilterPanel
            stage={stage}
            onlineFilters={onlineAssets.filters}
            assetsOnlineAvailable={onlineAssets.isAvailable}
            assetsLoading={onlineAssets.isLoading}
            onRetryAssets={() => void onlineAssets.retryFetchAssets()}
            onChangeStage={setStage}
          />
        );
      case 'adjust':
        return <AdjustPanel stage={stage} onChangeStage={setStage} />;
      case 'sticker':
        return (
          <StickerPanel
            stage={stage}
            onlineStickers={onlineAssets.stickers}
            assetsOnlineAvailable={onlineAssets.isAvailable}
            assetsLoading={onlineAssets.isLoading}
            onRetryAssets={() => void onlineAssets.retryFetchAssets()}
            onChangeStage={setStage}
          />
        );
      case 'transcript':
        return (
          <TranscriptPanel
            stage={stage}
            duration={trackMeta.duration}
            onChangeStage={setStage}
          />
        );
      case 'aspect-ratio':
        return (
          <AspectRatioPanel
            stage={stage}
            exportResolution={exportConfig.resolution}
            onChangeStage={setStage}
          />
        );
      case 'background':
      default:
        return (
          <BackgroundPanel
            stage={stage}
            customScene={customScene}
            onSelectScene={(src, label) =>
              setStage((prev) => ({
                ...prev,
                imageSrc: src,
                imageLabel: label,
                videoClips: prev.videoClips.map((c) =>
                  c.id === prev.activeVideoClipId
                    ? { ...c, label, imageSrc: src }
                    : c
                ),
              }))
            }
            onTriggerImageUpload={() => imageInputRef.current?.click()}
            onChangeStage={setStage}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0C0B] text-[#F4EFEA] flex flex-col">
      {/* Hidden File Pickers */}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg,.webm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleAudioFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={extractAudioInputRef}
        type="file"
        accept="video/*,.mp4,.webm,.mov,.m4v"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleExtractAudioFromVideoFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceClipInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={addClipInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleAddClipFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={overlayInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleOverlayFile(f);
          e.target.value = '';
        }}
      />

      {/* CapCut-Style Top Editor Bar (Close/Back, MLC, Quality Selector, Export) */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#11100E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleCloseToHome}
              aria-label="Close editor and return to projects"
              title="Back to New Project home"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1A1714] text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <span className="font-display text-lg font-medium tracking-tight text-[#F4EFEA]">
                MLC
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <PWAInstallButton />

            {/* Top Bar Quality Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowQualityMenu((v) => !v)}
                aria-expanded={showQualityMenu}
                className="flex h-9 items-center gap-1 rounded-lg border border-white/12 bg-[#1B1815] px-2.5 text-xs font-mono-tabular font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
              >
                <span>{exportConfig.resolution}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#9E958B]" aria-hidden="true" />
              </button>

              {showQualityMenu && (
                <div className="absolute right-0 top-11 z-40 w-64 rounded-xl border border-white/12 bg-[#161412] p-2.5 shadow-xl space-y-2.5">
                  <div className="space-y-1">
                    <span className="block px-1 text-[10px] text-[#9E958B]">
                      Resolution
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {EXPORT_RESOLUTION_STOPS.map((r) => {
                        const isPro = isProResolution(r);
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              setExportConfig((prev) => ({ ...prev, resolution: r }));
                              if (isPro && accountTier !== 'premium') {
                                setQualityProNotice(
                                  `${r.toUpperCase()} PRO selected — available in preview; Premium required to export.`
                                );
                              } else {
                                setQualityProNotice(null);
                              }
                            }}
                            className={`flex h-8 flex-col items-center justify-center rounded text-[11px] font-mono-tabular leading-none ${
                              exportConfig.resolution === r
                                ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                                : 'bg-[#100E0D] text-[#9E958B]'
                            }`}
                          >
                            <span>{r}</span>
                            {isPro && (
                              <span
                                className={`text-[7px] font-sans font-bold uppercase ${
                                  exportConfig.resolution === r
                                    ? 'text-[#110F0D]'
                                    : 'text-[#E59A4C]'
                                }`}
                              >
                                PRO
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {qualityProNotice && (
                      <p className="rounded bg-[#E59A4C]/12 px-2 py-1 text-[10px] text-[#F4EFEA]">
                        {qualityProNotice}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <span className="block px-1 text-[10px] text-[#9E958B]">
                      Frame rate
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {EXPORT_FPS_STOPS.map((fps) => (
                        <button
                          key={fps}
                          type="button"
                          onClick={() =>
                            setExportConfig((prev) => ({ ...prev, fps }))
                          }
                          className={`h-7 rounded text-[11px] font-mono-tabular ${
                            exportConfig.fps === fps
                              ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                              : 'bg-[#100E0D] text-[#9E958B]'
                          }`}
                        >
                          {fps}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="block px-1 text-[10px] text-[#9E958B]">
                      Bitrate (Mbps)
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {EXPORT_BITRATE_STOPS.map((mbps) => (
                        <button
                          key={mbps}
                          type="button"
                          onClick={() =>
                            setExportConfig((prev) => ({ ...prev, bitrateMbps: mbps }))
                          }
                          className={`h-7 rounded text-[11px] font-mono-tabular ${
                            (exportConfig.bitrateMbps || 10) === mbps
                              ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                              : 'bg-[#100E0D] text-[#9E958B]'
                          }`}
                        >
                          {mbps}M
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowQualityMenu(false);
                setShowExportPanel(true);
                setPanelCollapsed(false);
              }}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isVideoRecording ? 'Exporting…' : 'Export'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Editor Workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-6 py-3 sm:py-5 pb-24 lg:pb-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6 lg:items-start">
          {/* Primary Column: Live Preview Canvas + Play/Pause/Undo/Redo + Multi-Layer Timeline */}
          <section className="space-y-3 lg:col-span-7">
            <VisualStage
              ref={canvasRef}
              stage={stage}
              exportResolution={exportConfig.resolution}
              targetFps={exportConfig.fps}
              isPlaying={isPlaying}
              speed={fx.speed}
              textAnimResetSeq={textAnimResetSeq}
              isExportReady={showExportPanel || isVideoRecording}
              effectiveWatermark={effectiveStageWatermark}
              getEffectiveSpeed={getEffectiveSpeed}
              getCurrentTime={getCurrentTime}
              getAudioMetrics={getAudioMetrics}
              onImageFileDrop={handleImageFile}
              onTriggerImageUpload={handleTriggerImageUpload}
              onSelectTextLayer={handleSelectTextLayerFromStage}
              onUpdateTextLayerPosition={handleUpdateTextLayerPosition}
              onSelectStickerLayer={handleSelectStickerLayerFromStage}
              onUpdateStickerPosition={handleUpdateStickerPosition}
            />

            {/* Transport Row: Timecode | Play / Pause | Undo / Redo */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#141210] px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  ref={timecodeElRef}
                  className="font-mono-tabular text-xs font-medium text-[#F4EFEA]"
                >
                  {formatTimecode(playheadDisplaySec)}
                </span>
                <span className="text-xs text-[#7D756D] font-mono-tabular">
                  / {formatTimecode(effectiveDurationSec)}
                </span>
                <span className="hidden sm:inline text-[10px] text-[#9E958B] truncate">
                  ·{' '}
                  {accountTier === 'premium'
                    ? 'Premium · No Watermark'
                    : effectiveDurationSec > NORMAL_WATERMARK_FREE_MAX_SEC
                      ? '>60s · Watermark On'
                      : '≤60s · No Watermark'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLoopEnabled((v) => !v)}
                  aria-pressed={loopEnabled}
                  aria-label="Toggle loop playback"
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                    loopEnabled
                      ? 'border-[#E59A4C]/50 bg-[#E59A4C]/12 text-[#E59A4C]'
                      : 'border-white/10 bg-[#1B1815] text-[#9E958B]'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={isAudioLoading}
                  onClick={() => void togglePlayback()}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E59A4C] text-[#110F0D] shadow transition-transform hover:scale-[1.04] active:scale-[0.97] disabled:opacity-60"
                >
                  {isAudioLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={openAudioPicker}
                  aria-label="Upload audio track"
                  title="Load Audio"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#F4EFEA] hover:border-[#E59A4C]/55"
                >
                  <Upload className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  aria-label="Undo"
                  title="Undo"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 disabled:opacity-35"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  aria-label="Redo"
                  title="Redo"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 disabled:opacity-35"
                >
                  <Redo2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {accountTier !== 'premium' && activeProItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E59A4C]/30 bg-[#E59A4C]/10 px-3 py-1.5 text-[11px] text-[#F4EFEA]">
                <span>
                  <span className="font-semibold text-[#E59A4C]">
                    PRO Preview ({activeProItems.length})
                  </span>
                  {' · '}Available in preview; Premium required to export.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowQualityMenu(false);
                    setShowExportPanel(true);
                    setPanelCollapsed(false);
                  }}
                  className="font-semibold text-[#E59A4C] hover:underline whitespace-nowrap"
                >
                  Review Export
                </button>
              </div>
            )}

            {/* Multi-Layer Timeline */}
            <TimelinePanel
              stage={stage}
              trackName={trackMeta.name}
              duration={trackMeta.duration}
              peaks={peaks}
              beats={beatMarkers}
              beatsEnabled={beatsEnabled}
              snapToBeat={snapToBeat}
              onToggleSnapToBeat={() => setSnapToBeat((v) => !v)}
              isPlaying={isPlaying}
              getCurrentTime={getCurrentTime}
              resetSignal={waveformResetSeq}
              layerFocus={layerFocus}
              onSeek={handleTimelineSeek}
              onScrubPreview={handleScrubPreview}
              onSelectVideoClip={handleSelectVideoClipFromTimeline}
              onAddVideoClip={handleQuickAddClip}
              onTrimVideoClipDuration={handleTrimVideoClipDuration}
              onSelectTransitionBetweenClips={handleSelectTransitionBetweenClips}
              onSelectAudioLayer={handleSelectAudioFromTimeline}
              onSelectTextBar={handleSelectTextFromTimeline}
              onSelectEffectBar={handleSelectEffectFromTimeline}
              onSelectStickerBar={handleSelectStickerFromTimeline}
              onSelectCaptionBar={handleSelectCaptionFromTimeline}
              onSelectOverlayBar={handleSelectOverlayFromTimeline}
            />

            {audioStatusMsg && (
              <p
                role="status"
                className="rounded-lg border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-3 py-2 text-xs text-[#F4EFEA]"
              >
                {audioStatusMsg}
              </p>
            )}

            {audioError && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/35 bg-red-500/12 px-3 py-2 text-xs text-red-200"
              >
                {audioError}
              </p>
            )}
          </section>

          {/* Secondary Column: Tool Controls Panel & Desktop Docked Bottom Toolbar */}
          <aside className="space-y-3 lg:col-span-5">
            {/* Desktop Sticky Toolbar on Top of Right Column */}
            <div className="hidden lg:block">
              <BottomToolbar
                layerFocus={layerFocus}
                activeRootTab={activeRootTab}
                activeAudioTool={activeAudioTool}
                activeVideoTool={activeVideoTool}
                onExitLayerFocus={() => {
                  setLayerFocus('root');
                  setShowExportPanel(false);
                }}
                onSelectRootTab={(tab) => {
                  setShowExportPanel(false);
                  setPanelCollapsed(false);
                  setActiveRootTab(tab);
                }}
                onSelectAudioTool={handleSelectAudioTool}
                onSelectVideoTool={handleSelectVideoTool}
              />
            </div>

            {/* Active Contextual Tool Panel Container */}
            <div className="rounded-xl border border-white/8 bg-[#161412]">
              <div className="flex items-center justify-between border-b border-white/6 px-4 py-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#9E958B]">
                  {layerFocus === 'audio'
                    ? `Audio Layer · ${activeAudioTool.replace('-', ' ')}`
                    : layerFocus === 'video'
                      ? `Video Layer · ${activeVideoTool.replace('-', ' ')}`
                      : `${activeRootTab.replace('-', ' ')}`}
                </span>
                <button
                  type="button"
                  onClick={() => setPanelCollapsed((v) => !v)}
                  aria-label={panelCollapsed ? 'Expand tool panel' : 'Collapse tool panel'}
                  className="flex h-7 items-center gap-1 rounded px-2 text-[11px] text-[#9E958B] hover:text-[#F4EFEA]"
                >
                  {panelCollapsed ? (
                    <>
                      <span>Show</span>
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Minimize</span>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              {!panelCollapsed && (
                <div className="p-4">
                  <motion.div
                    key={`${layerFocus}-${
                      layerFocus === 'audio'
                        ? activeAudioTool
                        : layerFocus === 'video'
                          ? activeVideoTool
                          : activeRootTab
                    }`}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                  >
                    {renderToolPanelContent()}
                  </motion.div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Fixed Bottom CapCut Toolbar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-[#0D0C0B]/95 p-2 backdrop-blur-md lg:hidden">
        <BottomToolbar
          layerFocus={layerFocus}
          activeRootTab={activeRootTab}
          activeAudioTool={activeAudioTool}
          activeVideoTool={activeVideoTool}
          onExitLayerFocus={() => {
            setLayerFocus('root');
            setShowExportPanel(false);
          }}
          onSelectRootTab={(tab) => {
            setShowExportPanel(false);
            setPanelCollapsed(false);
            setActiveRootTab(tab);
          }}
          onSelectAudioTool={handleSelectAudioTool}
          onSelectVideoTool={handleSelectVideoTool}
        />
      </div>

      {/* Export Settings Sheet / Modal */}
      <div
        className={
          showExportPanel
            ? 'fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4 backdrop-blur-sm'
            : 'hidden'
        }
        role="dialog"
        aria-modal={showExportPanel}
        aria-label="Export settings"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isVideoRecording) {
            setShowExportPanel(false);
          }
        }}
      >
        <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl border border-white/12 bg-[#161412] p-4 sm:rounded-2xl sm:p-5 shadow-2xl">
          <ExportTab
            engine={engineRef.current}
            canvasRef={canvasRef}
            trackMeta={trackMeta}
            fx={fx}
            stage={stage}
            exportConfig={exportConfig}
            accountTier={accountTier}
            effectiveProjectDurationSec={effectiveDurationSec}
            isOnline={isOnline}
            onChangeStage={setStage}
            onChangeFx={(nextFx) => {
              setFx(nextFx);
              engineRef.current?.updateFx(nextFx);
            }}
            onChangeExportConfig={setExportConfig}
            onPrepareVideoExport={() => setTextAnimResetSeq((n) => n + 1)}
            onSyncPlayState={(playing) => {
              setIsPlaying(playing);
              setWaveformResetSeq((n) => n + 1);
            }}
            onRecordingStateChange={setIsVideoRecording}
            onExportComplete={handleExportComplete}
            onOpenUpgrade={() => {
              setHomeTab('me');
              handleCloseToHome();
            }}
            onClose={() => {
              setShowExportPanel(false);
            }}
          />
        </div>
      </div>

      <OfflineIndicator
        isOnline={isOnline}
        isChecking={isCheckingNetwork || onlineAssets.isLoading}
        onRetry={() => void onlineAssets.retryFetchAssets()}
        variant="floating"
      />
    </div>
  );
}
