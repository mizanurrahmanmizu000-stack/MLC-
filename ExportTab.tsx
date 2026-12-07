import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crown,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Lock,
  Music,
  Share2,
  X,
  Zap,
} from 'lucide-react';
import type { LofiAudioEngine } from '../../audio/lofiEngine';
import {
  calculateEffectiveAudioDuration,
  calculateEffectiveProjectDuration,
  collectActiveProItems,
  EXPORT_BITRATE_STOPS,
  EXPORT_FPS_STOPS,
  EXPORT_RESOLUTION_STOPS,
  getCanvasDimensions,
  isProResolution,
  NORMAL_WATERMARK_FREE_MAX_SEC,
  resolveWatermarkPolicy,
  stripProFeaturesFromStageAndConfig,
  type AccountTier,
  type AudioFxState,
  type AudioTrackMeta,
  type ExportBitrateMbps,
  type ExportFormat,
  type ExportFps,
  type ExportMode,
  type ExportQualityTier,
  type ExportResolution,
  type VideoExportConfig,
  type VisualAspectRatio,
  type VisualStageState,
  type WatermarkPosition,
} from '../../types/studio';
import {
  buildMlcExportFilename,
  saveMlcExportFile,
  shareMlcExportFile,
  triggerBrowserBlobDownload,
  validateExportBlob,
  type ExportSaveVia,
} from '../../utils/exportFileSaver';
import { encodeAnimatedGifBlob } from '../../utils/gifEncoder';
import { formatTimecode } from '../WaveformScrubber';

interface ExportTabProps {
  engine: LofiAudioEngine;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  trackMeta: AudioTrackMeta;
  fx: AudioFxState;
  stage: VisualStageState;
  exportConfig: VideoExportConfig;
  accountTier?: AccountTier;
  effectiveProjectDurationSec?: number;
  isOnline?: boolean;
  onChangeStage: React.Dispatch<React.SetStateAction<VisualStageState>>;
  onChangeFx?: (nextFx: AudioFxState) => void;
  onChangeExportConfig: React.Dispatch<React.SetStateAction<VideoExportConfig>>;
  onPrepareVideoExport: () => void;
  onSyncPlayState: (playing: boolean) => void;
  onRecordingStateChange?: (recording: boolean) => void;
  onExportComplete?: (info: {
    kind: 'video' | 'gif' | 'wav';
    filename: string;
    detail: string;
  }) => void;
  onOpenUpgrade?: () => void;
  onClose?: () => void;
}

const FORMAT_OPTIONS: { id: ExportFormat; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'webm-vp9', label: 'WebM VP9' },
  { id: 'webm-vp8', label: 'WebM VP8' },
  { id: 'mp4', label: 'MP4' },
];

const QUALITY_PRESETS: {
  id: ExportQualityTier;
  label: string;
  mult: number;
  recommendedBitrate: ExportBitrateMbps;
  description: string;
}[] = [
  {
    id: 'standard',
    label: 'Standard',
    mult: 0.85,
    recommendedBitrate: 5,
    description: 'Compact size',
  },
  {
    id: 'high',
    label: 'High',
    mult: 1.0,
    recommendedBitrate: 10,
    description: 'Recommended',
  },
  {
    id: 'studio',
    label: 'Studio',
    mult: 1.18,
    recommendedBitrate: 20,
    description: 'High detail',
  },
];

const WATERMARK_POSITIONS: { id: WatermarkPosition; label: string }[] = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

const RES_LABELS: Record<ExportResolution, string> = {
  '480p': '480p',
  '720p': '720p',
  '1080p': '1080p',
  '2k': '2k',
  '4k': '4k',
};

const BITRATE_DESCRIPTORS: Record<ExportBitrateMbps, string> = {
  5: 'Low',
  10: 'Recommended',
  20: 'High',
  50: 'Ultra',
};

function resolveMimeType(format: ExportFormat): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidatesByFormat: Record<ExportFormat, string[]> = {
    auto: [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ],
    'webm-vp9': [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ],
    'webm-vp8': ['video/webm;codecs=vp8,opus', 'video/webm'],
    mp4: [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ],
  };
  const candidates = candidatesByFormat[format] || candidatesByFormat.auto;
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

function getGifDimensions(
  aspectRatio: VisualAspectRatio,
  resolution: ExportResolution
): { width: number; height: number; wasCapped: boolean } {
  const { width: srcW, height: srcH } = getCanvasDimensions(aspectRatio, resolution);
  const maxLongByRes: Record<ExportResolution, number> = {
    '480p': 480,
    '720p': 560,
    '1080p': 640,
    '2k': 640,
    '4k': 640,
  };
  const maxSide = maxLongByRes[resolution] || 560;
  const longest = Math.max(srcW, srcH);
  if (longest <= maxSide) {
    return { width: srcW, height: srcH, wasCapped: false };
  }
  const scale = maxSide / longest;
  const width = Math.max(120, Math.round((srcW * scale) / 2) * 2);
  const height = Math.max(120, Math.round((srcH * scale) / 2) * 2);
  return { width, height, wasCapped: true };
}

interface SteppedStopSliderProps<T extends string | number> {
  label: string;
  activeBadge: string;
  stops: readonly { value: T; label: string }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
  subNote?: string;
}

function SteppedStopSlider<T extends string | number>({
  label,
  activeBadge,
  stops,
  value,
  disabled = false,
  onChange,
  subNote,
}: SteppedStopSliderProps<T>) {
  const foundIdx = stops.findIndex((s) => s.value === value);
  const activeIdx = foundIdx >= 0 ? foundIdx : stops.length - 1;
  const pct = stops.length > 1 ? (activeIdx / (stops.length - 1)) * 100 : 0;

  return (
    <div
      className={`rounded-xl border border-white/8 bg-[#12100E] px-3.5 py-3 space-y-2.5 transition-opacity ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#F4EFEA]">{label}</span>
        <span className="text-xs font-mono-tabular font-medium text-[#E59A4C] whitespace-nowrap">
          {activeBadge}
        </span>
      </div>

      {/* Stepped Slider Track */}
      <div className="relative pt-1 pb-0.5">
        <div className="relative h-6 flex items-center">
          <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E59A4C] transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Stop Markers */}
          <div className="pointer-events-none absolute inset-x-0 flex items-center justify-between">
            {stops.map((stop, idx) => {
              const reached = idx <= activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <span
                  key={String(stop.value)}
                  className={`block rounded-full transition-all ${
                    isCurrent
                      ? 'h-4 w-4 border-2 border-[#110F0D] bg-[#E59A4C] shadow-[0_0_0_2px_rgba(229,154,76,0.35)]'
                      : reached
                        ? 'h-2.5 w-2.5 bg-[#E59A4C]'
                        : 'h-2.5 w-2.5 bg-[#3A352F] border border-white/15'
                  }`}
                />
              );
            })}
          </div>

          <input
            type="range"
            aria-label={label}
            min={0}
            max={stops.length - 1}
            step={1}
            disabled={disabled}
            value={activeIdx}
            onChange={(e) => {
              const nextStop = stops[Number(e.target.value)];
              if (nextStop) onChange(nextStop.value);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
        </div>

        {/* Clickable Stop Labels */}
        <div
          className="mt-1 grid gap-1"
          style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}
        >
          {stops.map((stop, idx) => {
            const isCurrent = idx === activeIdx;
            const alignClass =
              idx === 0
                ? 'justify-start text-left'
                : idx === stops.length - 1
                  ? 'justify-end text-right'
                  : 'justify-center text-center';
            return (
              <button
                key={String(stop.value)}
                type="button"
                disabled={disabled}
                onClick={() => onChange(stop.value)}
                className={`flex h-7 items-center ${alignClass} text-[11px] font-mono-tabular transition-colors disabled:cursor-not-allowed whitespace-nowrap ${
                  isCurrent
                    ? 'font-semibold text-[#E59A4C]'
                    : 'text-[#9E958B] hover:text-[#F4EFEA]'
                }`}
              >
                {stop.label}
              </button>
            );
          })}
        </div>
      </div>

      {subNote && (
        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#9E958B]">
          <Info className="mt-0.5 h-3 w-3 shrink-0 text-[#E59A4C]" aria-hidden="true" />
          <span>{subNote}</span>
        </p>
      )}
    </div>
  );
}

export const ExportTab: React.FC<ExportTabProps> = ({
  engine,
  canvasRef,
  trackMeta,
  fx,
  stage,
  exportConfig,
  accountTier = 'normal',
  effectiveProjectDurationSec,
  isOnline = true,
  onChangeStage,
  onChangeFx,
  onChangeExportConfig,
  onPrepareVideoExport,
  onSyncPlayState,
  onRecordingStateChange,
  onExportComplete,
  onOpenUpgrade,
  onClose,
}) => {
  const [wavProgress, setWavProgress] = useState<number | null>(null);
  const [exportStatus, setExportStatus] = useState<'idle' | 'recording' | 'encoding' | 'done'>(
    'idle'
  );
  const [exportProgress, setExportProgress] = useState(0);
  const [exportPhaseLabel, setExportPhaseLabel] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [wallElapsedSec, setWallElapsedSec] = useState(0);
  const [targetSecState, setTargetSecState] = useState(15);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resProNotice, setResProNotice] = useState<string | null>(null);
  const [resourceNotice, setResourceNotice] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [showQualityDropdown, setShowQualityDropdown] = useState(false);
  const [showWatermarkPicker, setShowWatermarkPicker] = useState(false);
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const [showProGateModal, setShowProGateModal] = useState(false);
  const [pendingGateKind, setPendingGateKind] = useState<'video' | 'gif' | 'wav' | null>(null);
  const [showPremiumInfoPanel, setShowPremiumInfoPanel] = useState(false);
  const [pendingAutoExportKind, setPendingAutoExportKind] = useState<'video' | 'gif' | 'wav' | null>(
    null
  );
  const [lastExportResult, setLastExportResult] = useState<{
    url: string;
    filename: string;
    summary: string;
    blob: Blob;
    mimeType: string;
    sizeBytes: number;
    sizeLabel: string;
    folderPath: string;
    fullDisplayPath: string;
    savedVia: ExportSaveVia;
    nativeUri?: string;
    fallbackNotice?: string;
  } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const gifRafRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const stoppingRef = useRef(false);
  const prevLoopRef = useRef<boolean | null>(null);
  const lastExportUrlRef = useRef<string | null>(null);

  const activeProItems = useMemo(
    () => collectActiveProItems(stage, fx, exportConfig),
    [stage, fx, exportConfig]
  );

  const wavProItems = useMemo(
    () =>
      activeProItems.filter(
        (item) =>
          item.kind === 'speed-curve' ||
          (item.kind === 'effect' && (item.detail === 'Audio FX' || item.detail === 'Voice FX'))
      ),
    [activeProItems]
  );

  const gatedProItems = pendingGateKind === 'wav' ? wavProItems : activeProItems;

  useEffect(() => {
    if (accountTier === 'premium') {
      setResProNotice(null);
      setShowProGateModal(false);
      setPendingGateKind(null);
    }
  }, [accountTier]);

  const mode: ExportMode = exportConfig.mode || 'video';
  const fastExport = exportConfig.fastExport ?? true;
  const bitrateMbps: ExportBitrateMbps = exportConfig.bitrateMbps || 10;
  const effectiveFps: ExportFps = EXPORT_FPS_STOPS.includes(exportConfig.fps)
    ? exportConfig.fps
    : 30;

  const trimStart = Math.max(0, Math.min(Math.max(0, trackMeta.duration - 0.5), fx.trimStart || 0));
  const fullRenderedSeconds =
    effectiveProjectDurationSec ??
    calculateEffectiveProjectDuration(stage, fx, trackMeta.duration);

  const { width: outW, height: outH } = getCanvasDimensions(
    stage.aspectRatio,
    exportConfig.resolution
  );

  const gifSizing = useMemo(
    () => getGifDimensions(stage.aspectRatio, exportConfig.resolution),
    [stage.aspectRatio, exportConfig.resolution]
  );

  const targetSeconds =
    exportConfig.clipLength === 'full'
      ? Math.max(2, fullRenderedSeconds)
      : Number(exportConfig.clipLength);

  const gifTargetSeconds = Math.min(10, Math.max(2, targetSeconds));
  const gifTargetFps = Math.min(24, effectiveFps);
  const exportCheckDuration = mode === 'gif' ? gifTargetSeconds : targetSeconds;

  const watermarkPolicy = resolveWatermarkPolicy({
    accountTier,
    effectiveDurationSec: exportCheckDuration,
    requestedWatermark: stage.showWatermark,
  });

  const qualityPreset =
    QUALITY_PRESETS.find((q) => q.id === exportConfig.quality) || QUALITY_PRESETS[1];

  // Dynamic Estimated File Size calculation responding to Resolution, FPS, Bitrate, Quality & Mode
  const estimatedFileSizeLabel = useMemo(() => {
    if (mode === 'gif') {
      const pixels = gifSizing.width * gifSizing.height;
      const bytesPerFrame = pixels * 0.23; // 8-bit quantized LZW typical density
      const totalBytes = bytesPerFrame * gifTargetFps * gifTargetSeconds;
      const mb = Math.max(0.2, totalBytes / (1024 * 1024));
      return `~${mb >= 100 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
    }

    const resWeightMap: Record<ExportResolution, number> = {
      '480p': 0.72,
      '720p': 0.9,
      '1080p': 1.0,
      '2k': 1.32,
      '4k': 1.72,
    };
    const fpsWeightMap: Record<number, number> = {
      24: 0.88,
      25: 0.9,
      30: 1.0,
      50: 1.28,
      60: 1.38,
    };
    const resW = resWeightMap[exportConfig.resolution] ?? 1.0;
    const fpsW = fpsWeightMap[effectiveFps] ?? 1.0;
    const effectiveMbps = bitrateMbps * resW * fpsW * qualityPreset.mult;
    const totalMb = Math.max(0.4, ((effectiveMbps + 0.192) / 8) * targetSeconds);
    return `~${totalMb >= 100 ? totalMb.toFixed(0) : totalMb.toFixed(1)} MB`;
  }, [
    mode,
    gifSizing.width,
    gifSizing.height,
    gifTargetFps,
    gifTargetSeconds,
    exportConfig.resolution,
    effectiveFps,
    bitrateMbps,
    qualityPreset.mult,
    targetSeconds,
  ]);

  const stopCapturedVideoTracks = () => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = null;
    }
    engine.releaseMediaStream();
    if (prevLoopRef.current !== null) {
      engine.setLoop(prevLoopRef.current);
      prevLoopRef.current = null;
    }
  };

  const isExportingActive = exportStatus === 'recording' || exportStatus === 'encoding';
  const isBusy = wavProgress !== null || isExportingActive;

  useEffect(() => {
    onRecordingStateChange?.(isExportingActive);
  }, [isExportingActive, onRecordingStateChange]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (gifRafRef.current) cancelAnimationFrame(gifRafRef.current);
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
      stopCapturedVideoTracks();
      if (lastExportUrlRef.current) {
        URL.revokeObjectURL(lastExportUrlRef.current);
      }
    };
  }, []);

  const finalizeAndSaveExport = async (params: {
    blob: Blob;
    filename: string;
    mimeType: string;
    summary: string;
    kind: 'video' | 'gif' | 'wav';
    detail: string;
    autoDownload?: boolean;
  }) => {
    const { blob, filename, mimeType, summary, kind, detail, autoDownload = true } = params;
    const validation = await validateExportBlob(blob);
    if (!validation.valid) {
      throw new Error(validation.reason);
    }

    const url = URL.createObjectURL(blob);
    const saved = await saveMlcExportFile({
      blob,
      blobUrl: url,
      filename,
      mimeType,
      triggerDownloadInBrowser: autoDownload,
    });

    if (lastExportUrlRef.current) {
      URL.revokeObjectURL(lastExportUrlRef.current);
    }
    lastExportUrlRef.current = url;
    setLastExportResult({
      url,
      filename: saved.filename,
      summary,
      blob,
      mimeType,
      sizeBytes: saved.sizeBytes,
      sizeLabel: saved.sizeLabel,
      folderPath: saved.folderPath,
      fullDisplayPath: saved.fullDisplayPath,
      savedVia: saved.savedVia,
      nativeUri: saved.nativeUri,
      fallbackNotice: saved.fallbackNotice,
    });

    if (saved.fallbackNotice) {
      setResourceNotice(saved.fallbackNotice);
    }

    onExportComplete?.({
      kind,
      filename: saved.filename,
      detail: `${detail} · ${saved.sizeLabel} · ${saved.fullDisplayPath}`,
    });

    return saved;
  };

  const handleExportWav = async () => {
    setErrorMsg(null);
    setResourceNotice(null);
    setWavProgress(0.05);
    try {
      const blob = await engine.exportWavBlob((pct) => setWavProgress(pct * 0.9));
      const wavFilename = buildMlcExportFilename('wav');
      setWavProgress(0.95);
      await finalizeAndSaveExport({
        blob,
        filename: wavFilename,
        mimeType: 'audio/wav',
        summary: `${trackMeta.name} · WAV`,
        kind: 'wav',
        detail: `${trackMeta.name} rendered to stereo WAV`,
      });
      setWavProgress(1);
      setExportStatus('done');
      setTimeout(() => setWavProgress(null), 600);
    } catch (err) {
      setWavProgress(null);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to render WAV audio.');
    }
  };

  const stopActiveExport = (cancelled: boolean) => {
    cancelledRef.current = cancelled;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (gifRafRef.current) {
      cancelAnimationFrame(gifRafRef.current);
      gifRafRef.current = null;
    }
    if (!cancelled) {
      if (stoppingRef.current) return;
      stoppingRef.current = true;
      setExportStatus('encoding');
      setExportPhaseLabel('Finalizing encoded video file…');
      setExportProgress((prev) => Math.max(prev, 0.92));
    }
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore if already inactive
      }
    }
    if (cancelled) {
      stoppingRef.current = false;
      stopCapturedVideoTracks();
      engine.pause();
      onSyncPlayState(false);
      setExportStatus('idle');
      setExportProgress(0);
      setExportPhaseLabel('');
      setElapsedSec(0);
    }
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMsg('Visual stage canvas is unavailable.');
      return;
    }
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setErrorMsg('Video recording is not supported in this browser.');
      return;
    }
    const audioStream = engine.getMediaStream();
    if (!audioStream) {
      setErrorMsg('Audio stream could not be initialized.');
      return;
    }

    setErrorMsg(null);
    setResourceNotice(null);
    cancelledRef.current = false;
    stoppingRef.current = false;
    engine.unlock();

    try {
      setTargetSecState(targetSeconds);
      setElapsedSec(0);
      setWallElapsedSec(0);
      setShareFeedback(null);
      setExportPhaseLabel(
        fastExport
          ? `Fast exporting ${outW}×${outH} @ ${effectiveFps}fps…`
          : `Recording ${outW}×${outH} @ ${effectiveFps}fps…`
      );

      if ('fonts' in document) {
        await document.fonts.ready;
      }

      prevLoopRef.current = engine.isLooping();
      const effectiveAudioSec = calculateEffectiveAudioDuration(fx, trackMeta.duration);
      const shouldDisableLoopForFullFade =
        exportConfig.clipLength === 'full' && effectiveAudioSec >= targetSeconds - 0.25;
      engine.setLoop(!shouldDisableLoopForFullFade);
      const res = await engine.play(trimStart);
      if (!res.started) {
        setExportStatus('idle');
        setErrorMsg(
          'Audio playback could not start. Press Play once on the transport bar, then try again.'
        );
        return;
      }
      onPrepareVideoExport();
      onSyncPlayState(true);

      const videoStream = canvas.captureStream(effectiveFps);
      videoStreamRef.current = videoStream;
      const combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioStream.getAudioTracks(),
      ]);

      const mimeType = resolveMimeType(exportConfig.format);
      const requestedBps = Math.round(bitrateMbps * 1_000_000 * qualityPreset.mult);

      let recorder: MediaRecorder;
      let encoderFellBack = false;
      try {
        recorder = mimeType
          ? new MediaRecorder(combinedStream, {
              mimeType,
              videoBitsPerSecond: requestedBps,
              audioBitsPerSecond: 192_000,
            })
          : new MediaRecorder(combinedStream, {
              videoBitsPerSecond: requestedBps,
            });
      } catch {
        encoderFellBack = true;
        recorder = mimeType
          ? new MediaRecorder(combinedStream, { mimeType })
          : new MediaRecorder(combinedStream);
      }

      if (
        encoderFellBack ||
        bitrateMbps >= 20 ||
        exportConfig.resolution === '2k' ||
        exportConfig.resolution === '4k'
      ) {
        setResourceNotice(
          encoderFellBack
            ? 'Browser encoder adapted bitrate/container automatically to match device capabilities.'
            : `Targeting ${exportConfig.resolution.toUpperCase()} @ ${bitrateMbps} Mbps (${outW}×${outH}) — actual speed & peak throughput depend on device hardware and browser encoder limits.`
        );
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onerror = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stoppingRef.current = false;
        stopCapturedVideoTracks();
        engine.pause();
        onSyncPlayState(false);
        setExportStatus('idle');
        setExportProgress(0);
        setErrorMsg(
          'Video encoding exceeded device/browser encoder limits. Try 1080p or 720p at 30fps and 10 Mbps.'
        );
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stopCapturedVideoTracks();
        engine.pause();
        onSyncPlayState(false);

        if (cancelledRef.current) {
          stoppingRef.current = false;
          setExportStatus('idle');
          setExportProgress(0);
          setElapsedSec(0);
          return;
        }

        try {
          setExportStatus('encoding');
          setExportPhaseLabel('Finalizing & saving to MLC folder…');
          setExportProgress(0.95);
          // Allow any trailing microtask media chunks to settle cleanly before building final Blob
          await new Promise((resolve) => window.setTimeout(resolve, 60));

          if (chunks.length === 0) {
            throw new Error(
              'No video frames were captured. Try 720p at 30fps or switch container format.'
            );
          }

          const actualMime = recorder.mimeType || mimeType;
          const isMp4 = actualMime.toLowerCase().includes('mp4');
          const outType = isMp4 ? 'video/mp4' : 'video/webm';
          const ext = isMp4 ? 'mp4' : 'webm';
          const blob = new Blob(chunks, { type: outType });
          const outFilename = buildMlcExportFilename(ext);
          const summary = `${outW}×${outH} · ${effectiveFps}fps · ${bitrateMbps} Mbps`;

          await finalizeAndSaveExport({
            blob,
            filename: outFilename,
            mimeType: outType,
            summary,
            kind: 'video',
            detail: `${summary} · ${stage.aspectRatio}`,
          });

          setExportProgress(1);
          setElapsedSec(targetSeconds);
          setExportStatus('done');
        } catch (err) {
          setExportStatus('idle');
          setExportProgress(0);
          setElapsedSec(0);
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Video finalization failed. Try 720p at 30fps or another container format.'
          );
        } finally {
          stoppingRef.current = false;
        }
      };

      recorderRef.current = recorder;
      setExportStatus('recording');
      setExportProgress(0);
      recorder.start(fastExport ? 1000 : 250);

      const startedAt = performance.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;
        const pct = Math.min(0.9, (elapsed / targetSeconds) * 0.9);
        setWallElapsedSec(elapsed);
        setElapsedSec(Math.min(targetSeconds, elapsed));
        setExportProgress(pct);
        if (elapsed >= targetSeconds) {
          stopActiveExport(false);
        }
      }, 100);
    } catch (err) {
      stoppingRef.current = false;
      stopCapturedVideoTracks();
      engine.pause();
      onSyncPlayState(false);
      setExportStatus('idle');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Browser video recording is unavailable in this environment.'
      );
    }
  };

  const handleExportGif = async () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMsg('Visual stage canvas is unavailable.');
      return;
    }

    setErrorMsg(null);
    setResourceNotice(null);
    cancelledRef.current = false;
    engine.unlock();

    const gifW = gifSizing.width;
    const gifH = gifSizing.height;
    const durCap = gifTargetSeconds;
    const fpsCap = gifTargetFps;
    const delayCs = Math.max(2, Math.round(100 / fpsCap));

    const limitNotices: string[] = [];
    if (gifSizing.wasCapped) {
      limitNotices.push(`scaled to ${gifW}×${gifH}`);
    }
    if (effectiveFps > fpsCap) {
      limitNotices.push(`frame rate set to ${fpsCap}fps`);
    }
    if (targetSeconds > durCap) {
      limitNotices.push(`loop capped at ${durCap}s`);
    }
    if (limitNotices.length > 0) {
      setResourceNotice(
        `GIF browser optimization applied (${limitNotices.join(', ')}) for smooth local rendering.`
      );
    }

    setTargetSecState(durCap);
    setElapsedSec(0);
    setWallElapsedSec(0);
    setShareFeedback(null);
    setExportStatus('recording');
    setExportProgress(0);
    setExportPhaseLabel(
      fastExport
        ? `Fast capturing GIF (${gifW}×${gifH} @ ${fpsCap}fps)…`
        : `Capturing GIF (${gifW}×${gifH} @ ${fpsCap}fps)…`
    );

    const offscreen = document.createElement('canvas');
    offscreen.width = gifW;
    offscreen.height = gifH;
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!offCtx) {
      setExportStatus('idle');
      setErrorMsg('Could not initialize offscreen canvas for GIF export.');
      return;
    }

    let startedAudio = false;
    try {
      if ('fonts' in document) {
        await document.fonts.ready;
      }

      if (engine.getBuffer()) {
        prevLoopRef.current = engine.isLooping();
        engine.setLoop(true);
        const res = await engine.play(trimStart);
        startedAudio = res.started;
      }
      onPrepareVideoExport();
      onSyncPlayState(true);

      const frames: Uint8ClampedArray[] = [];
      const frameIntervalMs = 1000 / fpsCap;
      const startedAt = performance.now();
      let lastCaptureAt = startedAt - frameIntervalMs;

      await new Promise<void>((resolve, reject) => {
        const captureLoop = (now: number) => {
          if (cancelledRef.current) {
            reject(new Error('cancelled'));
            return;
          }
          const elapsed = (now - startedAt) / 1000;
          if (now - lastCaptureAt >= frameIntervalMs - 1) {
            lastCaptureAt = now;
            offCtx.drawImage(canvas, 0, 0, gifW, gifH);
            const imgData = offCtx.getImageData(0, 0, gifW, gifH);
            frames.push(imgData.data);
          }

          const capturePct = Math.min(1, elapsed / durCap);
          setWallElapsedSec(elapsed);
          setElapsedSec(Math.min(durCap, elapsed));
          setExportProgress(capturePct * 0.65);

          if (elapsed >= durCap || frames.length >= 250) {
            resolve();
            return;
          }
          gifRafRef.current = requestAnimationFrame(captureLoop);
        };
        gifRafRef.current = requestAnimationFrame(captureLoop);
      });

      if (startedAudio) {
        engine.pause();
      }
      if (prevLoopRef.current !== null) {
        engine.setLoop(prevLoopRef.current);
        prevLoopRef.current = null;
      }
      onSyncPlayState(false);

      if (cancelledRef.current) {
        return;
      }

      setExportStatus('encoding');
      setExportPhaseLabel(`Encoding ${frames.length} GIF frames…`);

      const gifBlob = await encodeAnimatedGifBlob({
        width: gifW,
        height: gifH,
        delayCs,
        frames,
        isCancelled: () => cancelledRef.current,
        onProgress: (pct) => {
          setExportProgress(0.65 + pct * 0.3);
        },
      });

      if (!cancelledRef.current) {
        setExportProgress(0.96);
        setExportPhaseLabel('Verifying & saving GIF to MLC folder…');
        const gifFilename = buildMlcExportFilename('gif');
        const summary = `GIF · ${gifW}×${gifH} · ${fpsCap}fps · ${durCap}s`;
        await finalizeAndSaveExport({
          blob: gifBlob,
          filename: gifFilename,
          mimeType: 'image/gif',
          summary,
          kind: 'gif',
          detail: summary,
        });
        setExportProgress(1);
        setElapsedSec(durCap);
        setExportStatus('done');
      }
    } catch (err) {
      if (startedAudio) {
        engine.pause();
      }
      if (prevLoopRef.current !== null) {
        engine.setLoop(prevLoopRef.current);
        prevLoopRef.current = null;
      }
      onSyncPlayState(false);
      if (!cancelledRef.current) {
        setExportStatus('idle');
        setExportProgress(0);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'GIF encoding failed due to browser memory limits. Try 480p or a shorter loop.'
        );
      }
    }
  };

  const exportActionsRef = useRef({
    video: handleExportVideo,
    gif: handleExportGif,
    wav: handleExportWav,
  });
  exportActionsRef.current = {
    video: handleExportVideo,
    gif: handleExportGif,
    wav: handleExportWav,
  };

  useEffect(() => {
    if (!pendingAutoExportKind) return;
    const kind = pendingAutoExportKind;
    const timer = window.setTimeout(() => {
      setPendingAutoExportKind(null);
      if (kind === 'gif') {
        void exportActionsRef.current.gif();
      } else if (kind === 'wav') {
        void exportActionsRef.current.wav();
      } else {
        void exportActionsRef.current.video();
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [pendingAutoExportKind]);

  const handlePrimaryExport = () => {
    setShowQualityDropdown(false);
    const kind: 'video' | 'gif' = mode === 'gif' ? 'gif' : 'video';
    if (accountTier !== 'premium' && activeProItems.length > 0) {
      setPendingGateKind(kind);
      setShowPremiumInfoPanel(false);
      setShowProGateModal(true);
      return;
    }
    if (kind === 'gif') {
      void handleExportGif();
    } else {
      void handleExportVideo();
    }
  };

  const handleRequestExportWav = () => {
    if (accountTier !== 'premium' && wavProItems.length > 0) {
      setPendingGateKind('wav');
      setShowPremiumInfoPanel(false);
      setShowProGateModal(true);
      return;
    }
    void handleExportWav();
  };

  const handleStripProAndExport = () => {
    const exportKind = pendingGateKind || (mode === 'gif' ? 'gif' : 'video');
    const { nextStage, nextFx, nextExportConfig } = stripProFeaturesFromStageAndConfig(
      stage,
      fx,
      exportConfig
    );
    const nextDuration = calculateEffectiveProjectDuration(
      nextStage,
      nextFx,
      trackMeta.duration
    );
    const enforcedWatermark =
      accountTier === 'premium'
        ? false
        : nextDuration > NORMAL_WATERMARK_FREE_MAX_SEC
          ? true
          : nextStage.showWatermark;

    onChangeStage({
      ...nextStage,
      showWatermark: enforcedWatermark,
    });
    if (onChangeFx) {
      onChangeFx(nextFx);
    } else {
      engine.updateFx(nextFx);
    }
    engine.updateEffectLayers(nextStage.effectLayers);
    onChangeExportConfig(nextExportConfig);
    setResProNotice(null);
    setShowProGateModal(false);
    setPendingGateKind(null);
    setResourceNotice(
      'PRO items removed for Normal export. Base edit preserved with standard watermark rules applied.'
    );
    setPendingAutoExportKind(exportKind);
  };

  const handleManualSaveDownload = async () => {
    if (!lastExportResult) return;
    setShareFeedback(null);
    if (
      lastExportResult.savedVia === 'capacitor-movies' ||
      lastExportResult.savedVia === 'capacitor-documents' ||
      lastExportResult.savedVia === 'android-bridge'
    ) {
      const saved = await saveMlcExportFile({
        blob: lastExportResult.blob,
        blobUrl: lastExportResult.url,
        filename: lastExportResult.filename,
        mimeType: lastExportResult.mimeType,
        triggerDownloadInBrowser: false,
      });
      setShareFeedback(`Saved to ${saved.folderPath}`);
    } else {
      triggerBrowserBlobDownload(lastExportResult.url, lastExportResult.filename);
      setShareFeedback('Download started');
    }
    window.setTimeout(() => setShareFeedback(null), 2600);
  };

  const handleNativeShare = async () => {
    if (!lastExportResult) return;
    setShareFeedback(null);
    const caption = `${trackMeta.name} — Edited in MLC (${lastExportResult.summary})`;
    try {
      const outcome = await shareMlcExportFile({
        blob: lastExportResult.blob,
        filename: lastExportResult.filename,
        mimeType: lastExportResult.mimeType,
        title: `${trackMeta.name} — MLC Export`,
        text: caption,
        nativeUri: lastExportResult.nativeUri,
      });
      if (outcome === 'shared') {
        setShareFeedback('Shared');
      } else if (outcome === 'copied') {
        setShareFeedback('Copied export summary');
      }
    } catch {
      // User cancelled share sheet safely
    }
  };

  const handleCopyShareCaption = async () => {
    if (!lastExportResult) return;
    const caption = `${trackMeta.name} · ${lastExportResult.summary} · Crafted in MLC Studio`;
    try {
      await navigator.clipboard?.writeText(caption);
      setShareFeedback('Caption copied');
      setTimeout(() => setShareFeedback(null), 2000);
    } catch {
      setShareFeedback('Ready to share');
    }
  };

  const etaSeconds =
    exportProgress > 0.04 && wallElapsedSec > 0.2
      ? Math.max(0, Math.round(wallElapsedSec / exportProgress - wallElapsedSec))
      : Math.max(1, Math.round(targetSecState - elapsedSec));

  const activeWatermarkLabel = !stage.showWatermark
    ? 'None'
    : WATERMARK_POSITIONS.find((p) => p.id === stage.watermarkPosition)?.label || 'Top Left';

  const resolutionNote =
    exportConfig.resolution === '4k'
      ? mode === 'gif'
        ? `GIF caps 4K stage frames cleanly to ${gifSizing.width}×${gifSizing.height} for browser memory safety.`
        : '4K (2160p) renders full ultra-HD pixel dimensions; actual export speed and frame rate depend on device GPU & browser capabilities.'
      : exportConfig.resolution === '2k'
        ? mode === 'gif'
          ? `GIF caps 2K stage frames cleanly to ${gifSizing.width}×${gifSizing.height} for browser memory safety.`
          : '2K renders high-resolution video; actual export speed depends on device GPU and browser encoder capabilities.'
        : undefined;

  const bitrateNote =
    mode === 'gif'
      ? 'Bitrate (Mbps) applies to video mode; GIF uses local 256-color LZW compression.'
      : bitrateMbps >= 20
        ? !isOnline
          ? 'Offline mode active: high bitrate (20–50 Mbps) renders locally and adapts safely to device hardware limits.'
          : '20–50 Mbps cloud-grade targets adapt automatically to browser/device encoder limits on web.'
        : undefined;

  const handleBackToProject = () => {
    if (isExportingActive) {
      stopActiveExport(true);
    }
    onClose?.();
  };

  return (
    <div className="space-y-4">
      {/* 1. Top Export Header: Back + "video" / "GIF" tabs (left) + Quality Preset Pill & "Export" button (right) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
        {/* Top-Left Back + Mode Tabs */}
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={handleBackToProject}
              aria-label="Back to project editor"
              className="flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#1B1815] px-2.5 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}

          <div
            role="tablist"
            aria-label="Export mode"
            className="inline-flex items-center rounded-lg bg-[#100E0D] p-1 border border-white/8"
          >
            {(['video', 'gif'] as ExportMode[]).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  disabled={isBusy}
                  onClick={() => {
                    setErrorMsg(null);
                    setResourceNotice(null);
                    onChangeExportConfig((prev) => ({ ...prev, mode: m }));
                  }}
                  className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                    active
                      ? 'bg-[#26221E] text-[#E59A4C] shadow-sm'
                      : 'text-[#9E958B] hover:text-[#F4EFEA]'
                  }`}
                >
                  {m === 'video' ? (
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{m === 'video' ? 'video' : 'GIF'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Top-Right Quality Preset Selector Pill + Export CTA + Close */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <button
              type="button"
              disabled={isBusy}
              aria-expanded={showQualityDropdown}
              onClick={() => setShowQualityDropdown((v) => !v)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 disabled:opacity-50 whitespace-nowrap"
            >
              <span className="text-[#9E958B] text-[11px]">Preset</span>
              <span className="font-semibold text-[#E59A4C]">{qualityPreset.label}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#9E958B]" aria-hidden="true" />
            </button>

            {showQualityDropdown && (
              <div className="absolute right-0 top-10 z-30 w-48 rounded-xl border border-white/12 bg-[#161412] p-1.5 shadow-2xl space-y-1">
                {QUALITY_PRESETS.map((preset) => {
                  const selected = exportConfig.quality === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onChangeExportConfig((prev) => ({
                          ...prev,
                          quality: preset.id,
                          bitrateMbps: preset.recommendedBitrate,
                        }));
                        setShowQualityDropdown(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-[#E59A4C]/18 text-[#F4EFEA]'
                          : 'text-[#A89F95] hover:bg-white/5 hover:text-[#F4EFEA]'
                      }`}
                    >
                      <span className="font-semibold">{preset.label}</span>
                      <span className="text-[11px] font-mono-tabular text-[#9E958B]">
                        {preset.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={handlePrimaryExport}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isExportingActive ? 'Exporting…' : 'Export'}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={handleBackToProject}
              aria-label="Close export settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#9E958B] transition-colors hover:text-[#F4EFEA]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Live Output Spec Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#100E0D] px-3 py-2 text-[11px] text-[#9E958B]">
        <span className="font-medium text-[#F4EFEA]">
          {mode === 'gif' ? 'Animated GIF Output' : 'MLC Video Export'} ·{' '}
          <span className="text-[#E59A4C]">
            {accountTier === 'premium' ? 'Premium Plan' : 'Normal Plan'}
          </span>
        </span>
        <span className="font-mono-tabular">
          {stage.aspectRatio} ·{' '}
          {mode === 'gif' ? `${gifSizing.width}×${gifSizing.height}` : `${outW}×${outH}`} ·{' '}
          {mode === 'gif' ? `${gifTargetFps}fps` : `${effectiveFps}fps · ${bitrateMbps} Mbps`} ·{' '}
          {formatTimecode(fullRenderedSeconds)}
        </span>
      </div>

      {/* Try PRO in Editor, Gate on Export Inline Notice */}
      {accountTier !== 'premium' && activeProItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E59A4C]/35 bg-[#E59A4C]/10 px-3.5 py-2.5 text-[11px] text-[#F4EFEA]">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E59A4C]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold text-[#F4EFEA]">
                {activeProItems.length} PRO {activeProItems.length === 1 ? 'item' : 'items'} active in
                preview
              </p>
              <p className="text-[#D4CBC0] leading-snug">
                Normal accounts can preview PRO tools freely. Remove PRO items or use a Premium
                account to export.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setPendingGateKind(mode === 'gif' ? 'gif' : 'video');
              setShowPremiumInfoPanel(false);
              setShowProGateModal(true);
            }}
            className="rounded-lg border border-[#E59A4C]/50 bg-[#1B1815] px-2.5 py-1 text-[11px] font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/15 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Review PRO Items
          </button>
        </div>
      )}

      {/* 2. Core Export Controls */}
      <div className="space-y-3">
        {/* Fast Export Priority Toggle (keeps selected resolution/FPS/bitrate untouched) */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E59A4C]/30 bg-[#12100E] px-3.5 py-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <Zap className="mt-0.5 h-4 w-4 text-[#E59A4C] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <span className="block text-xs font-semibold text-[#F4EFEA]">
                Fast Export (Full Quality)
              </span>
              <p className="text-[11px] text-[#9E958B] leading-snug">
                Prioritizes faster encoding throughput without lowering resolution, FPS, or bitrate.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={fastExport}
            disabled={isBusy}
            onClick={() =>
              onChangeExportConfig((prev) => ({
                ...prev,
                fastExport: !(prev.fastExport ?? true),
              }))
            }
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${
              fastExport
                ? 'border-[#E59A4C] bg-[#E59A4C]'
                : 'border-white/15 bg-[#0D0C0B]'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full transition-transform ${
                fastExport
                  ? 'translate-x-6 bg-[#110F0D]'
                  : 'translate-x-1 bg-[#9E958B]'
              }`}
            />
          </button>
        </div>

        {/* Resolution Slider: 480p, 720p, 1080p, 2k PRO, 4k PRO */}
        <SteppedStopSlider
          label="Resolution"
          activeBadge={`${RES_LABELS[exportConfig.resolution]} (${
            mode === 'gif' ? `${gifSizing.width}×${gifSizing.height}` : `${outW}×${outH}`
          })`}
          stops={EXPORT_RESOLUTION_STOPS.map((res) => ({
            value: res,
            label: isProResolution(res) ? `${RES_LABELS[res]} PRO` : RES_LABELS[res],
          }))}
          value={exportConfig.resolution}
          disabled={isBusy}
          onChange={(res) => {
            onChangeExportConfig((prev) => ({ ...prev, resolution: res }));
            if (isProResolution(res) && accountTier !== 'premium') {
              setResProNotice(
                `${res.toUpperCase()} PRO selected — available in preview; Premium required to export (up to 1080p free).`
              );
            } else {
              setResProNotice(null);
            }
          }}
          subNote={resProNotice || resolutionNote}
        />

        {/* Frame Rate Slider: 24, 25, 30, 50 */}
        <SteppedStopSlider
          label="Frame rate"
          activeBadge={
            mode === 'gif' && effectiveFps > gifTargetFps
              ? `${gifTargetFps}fps (GIF cap)`
              : `${effectiveFps} fps`
          }
          stops={EXPORT_FPS_STOPS.map((fps) => ({
            value: fps,
            label: String(fps),
          }))}
          value={effectiveFps}
          disabled={isBusy}
          onChange={(fps) => onChangeExportConfig((prev) => ({ ...prev, fps }))}
        />

        {/* Bitrate (Mbps) Slider: 5, 10, 20, 50 */}
        <SteppedStopSlider
          label="Bitrate (Mbps)"
          activeBadge={
            mode === 'gif'
              ? 'N/A (GIF)'
              : `${bitrateMbps} Mbps · ${BITRATE_DESCRIPTORS[bitrateMbps]}`
          }
          stops={EXPORT_BITRATE_STOPS.map((mbps) => ({
            value: mbps,
            label: String(mbps),
          }))}
          value={bitrateMbps}
          disabled={isBusy || mode === 'gif'}
          onChange={(mbps) => onChangeExportConfig((prev) => ({ ...prev, bitrateMbps: mbps }))}
          subNote={bitrateNote}
        />

        {/* Watermark Row ("None >" / corner toggle + Normal >60s vs Premium rule) */}
        <div className="rounded-xl border border-white/8 bg-[#12100E] overflow-hidden">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setShowWatermarkPicker((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.03] disabled:opacity-50"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Award className="h-4 w-4 shrink-0 text-[#E59A4C]" aria-hidden="true" />
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#F4EFEA]">Watermark</span>
                <p className="text-[11px] text-[#9E958B] truncate">{watermarkPolicy.reason}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-medium text-[#A89F95] whitespace-nowrap shrink-0">
              <span className={watermarkPolicy.showWatermark ? 'text-[#E59A4C]' : 'text-[#9E958B]'}>
                {watermarkPolicy.showWatermark
                  ? `MLC · ${activeWatermarkLabel}`
                  : accountTier === 'premium'
                    ? 'None · Premium'
                    : 'None'}
              </span>
              <ChevronRight
                className={`h-4 w-4 text-[#9E958B] transition-transform ${
                  showWatermarkPicker ? 'rotate-90' : ''
                }`}
                aria-hidden="true"
              />
            </div>
          </button>

          {showWatermarkPicker && (
            <div className="border-t border-white/6 bg-[#0F0D0C] p-2.5 space-y-2">
              {accountTier === 'premium' ? (
                <p className="rounded-lg border border-[#E59A4C]/30 bg-[#E59A4C]/10 px-3 py-2 text-[11px] text-[#F4EFEA]">
                  Premium account active: MLC watermark is always turned off across all durations (≤{NORMAL_WATERMARK_FREE_MAX_SEC}s and &gt;{NORMAL_WATERMARK_FREE_MAX_SEC}s).
                </p>
              ) : (
                <>
                  {exportCheckDuration > NORMAL_WATERMARK_FREE_MAX_SEC && (
                    <p className="rounded-lg border border-[#E59A4C]/30 bg-[#E59A4C]/10 px-3 py-2 text-[11px] text-[#F4EFEA]">
                      Normal plan rule: effective duration is {formatTimecode(exportCheckDuration)} (&gt;{NORMAL_WATERMARK_FREE_MAX_SEC}s), so the MLC corner watermark stays enabled. Trim to ≤{NORMAL_WATERMARK_FREE_MAX_SEC}s or use a Premium account to remove it.
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    <button
                      type="button"
                      disabled={isBusy || watermarkPolicy.locked}
                      onClick={() =>
                        onChangeStage((prev) => ({
                          ...prev,
                          showWatermark: false,
                        }))
                      }
                      className={`h-8 rounded-lg px-2 text-[11px] font-medium transition-colors disabled:opacity-40 whitespace-nowrap ${
                        !watermarkPolicy.showWatermark
                          ? 'bg-[#E59A4C] font-semibold text-[#110F0D]'
                          : 'bg-[#161412] text-[#9E958B] hover:text-[#F4EFEA]'
                      }`}
                    >
                      None
                    </button>
                    {WATERMARK_POSITIONS.map((pos) => {
                      const active = watermarkPolicy.showWatermark && stage.watermarkPosition === pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onChangeStage((prev) => ({
                              ...prev,
                              showWatermark: true,
                              watermarkPosition: pos.id,
                            }))
                          }
                          className={`h-8 rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#26221E] border border-[#E59A4C]/55 text-[#E59A4C]'
                              : 'bg-[#161412] text-[#9E958B] hover:text-[#F4EFEA]'
                          }`}
                        >
                          {pos.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Dynamic Estimated File Size Preview */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#12100E] px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#F4EFEA]">Estimated file size</p>
            <p className="text-[11px] text-[#9E958B] font-mono-tabular truncate">
              {mode === 'gif'
                ? `${gifSizing.width}×${gifSizing.height} · ${gifTargetFps}fps · ${gifTargetSeconds}s GIF`
                : `${exportConfig.resolution} · ${effectiveFps}fps · ${bitrateMbps} Mbps · ${formatTimecode(targetSeconds)}`}
            </p>
          </div>
          <span className="text-sm font-mono-tabular font-semibold text-[#E59A4C] whitespace-nowrap shrink-0">
            {estimatedFileSizeLabel}
          </span>
        </div>
      </div>

      {/* Clip Length & Advanced Container + WAV Audio */}
      <div className="space-y-2.5 rounded-xl border border-white/8 bg-[#12100E] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#9E958B]">Clip Length</span>
          {mode === 'video' && (
            <button
              type="button"
              onClick={() => setShowAdvancedOptions((v) => !v)}
              className="text-[11px] font-medium text-[#E59A4C] hover:underline whitespace-nowrap"
            >
              {showAdvancedOptions ? 'Hide container options' : 'Container / WAV options'}
            </button>
          )}
          {mode === 'gif' && (
            <button
              type="button"
              onClick={() => setShowAdvancedOptions((v) => !v)}
              className="text-[11px] font-medium text-[#E59A4C] hover:underline whitespace-nowrap"
            >
              {showAdvancedOptions ? 'Hide audio WAV' : 'WAV Audio option'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0D0C0B] p-1">
          {(['15', '30', 'full'] as VideoExportConfig['clipLength'][]).map((len) => (
            <button
              key={len}
              type="button"
              disabled={isBusy}
              onClick={() => onChangeExportConfig((prev) => ({ ...prev, clipLength: len }))}
              className={`h-8 rounded-md px-2 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap ${
                exportConfig.clipLength === len
                  ? 'bg-[#26221E] text-[#F4EFEA]'
                  : 'text-[#9E958B] hover:text-[#F4EFEA]'
              }`}
            >
              {len === 'full' ? `Full (${formatTimecode(fullRenderedSeconds)})` : `${len}s Loop`}
            </button>
          ))}
        </div>

        {showAdvancedOptions && (
          <div className="space-y-3 pt-2 border-t border-white/6">
            {mode === 'video' && (
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[#9E958B]">
                  Container / Codec
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#0D0C0B] p-1">
                  {FORMAT_OPTIONS.map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => onChangeExportConfig((prev) => ({ ...prev, format: fmt.id }))}
                      className={`h-7 rounded-md px-1.5 text-[11px] font-medium transition-colors disabled:opacity-50 whitespace-nowrap ${
                        exportConfig.format === fmt.id
                          ? 'bg-[#26221E] text-[#E59A4C]'
                          : 'text-[#9E958B] hover:text-[#F4EFEA]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Processed Audio Only (.WAV) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#0D0C0B] p-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4EFEA]">
                  <Music className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                  <span>Audio Only (.WAV)</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9E958B]">
                  Stereo offline render ({formatTimecode(fullRenderedSeconds)})
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleRequestExportWav}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/60 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
                <span>{wavProgress !== null ? 'Rendering…' : 'Download WAV'}</span>
              </button>
            </div>

            {wavProgress !== null && (
              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#E59A4C] transition-all duration-150"
                    style={{ width: `${Math.round(wavProgress * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#9E958B] font-mono-tabular">
                  Rendering WAV… {Math.round(wavProgress * 100)}%
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Export Execution, Elapsed/ETA Progress, Cancel/Back & Post-Export Sharing */}
      {isExportingActive ? (
        <div className="rounded-xl border border-[#E59A4C]/40 bg-[#12100E] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-medium text-[#F4EFEA] truncate">{exportPhaseLabel}</span>
            <span className="font-mono-tabular font-semibold text-[#E59A4C] shrink-0">
              {Math.round(exportProgress * 100)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-[#E59A4C] transition-all duration-100"
              style={{ width: `${Math.round(exportProgress * 100)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9E958B] font-mono-tabular">
            <span>
              Elapsed {formatTimecode(wallElapsedSec)} · ~{etaSeconds}s left (
              {formatTimecode(elapsedSec)}/{formatTimecode(targetSecState)})
            </span>
            <div className="flex items-center gap-1.5 font-sans">
              <button
                type="button"
                onClick={() => stopActiveExport(true)}
                className="rounded-md border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-200 transition-colors hover:bg-red-500/25 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={() => {
                    stopActiveExport(true);
                    onClose();
                  }}
                  className="rounded-md border border-white/12 bg-[#1B1815] px-2.5 py-1 text-[11px] font-medium text-[#F4EFEA] hover:border-white/25 whitespace-nowrap shrink-0"
                >
                  Back to Project
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isBusy}
          onClick={handlePrimaryExport}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#E59A4C] px-4 py-2.5 text-center text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#F4EFEA]"
        >
          {mode === 'gif' ? (
            <>
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Export GIF ({gifSizing.width}×{gifSizing.height} · {gifTargetFps}fps ·{' '}
                {estimatedFileSizeLabel})
              </span>
            </>
          ) : (
            <>
              <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {fastExport ? 'Fast Export' : 'Export'} Video ({exportConfig.resolution} ·{' '}
                {effectiveFps}fps · {bitrateMbps} Mbps)
              </span>
            </>
          )}
        </button>
      )}

      {resourceNotice && (
        <p className="flex items-start gap-2 rounded-xl border border-[#E59A4C]/30 bg-[#E59A4C]/10 px-3 py-2 text-[11px] leading-snug text-[#F4EFEA]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E59A4C]" aria-hidden="true" />
          <span>{resourceNotice}</span>
        </p>
      )}

      {exportStatus === 'done' && lastExportResult && (
        <div className="rounded-xl border border-[#E59A4C]/45 bg-[#E59A4C]/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#F4EFEA] font-semibold">
              Export saved ({lastExportResult.summary})
            </span>
            {shareFeedback && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E59A4C]">
                <Check className="h-3 w-3" aria-hidden="true" />
                <span>{shareFeedback}</span>
              </span>
            )}
          </div>

          {/* Saved Folder, Filename & Size Details */}
          <div className="rounded-lg border border-white/10 bg-[#12100E] px-3 py-2.5 space-y-1 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4EFEA] min-w-0">
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#E59A4C]" aria-hidden="true" />
                <span className="truncate">{lastExportResult.filename}</span>
              </span>
              <span className="font-mono-tabular font-semibold text-[#E59A4C] shrink-0">
                {lastExportResult.sizeLabel}
              </span>
            </div>
            <p className="text-[#B9B0A6]">
              Folder:{' '}
              <span className="font-mono-tabular font-medium text-[#F4EFEA]">
                {lastExportResult.folderPath}
              </span>
              {' · '}
              <span className="text-[#9E958B] break-all">{lastExportResult.fullDisplayPath}</span>
            </p>
            {lastExportResult.fallbackNotice && (
              <p className="text-[10px] leading-snug text-[#9E958B] pt-0.5">
                {lastExportResult.fallbackNotice}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleManualSaveDownload()}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save / Download</span>
            </button>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#E59A4C]/45 bg-[#161412] px-3 text-xs font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/12 whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShareCaption()}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#161412] px-3 text-xs font-medium text-[#F4EFEA] hover:border-[#E59A4C]/55 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
              <span>Copy Specs</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="ml-auto flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#161412] px-3 text-xs font-medium text-[#D8D0C6] hover:text-[#F4EFEA] whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Project</span>
              </button>
            )}
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {errorMsg}
        </p>
      )}

      {/* PRO Export Gate Modal (Normal Account with Active PRO Items) */}
      {showProGateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PRO features active in export"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowProGateModal(false);
              setPendingGateKind(null);
            }
          }}
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-2xl border border-[#E59A4C]/40 bg-[#151311] p-5 shadow-2xl space-y-4 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E59A4C]/15 text-[#E59A4C]">
                  <Crown className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#F4EFEA]">
                    Premium Required to Export PRO Items
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#A89F95]">
                    You can preview every PRO tool freely on the Normal plan, but exporting with
                    PRO items requires an approved Premium account.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close PRO export notice"
                onClick={() => {
                  setShowProGateModal(false);
                  setPendingGateKind(null);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1B1815] text-[#9E958B] hover:text-[#F4EFEA]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Active PRO Items List */}
            <div className="space-y-1.5 rounded-xl border border-white/8 bg-[#100E0D] p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#F4EFEA]">
                  Active PRO items ({gatedProItems.length})
                </span>
                <span className="text-[#E59A4C]">Preview Only</span>
              </div>
              <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {gatedProItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/6 bg-[#161412] px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#F4EFEA]">{item.label}</p>
                      <p className="truncate text-[10px] text-[#9E958B]">{item.detail}</p>
                    </div>
                    <span className="shrink-0 rounded bg-[#E59A4C]/18 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#E59A4C]">
                      PRO
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Expandable Premium Info / Upgrade Details */}
            {showPremiumInfoPanel && (
              <div className="space-y-2.5 rounded-xl border border-[#E59A4C]/35 bg-[#E59A4C]/10 p-3 text-[11px] text-[#F4EFEA]">
                <div className="flex items-center gap-1.5 font-semibold text-[#E59A4C]">
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>MLC Premium Account Benefits</span>
                </div>
                <ul className="space-y-1 text-[#DFD7CD] list-disc pl-4">
                  <li>Export all 640+ PRO visual, audio, and voice effects</li>
                  <li>Export PRO clip transitions (Slide, Zoom, Glitch) &amp; speed curves</li>
                  <li>Full 2K &amp; 4K ultra-HD exports with zero MLC watermark at any duration</li>
                </ul>
                <p className="text-[11px] text-[#B9B0A6]">
                  Sign in with an approved Premium Gmail on the <strong className="text-[#F4EFEA]">Me</strong> tab
                  to unlock Premium immediately—your current draft is saved automatically.
                </p>
                {onOpenUpgrade && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowProGateModal(false);
                      setPendingGateKind(null);
                      onOpenUpgrade();
                    }}
                    className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#E59A4C] px-3 text-xs font-semibold text-[#110F0D] hover:bg-[#EEAA63]"
                  >
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Go to Me Tab &amp; Sign In</span>
                  </button>
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleStripProAndExport}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Remove PRO Items &amp; Export Normal</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowPremiumInfoPanel((v) => !v)}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E59A4C]/45 bg-[#1B1815] px-3 text-xs font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/12"
                >
                  <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{showPremiumInfoPanel ? 'Hide Premium Info' : 'Premium Info / Upgrade'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowProGateModal(false);
                    setPendingGateKind(null);
                  }}
                  className="flex h-10 items-center justify-center rounded-xl border border-white/12 bg-[#1B1815] px-3 text-xs font-medium text-[#F4EFEA] hover:border-white/25"
                >
                  Back to Editor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
