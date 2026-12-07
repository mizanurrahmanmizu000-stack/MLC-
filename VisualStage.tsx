import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ImagePlus, Move } from 'lucide-react';
import { renderParametricVisualEffects } from '../engine/parametricEffects';
import {
  CAPTION_FONT_OPTIONS,
  getCanvasDimensions,
  interpolateKeyframes,
  type CanvasFitMode,
  type CaptionStylePreset,
  type ClipTransitionType,
  type ExportFps,
  type ExportResolution,
  type OverlayMaskConfig,
  type RemoveBgMode,
  type StickerLayer,
  type TextLayer,
  type VideoClip,
  type VisualColorTone,
  type VisualStageState,
  type WatermarkPosition,
} from '../types/studio';

interface VisualStageProps {
  stage: VisualStageState;
  exportResolution: ExportResolution;
  targetFps: ExportFps;
  isPlaying: boolean;
  speed: number;
  textAnimResetSeq: number;
  isExportReady?: boolean;
  effectiveWatermark?: boolean;
  getEffectiveSpeed?: () => number;
  getCurrentTime?: () => number;
  getAudioMetrics: () => { bassEnergy: number; bins: Uint8Array };
  onImageFileDrop: (file: File) => void;
  onTriggerImageUpload: () => void;
  onSelectTextLayer: (layerId: string) => void;
  onUpdateTextLayerPosition: (layerId: string, x: number, y: number) => void;
  onSelectStickerLayer?: (layerId: string) => void;
  onUpdateStickerPosition?: (layerId: string, x: number, y: number) => void;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface NormBox {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

function createGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tCtx = tile.getContext('2d');
  if (!tCtx) return null;
  tCtx.fillStyle = 'rgba(255, 240, 220, 0.055)';
  for (let i = 0; i < 180; i++) {
    tCtx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
  }
  return ctx.createPattern(tile, 'repeat');
}

function createCachedVignette(w: number, h: number, intensity: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx && intensity > 0.005) {
    const minDim = Math.min(w, h);
    const maxDim = Math.max(w, h);
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      minDim * 0.28,
      w / 2,
      h / 2,
      maxDim * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(6, 5, 5, ${Math.min(0.88, intensity * 0.85).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
  return c;
}

function applyUnsharpMask(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number): void {
  if (amount <= 0.02 || w > 1920 || h > 1920) return;
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const src = imgData.data;
    const copy = new Uint8ClampedArray(src);
    const strength = clamp(amount, 0, 1) * 0.72;
    const row = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * row + x * 4;
        for (let c = 0; c < 3; c++) {
          const i = idx + c;
          const blur =
            (copy[i - 4] + copy[i + 4] + copy[i - row] + copy[i + row]) * 0.25;
          const val = copy[i] + (copy[i] - blur) * strength;
          src[i] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore CORS-tainted canvases safely
  }
}

function prepareStageBackdrops(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  fitMode: CanvasFitMode,
  zoom: number,
  offsetX: number,
  offsetY: number,
  removeBgEnabled = false,
  removeBgMode: RemoveBgMode = 'edge-fade',
  sharpen = 0
): {
  fg: HTMLCanvasElement;
  blurBg: HTMLCanvasElement;
  retouchGlow: HTMLCanvasElement;
} {
  const fg = document.createElement('canvas');
  fg.width = targetW;
  fg.height = targetH;
  const fgCtx = fg.getContext('2d');

  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasAspect = targetW / targetH;
  const safeZoom = clamp(zoom, 1, 2.2);

  if (fgCtx) {
    let baseW = targetW;
    let baseH = targetH;

    if (fitMode === 'cover') {
      if (imgAspect > canvasAspect) {
        baseH = targetH;
        baseW = targetH * imgAspect;
      } else {
        baseW = targetW;
        baseH = targetW / imgAspect;
      }
    } else {
      if (imgAspect > canvasAspect) {
        baseW = targetW;
        baseH = targetW / imgAspect;
      } else {
        baseH = targetH;
        baseW = targetH * imgAspect;
      }
    }

    const drawW = baseW * safeZoom;
    const drawH = baseH * safeZoom;
    const shiftX = offsetX * targetW * 0.45;
    const shiftY = offsetY * targetH * 0.45;
    const drawX = (targetW - drawW) / 2 + shiftX;
    const drawY = (targetH - drawH) / 2 + shiftY;

    fgCtx.drawImage(img, drawX, drawY, drawW, drawH);

    // Optional cached sharpen pass (runs once per clip/zoom change, zero per-frame stall)
    if (sharpen > 0.02) {
      applyUnsharpMask(fgCtx, targetW, targetH, sharpen);
    }

    // Pre-bake background removal cutout when enabled (zero per-frame overhead)
    if (removeBgEnabled) {
      if (removeBgMode === 'luma-key') {
        const imgData = fgCtx.getImageData(0, 0, targetW, targetH);
        const d = imgData.data;
        const cx = targetW * 0.5;
        const cy = targetH * 0.48;
        const maxDist = Math.hypot(cx, cy);
        for (let y = 0; y < targetH; y++) {
          for (let x = 0; x < targetW; x++) {
            const idx = (y * targetW + x) * 4;
            const lum = 0.2126 * d[idx] + 0.7152 * d[idx + 1] + 0.0722 * d[idx + 2];
            const distNorm = Math.hypot(x - cx, y - cy) / maxDist;
            if (lum < 34 || distNorm > 0.72) {
              const fade = distNorm > 0.72 ? Math.max(0, 1 - (distNorm - 0.72) * 4) : 0.15;
              d[idx + 3] = Math.round(d[idx + 3] * fade);
            }
          }
        }
        fgCtx.putImageData(imgData, 0, 0);
      } else {
        fgCtx.save();
        fgCtx.globalCompositeOperation = 'destination-in';
        const rad = fgCtx.createRadialGradient(
          targetW * 0.5,
          targetH * 0.48,
          Math.min(targetW, targetH) * 0.22,
          targetW * 0.5,
          targetH * 0.5,
          Math.min(targetW, targetH) * 0.52
        );
        rad.addColorStop(0, 'rgba(255,255,255,1)');
        rad.addColorStop(0.68, 'rgba(255,255,255,0.92)');
        rad.addColorStop(1, 'rgba(255,255,255,0)');
        fgCtx.fillStyle = rad;
        fgCtx.fillRect(0, 0, targetW, targetH);
        fgCtx.restore();
      }
    }
  }

  // Pre-compute blurred backdrop once for Blur Fill / Change Background Blur
  const tinyW = 64;
  const tinyH = Math.max(36, Math.round((tinyW * targetH) / targetW));
  const tiny = document.createElement('canvas');
  tiny.width = tinyW;
  tiny.height = tinyH;
  const tinyCtx = tiny.getContext('2d');
  if (tinyCtx) {
    let cW = tinyW;
    let cH = tinyH;
    if (imgAspect > canvasAspect) {
      cH = tinyH;
      cW = tinyH * imgAspect;
    } else {
      cW = tinyW;
      cH = tinyW / imgAspect;
    }
    tinyCtx.drawImage(img, (tinyW - cW) / 2, (tinyH - cH) / 2, cW, cH);
  }

  const blurBg = document.createElement('canvas');
  blurBg.width = targetW;
  blurBg.height = targetH;
  const bCtx = blurBg.getContext('2d');
  if (bCtx) {
    bCtx.imageSmoothingEnabled = true;
    bCtx.imageSmoothingQuality = 'high';
    bCtx.drawImage(tiny, -16, -16, targetW + 32, targetH + 32);
    bCtx.fillStyle = 'rgba(10, 9, 8, 0.42)';
    bCtx.fillRect(0, 0, targetW, targetH);
  }

  // Pre-compute soft retouch glow layer (for dreamy skin/highlight bloom)
  const retouchTiny = document.createElement('canvas');
  retouchTiny.width = 96;
  retouchTiny.height = Math.max(54, Math.round((96 * targetH) / targetW));
  const rTinyCtx = retouchTiny.getContext('2d');
  if (rTinyCtx) {
    rTinyCtx.drawImage(fg, 0, 0, retouchTiny.width, retouchTiny.height);
  }
  const retouchGlow = document.createElement('canvas');
  retouchGlow.width = targetW;
  retouchGlow.height = targetH;
  const rgCtx = retouchGlow.getContext('2d');
  if (rgCtx) {
    rgCtx.imageSmoothingEnabled = true;
    rgCtx.imageSmoothingQuality = 'high';
    rgCtx.drawImage(retouchTiny, 0, 0, targetW, targetH);
  }

  return { fg, blurBg, retouchGlow };
}

function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  sticker: StickerLayer,
  w: number,
  h: number,
  scaleUnit: number
): NormBox {
  const px = sticker.x * w;
  const py = sticker.y * h;
  const sizePx = Math.max(24, sticker.size * scaleUnit);
  const rad = (sticker.rotationDeg * Math.PI) / 180;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rad);
  ctx.globalAlpha = clamp(sticker.opacity, 0.1, 1);
  ctx.strokeStyle = sticker.color || '#E59A4C';
  ctx.fillStyle = sticker.color || '#E59A4C';
  ctx.lineWidth = Math.max(2, sizePx * 0.065);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const r = sizePx * 0.44;
  switch (sticker.glyph) {
    case 'cassette': {
      const bw = sizePx * 0.96;
      const bh = sizePx * 0.62;
      drawRoundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, sizePx * 0.1);
      ctx.fillStyle = 'rgba(13, 12, 11, 0.72)';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-bw * 0.22, -bh * 0.04, bw * 0.11, 0, Math.PI * 2);
      ctx.arc(bw * 0.22, -bh * 0.04, bw * 0.11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-bw * 0.26, bh * 0.28);
      ctx.lineTo(bw * 0.26, bh * 0.28);
      ctx.stroke();
      break;
    }
    case 'vinyl': {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 14, 13, 0.82)';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.64, 0.2, Math.PI * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = sticker.color || '#E59A4C';
      ctx.fill();
      break;
    }
    case 'headphones': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      drawRoundedRectPath(ctx, -r * 0.92, -r * 0.05, r * 0.34, r * 0.66, r * 0.14);
      ctx.fill();
      drawRoundedRectPath(ctx, r * 0.58, -r * 0.05, r * 0.34, r * 0.66, r * 0.14);
      ctx.fill();
      break;
    }
    case 'moon': {
      ctx.beginPath();
      ctx.arc(-r * 0.08, 0, r * 0.72, Math.PI * 0.32, Math.PI * 1.68);
      ctx.arc(r * 0.26, -r * 0.1, r * 0.56, Math.PI * 1.55, Math.PI * 0.45, true);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'coffee': {
      drawRoundedRectPath(ctx, -r * 0.6, -r * 0.25, r * 1.08, r * 0.9, r * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.55, r * 0.14, r * 0.24, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.46);
      ctx.lineTo(-r * 0.24, -r * 0.75);
      ctx.moveTo(r * 0.12, -r * 0.46);
      ctx.lineTo(r * 0.12, -r * 0.8);
      ctx.stroke();
      break;
    }
    case 'rain': {
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.08, r * 0.34, Math.PI * 0.85, Math.PI * 1.95);
      ctx.arc(r * 0.18, -r * 0.18, r * 0.4, Math.PI * 1.1, Math.PI * 0.15);
      ctx.lineTo(-r * 0.5, r * 0.22);
      ctx.closePath();
      ctx.stroke();
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(k * r * 0.34, r * 0.4);
        ctx.lineTo(k * r * 0.34 - r * 0.1, r * 0.74);
        ctx.stroke();
      }
      break;
    }
    case 'sparkle': {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        const b = a + Math.PI / 4;
        ctx.lineTo(Math.cos(b) * r * 0.28, Math.sin(b) * r * 0.28);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.74);
      ctx.bezierCurveTo(-r * 1.15, r * 0.08, -r * 0.85, -r * 0.9, 0, -r * 0.32);
      ctx.bezierCurveTo(r * 0.85, -r * 0.9, r * 1.15, r * 0.08, 0, r * 0.74);
      ctx.fill();
      break;
    }
    case 'music': {
      ctx.beginPath();
      ctx.arc(-r * 0.36, r * 0.44, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.34, r * 0.3, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.42);
      ctx.lineTo(-r * 0.16, -r * 0.56);
      ctx.lineTo(r * 0.54, -r * 0.7);
      ctx.lineTo(r * 0.54, r * 0.28);
      ctx.stroke();
      break;
    }
    case 'lofi-badge':
    default: {
      const bw = sizePx * 1.32;
      const bh = sizePx * 0.56;
      drawRoundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, bh * 0.45);
      ctx.fillStyle = 'rgba(13, 12, 11, 0.82)';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sticker.color || '#E59A4C';
      ctx.font = `700 ${Math.round(sizePx * 0.27)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LO-FI', 0, 1);
      break;
    }
  }
  ctx.restore();

  const boxW = sizePx * 1.25;
  const boxH = sizePx * 1.1;
  return {
    leftPct: clamp(((px - boxW / 2) / w) * 100, 0, 94),
    topPct: clamp(((py - boxH / 2) / h) * 100, 0, 94),
    widthPct: clamp((boxW / w) * 100, 6, 40),
    heightPct: clamp((boxH / h) * 100, 6, 40),
  };
}

function drawSubtitleCueOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: CaptionStylePreset,
  w: number,
  h: number,
  scaleUnit: number
): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  const fontPx = Math.max(13, Math.round(20 * scaleUnit));
  ctx.save();
  ctx.font = `600 ${fontPx}px "Plus Jakarta Sans", "Hind Siliguri", sans-serif`;
  const fitted = fitTextWithEllipsis(ctx, trimmed, w - 72 * scaleUnit);
  const textW = ctx.measureText(fitted).width;
  const padX = 18 * scaleUnit;
  const boxH = fontPx * 1.72;
  const boxW = textW + padX * 2;
  const cx = w / 2;
  const cy = h * 0.78;

  if (style === 'amber-pill') {
    drawRoundedRectPath(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, boxH / 2);
    ctx.fillStyle = 'rgba(229, 154, 76, 0.92)';
    ctx.fill();
    ctx.fillStyle = '#110F0D';
  } else if (style === 'lofi-bar') {
    drawRoundedRectPath(
      ctx,
      cx - boxW / 2,
      cy - boxH / 2,
      boxW,
      boxH,
      Math.round(8 * scaleUnit)
    );
    ctx.fillStyle = 'rgba(13, 12, 11, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = Math.max(1, scaleUnit);
    ctx.stroke();
    ctx.fillStyle = '#F4EFEA';
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = Math.round(10 * scaleUnit);
    ctx.shadowOffsetY = Math.round(2 * scaleUnit);
    ctx.fillStyle = '#FFFFFF';
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitted, cx, cy + 0.5 * scaleUnit);
  ctx.restore();
}

function applyToneOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tone: VisualColorTone,
  strength: number,
  bassEnergy: number
): void {
  if (strength <= 0.01 || tone === 'neutral') return;
  const alpha = Math.min(0.42, strength * 0.22 + bassEnergy * 0.035);
  if (tone === 'amber') {
    ctx.fillStyle = `rgba(235, 162, 82, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  } else if (tone === 'indigo') {
    ctx.fillStyle = `rgba(74, 106, 178, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  } else if (tone === 'sepia') {
    ctx.fillStyle = `rgba(176, 126, 78, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  } else if (tone === 'faded') {
    // Matte film black-lift + warm highlight veil
    ctx.fillStyle = `rgba(218, 210, 198, ${(alpha * 0.42).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(38, 34, 42, ${(alpha * 0.32).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(244, 239, 234, ${alpha.toFixed(3)})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function splitGraphemes(text: string): string[] {
  const SegmenterCtor = (
    Intl as unknown as {
      Segmenter?: new (
        locales?: string | string[],
        options?: { granularity: 'grapheme' }
      ) => { segment: (input: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;
  if (SegmenterCtor) {
    const seg = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function fitTextWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text || ctx.measureText(text).width <= maxWidth) return text;
  const units = splitGraphemes(text);
  while (units.length > 1 && ctx.measureText(`${units.join('')}…`).width > maxWidth) {
    units.pop();
  }
  return `${units.join('')}…`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(x: number): number {
  const t = clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function drawWatermarkStamp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scaleUnit: number,
  position: WatermarkPosition
): void {
  const padScreen = Math.round(20 * scaleUnit);
  const fontPx = Math.max(10, Math.round(11.5 * scaleUnit));
  const boxH = Math.round(26 * scaleUnit);
  const dotR = Math.max(2, Math.round(3 * scaleUnit));
  const padX = Math.round(11 * scaleUnit);

  ctx.save();
  ctx.font = `600 ${fontPx}px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
  const textLabel = 'MLC';
  const textW = ctx.measureText(textLabel).width;
  const boxW = Math.round(padX * 2 + dotR * 2 + 7 * scaleUnit + textW);

  let bx = padScreen;
  let by = padScreen;
  if (position === 'top-right') {
    bx = w - padScreen - boxW;
    by = padScreen;
  } else if (position === 'bottom-left') {
    bx = padScreen;
    by = h - padScreen - boxH;
  } else if (position === 'bottom-right') {
    bx = w - padScreen - boxW;
    by = h - padScreen - boxH;
  }

  drawRoundedRectPath(ctx, bx, by, boxW, boxH, Math.round(7 * scaleUnit));
  ctx.fillStyle = 'rgba(13, 12, 11, 0.62)';
  ctx.fill();
  ctx.lineWidth = Math.max(1, scaleUnit);
  ctx.strokeStyle = 'rgba(229, 154, 76, 0.45)';
  ctx.stroke();

  // Amber dot
  ctx.fillStyle = '#E59A4C';
  ctx.beginPath();
  ctx.arc(bx + padX + dotR, by + boxH / 2, dotR, 0, Math.PI * 2);
  ctx.fill();

  // Text
  ctx.fillStyle = 'rgba(244, 239, 234, 0.92)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    textLabel,
    bx + padX + dotR * 2 + 7 * scaleUnit,
    by + boxH / 2 + 0.5 * scaleUnit
  );
  ctx.restore();
}

export const VisualStage = React.memo(
  React.forwardRef<HTMLCanvasElement, VisualStageProps>(function VisualStage(
    {
      stage,
      exportResolution,
      targetFps,
      isPlaying,
      speed,
      textAnimResetSeq,
      isExportReady = false,
      effectiveWatermark,
      getEffectiveSpeed,
      getCurrentTime,
      getAudioMetrics,
      onImageFileDrop,
      onTriggerImageUpload,
      onSelectTextLayer,
      onUpdateTextLayerPosition,
      onSelectStickerLayer,
      onUpdateStickerPosition,
    },
    forwardedRef
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const stageFrameRef = useRef<HTMLDivElement | null>(null);
    const loadedImgRef = useRef<HTMLImageElement | null>(null);
    const preparedFgRef = useRef<HTMLCanvasElement | null>(null);
    const preparedBlurRef = useRef<HTMLCanvasElement | null>(null);
    const preparedRetouchRef = useRef<HTMLCanvasElement | null>(null);
    const clipImgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const clipBackdropCacheRef = useRef<
      Map<
        string,
        {
          fg: HTMLCanvasElement;
          blurBg: HTMLCanvasElement;
          retouchGlow: HTMLCanvasElement;
        }
      >
    >(new Map());
    const overlayImgRef = useRef<HTMLImageElement | null>(null);
    const overlayMaskCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
    const grainPatternRef = useRef<CanvasPattern | null>(null);
    const vignetteRef = useRef<HTMLCanvasElement | null>(null);
    const vignetteKeyRef = useRef<string>('');

    const [imgError, setImgError] = useState(false);
    const [imgReady, setImgReady] = useState(false);
    const [overlayReady, setOverlayReady] = useState(false);
    const [isFileDragging, setIsFileDragging] = useState(false);
    const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
    const [hoveredLayerId, setHoveredLayerId] = useState<string | null>(null);
    const [layerBoxes, setLayerBoxes] = useState<Record<string, NormBox>>({});
    const [stickerBoxes, setStickerBoxes] = useState<Record<string, NormBox>>({});

    const dragOffsetRef = useRef<{
      kind: 'text' | 'sticker';
      layerId: string;
      dx: number;
      dy: number;
    } | null>(null);
    const layerBoxesRef = useRef<Record<string, NormBox>>({});
    const stickerBoxesRef = useRef<Record<string, NormBox>>({});

    const visualTimeRef = useRef(0);
    const captionAnimTimeRef = useRef(0);
    const previewAnimActiveRef = useRef(false);
    const fxPreviewActiveRef = useRef(false);
    const lastFrameRef = useRef<number | null>(null);
    const smoothBassRef = useRef(0);

    const resolveClipTransitionState = useCallback(
      (
        curStage: VisualStageState,
        playingNow: boolean,
        sec: number
      ): {
        clipA: VideoClip | null;
        clipB: VideoClip | null;
        srcA: string;
        srcB: string | null;
        transitionOut: ClipTransitionType;
        transitionProgress: number;
        clipLocalSec: number;
      } => {
        const clips = curStage.videoClips || [];
        if (clips.length === 0) {
          return {
            clipA: null,
            clipB: null,
            srcA: curStage.imageSrc,
            srcB: null,
            transitionOut: 'none',
            transitionProgress: 0,
            clipLocalSec: Math.max(0, sec),
          };
        }

        const total = clips.reduce(
          (acc, c) => acc + Math.max(0.5, c.durationSec) / Math.max(0.25, c.speed ?? 1),
          0
        );
        const normSec = total > 0 ? ((sec % total) + total) % total : 0;

        let chosenIdx = -1;
        let cumStart = 0;

        if (!playingNow && curStage.activeVideoClipId) {
          let cursor = 0;
          for (let i = 0; i < clips.length; i++) {
            const d = Math.max(0.5, clips[i].durationSec) / Math.max(0.25, clips[i].speed ?? 1);
            if (clips[i].id === curStage.activeVideoClipId) {
              chosenIdx = i;
              cumStart = cursor;
              break;
            }
            cursor += d;
          }
        }

        if (chosenIdx === -1) {
          let cursor = 0;
          chosenIdx = 0;
          for (let i = 0; i < clips.length; i++) {
            const d = Math.max(0.5, clips[i].durationSec) / Math.max(0.25, clips[i].speed ?? 1);
            if (normSec <= cursor + d || i === clips.length - 1) {
              chosenIdx = i;
              cumStart = cursor;
              break;
            }
            cursor += d;
          }
        }

        const clipA = clips[chosenIdx];
        const clipADur = Math.max(0.5, clipA.durationSec);
        const clipASpeed = Math.max(0.25, clipA.speed ?? 1);
        const clipAEffectiveDur = clipADur / clipASpeed;
        const clipLocalEffectiveSec = clamp(normSec - cumStart, 0, clipAEffectiveDur);
        const clipLocalSec = clamp(clipLocalEffectiveSec * clipASpeed, 0, clipADur);

        const transType: ClipTransitionType = clipA.transitionOut ?? 'none';
        const transDur = clamp(
          clipA.transitionDurationSec ?? 0.45,
          0.15,
          clipAEffectiveDur * 0.48
        );
        const nextIdx = (chosenIdx + 1) % clips.length;
        const clipB = clips.length > 1 ? clips[nextIdx] : null;
        const remToEnd = clipAEffectiveDur - clipLocalEffectiveSec;

        if (
          transType !== 'none' &&
          clipB &&
          remToEnd >= 0 &&
          remToEnd < transDur &&
          (playingNow || (normSec >= cumStart && normSec <= cumStart + clipAEffectiveDur))
        ) {
          return {
            clipA,
            clipB,
            srcA: clipA.imageSrc,
            srcB: clipB.imageSrc,
            transitionOut: transType,
            transitionProgress: clamp(1 - remToEnd / transDur, 0, 1),
            clipLocalSec,
          };
        }

        return {
          clipA,
          clipB: null,
          srcA: clipA.imageSrc,
          srcB: null,
          transitionOut: 'none',
          transitionProgress: 0,
          clipLocalSec,
        };
      },
      []
    );

    const currentPlayheadTime = getCurrentTime ? getCurrentTime() : 0;
    const activeClipImageSrc = useMemo(
      () => resolveClipTransitionState(stage, isPlaying, currentPlayheadTime).srcA,
      [stage, isPlaying, currentPlayheadTime, resolveClipTransitionState]
    );

    // Cap live preview canvas to 1080p during interactive editing so mobile GPUs sustain 60fps;
    // when export modal is active (isExportReady), allocate full native resolution (including 2k/4k).
    const previewResolution: ExportResolution =
      !isExportReady && (exportResolution === '2k' || exportResolution === '4k')
        ? '1080p'
        : exportResolution;

    const { width: canvasW, height: canvasH } = useMemo(
      () => getCanvasDimensions(stage.aspectRatio, previewResolution),
      [stage.aspectRatio, previewResolution]
    );

    const stateRef = useRef({
      stage,
      isPlaying,
      speed,
      effectiveWatermark,
      imgReady,
      imgError,
      overlayReady,
      getCurrentTime,
      getEffectiveSpeed,
      getAudioMetrics,
    });
    stateRef.current = {
      stage,
      isPlaying,
      speed,
      effectiveWatermark,
      imgReady,
      imgError,
      overlayReady,
      getCurrentTime,
      getEffectiveSpeed,
      getAudioMetrics,
    };

    const motesRef = useRef<DustMote[]>(
      Array.from({ length: 36 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.9 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.014,
        vy: -0.006 - Math.random() * 0.014,
        alpha: 0.16 + Math.random() * 0.4,
      }))
    );

    const rainRef = useRef<RainDrop[]>(
      Array.from({ length: 120 }, () => ({
        x: Math.random(),
        y: Math.random(),
        len: 14 + Math.random() * 28,
        speed: 0.7 + Math.random() * 0.75,
        alpha: 0.12 + Math.random() * 0.24,
      }))
    );

    useImperativeHandle(forwardedRef, () => canvasRef.current as HTMLCanvasElement, []);

    const drawStageFrame = useCallback((dt: number, forceFinalTextState = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const {
        stage: curStage,
        isPlaying: playing,
        speed: curSpeed,
        effectiveWatermark: curEffectiveWatermark,
        imgReady: ready,
        imgError: error,
        overlayReady: ovReady,
        getCurrentTime: readCurTime,
        getEffectiveSpeed: readEffectiveSpeed,
        getAudioMetrics: readMetrics,
      } = stateRef.current;

      const w = canvas.width;
      const h = canvas.height;
      const scaleUnit = Math.min(w, h) / 720;

      if (!grainPatternRef.current) {
        grainPatternRef.current = createGrainPattern(ctx);
      }

      // Aggregate stacked Visual FX layers cleanly
      let layerDustStrength = 0;
      let layerDustFlicker = 0.5;
      let layerRainStrength = 0;
      let layerRainSpeed = 1;
      let layerVignetteAdd = 0;
      let layerVhsIntensity = 0;
      let layerVhsSpeed = 1;
      let layerRetroStrength = 0;
      let layerRetroWarmth = 0.55;

      for (const layer of curStage.effectLayers) {
        if (!layer.enabled || layer.category !== 'visual') continue;
        if (layer.kind === 'vis-dust') {
          layerDustStrength = Math.min(1, layerDustStrength + layer.intensity);
          layerDustFlicker = Math.max(layerDustFlicker, 0.3 + layer.param2 * 0.9);
        } else if (layer.kind === 'vis-rain') {
          layerRainStrength = Math.min(1, layerRainStrength + layer.intensity);
          layerRainSpeed = Math.max(layerRainSpeed, 0.45 + layer.param2 * 1.45);
        } else if (layer.kind === 'vis-vignette') {
          layerVignetteAdd = Math.min(0.95, layerVignetteAdd + layer.intensity * 0.78);
        } else if (layer.kind === 'vis-vhs') {
          layerVhsIntensity = Math.min(1, layerVhsIntensity + layer.intensity);
          layerVhsSpeed = Math.max(layerVhsSpeed, 0.4 + layer.param2 * 1.7);
        } else if (layer.kind === 'vis-retro') {
          layerRetroStrength = Math.min(1, layerRetroStrength + layer.intensity);
          layerRetroWarmth = Math.max(layerRetroWarmth, layer.param2);
        }
      }

      const effectiveVignette = Math.min(1, curStage.vignetteIntensity + layerVignetteAdd);
      const vigKey = `${w}x${h}x${effectiveVignette.toFixed(2)}`;
      if (vignetteKeyRef.current !== vigKey || !vignetteRef.current) {
        vignetteRef.current = createCachedVignette(w, h, effectiveVignette);
        vignetteKeyRef.current = vigKey;
      }

      const { bassEnergy, bins } = readMetrics();
      smoothBassRef.current += (bassEnergy - smoothBassRef.current) * 0.16;

      const curSec = readCurTime ? readCurTime() : 0;
      const clipState = resolveClipTransitionState(curStage, playing, curSec);
      const isFrozenClip = Boolean(clipState.clipA?.isFreezeFrame);
      const isReversedClip = Boolean(clipState.clipA?.reversed);
      const activeClipSpeed = clipState.clipA?.speed ?? 1;
      const liveSpeed = readEffectiveSpeed ? readEffectiveSpeed() : curSpeed;

      if ((playing && !isFrozenClip) || fxPreviewActiveRef.current) {
        const effectiveMotionRate =
          Math.max(0.25, liveSpeed * activeClipSpeed) * Math.max(0.2, curStage.motionSpeed);
        visualTimeRef.current += dt * effectiveMotionRate;
      }

      if (playing || previewAnimActiveRef.current) {
        captionAnimTimeRef.current += dt;
      }

      const rawT = visualTimeRef.current;
      const t = isFrozenClip ? 0 : isReversedClip ? -rawT : rawT;
      const intensity = curStage.motionIntensity;
      const curSharpen = clamp(curStage.sharpen ?? 0, 0, 1);

      const getCachedBackdrops = (clipSrc: string) => {
        const key = `${clipSrc}|${w}x${h}|${curStage.canvasFit}|${curStage.canvasZoom.toFixed(2)}|${curStage.canvasOffsetX.toFixed(2)}|${curStage.canvasOffsetY.toFixed(2)}|${curStage.removeBgEnabled ? curStage.removeBgMode : 'off'}|sh${curSharpen.toFixed(2)}`;
        let bd = clipBackdropCacheRef.current.get(key);
        if (!bd) {
          const cachedImg = clipImgCacheRef.current.get(clipSrc);
          if (cachedImg) {
            bd = prepareStageBackdrops(
              cachedImg,
              w,
              h,
              curStage.canvasFit,
              curStage.canvasZoom,
              curStage.canvasOffsetX,
              curStage.canvasOffsetY,
              curStage.removeBgEnabled,
              curStage.removeBgMode,
              curSharpen
            );
            if (clipBackdropCacheRef.current.size >= 14) {
              const firstKey = clipBackdropCacheRef.current.keys().next().value;
              if (typeof firstKey === 'string') {
                clipBackdropCacheRef.current.delete(firstKey);
              }
            }
            clipBackdropCacheRef.current.set(key, bd);
          }
        }
        return bd;
      };

      const activeBackdrops = getCachedBackdrops(clipState.srcA);
      const incomingBackdrops =
        clipState.srcB && clipState.transitionOut !== 'none'
          ? getCachedBackdrops(clipState.srcB)
          : undefined;

      const drawFg = activeBackdrops?.fg || preparedFgRef.current;
      const drawBlur = activeBackdrops?.blurBg || preparedBlurRef.current;
      const drawRetouch = activeBackdrops?.retouchGlow || preparedRetouchRef.current;

      // Studio backdrop fill (Change Background)
      if (curStage.bgFillType === 'custom-color') {
        ctx.fillStyle = curStage.bgFillColor || '#151210';
        ctx.fillRect(0, 0, w, h);
      } else if (curStage.bgFillType === 'amber-glow') {
        const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
        bgGrad.addColorStop(0, '#362314');
        bgGrad.addColorStop(1, '#0B0A09');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (curStage.bgFillType === 'blur-scene' && drawBlur) {
        ctx.drawImage(drawBlur, 0, 0, w, h);
      } else {
        ctx.fillStyle = '#0E0C0A';
        ctx.fillRect(0, 0, w, h);
      }

      let scale = curStage.motionMode === 'static' || isFrozenClip ? 1.0 : 1.02;
      let panX = 0;
      let panY = 0;

      if (!isFrozenClip) {
        if (curStage.motionMode === 'drift') {
          scale = 1.07 + 0.045 * intensity * (0.5 + 0.5 * Math.sin(t * 0.22));
          panX = Math.sin(t * 0.15) * (w * 0.024 * intensity);
          panY = Math.cos(t * 0.12) * (h * 0.018 * intensity);
        } else if (curStage.motionMode === 'zoom') {
          scale = 1.03 + 0.095 * intensity * (0.5 - 0.5 * Math.cos(t * 0.18));
          panY = Math.sin(t * 0.09) * (h * 0.01 * intensity);
        } else if (curStage.motionMode === 'pulse') {
          const bassLift = smoothBassRef.current * 0.05 * intensity;
          scale = 1.04 + 0.022 * Math.sin(t * 0.32) + bassLift;
          panX = Math.sin(t * 0.1) * (w * 0.012 * intensity);
        }
      }

      // Clip keyframe transform evaluated at clipLocalSec (reversed clips evaluate time backwards)
      const clipDurForKf = Math.max(0.5, clipState.clipA?.durationSec ?? 8);
      const effectiveClipKfSec = isFrozenClip
        ? 0
        : isReversedClip
          ? Math.max(0, clipDurForKf - clipState.clipLocalSec)
          : clipState.clipLocalSec;
      const clipKf = interpolateKeyframes(
        clipState.clipA?.keyframes,
        effectiveClipKfSec,
        { x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1 }
      );
      const kfOffsetX = (clipKf.x - 0.5) * w * 0.65;
      const kfOffsetY = (clipKf.y - 0.5) * h * 0.65;
      const kfRotRad = (clipKf.rotation * Math.PI) / 180;
      const combinedScale = scale * clamp(clipKf.scale, 0.35, 2.2);

      const exposureMult = Math.pow(2, clamp(curStage.exposure ?? 0, -1, 1) * 0.72);
      const effectiveBrightness = curStage.brightness * exposureMult;
      const highResSharpenContrast = w > 1920 && curSharpen > 0.02 ? 1 + curSharpen * 0.14 : 1;
      const effectiveContrast = curStage.contrast * highResSharpenContrast;

      const effectiveHueDeg = Math.round(clamp(curStage.hueDeg ?? 0, -180, 180));
      const hasToneFilter =
        Math.abs(effectiveBrightness - 1) > 0.01 ||
        Math.abs(effectiveContrast - 1) > 0.01 ||
        Math.abs(curStage.saturation - 1) > 0.01 ||
        Math.abs(effectiveHueDeg) >= 1;
      const filterString = hasToneFilter
        ? `brightness(${effectiveBrightness.toFixed(2)}) contrast(${effectiveContrast.toFixed(2)}) saturate(${curStage.saturation.toFixed(2)})${Math.abs(effectiveHueDeg) >= 1 ? ` hue-rotate(${effectiveHueDeg}deg)` : ''}`
        : 'none';

      if (drawFg && (ready || Boolean(activeBackdrops)) && !error) {
        ctx.save();
        if (hasToneFilter && 'filter' in ctx) {
          ctx.filter = filterString;
        }
        if (
          drawBlur &&
          curStage.canvasFit === 'contain-blur' &&
          !curStage.removeBgEnabled
        ) {
          ctx.drawImage(drawBlur, 0, 0, w, h);
        }

        const tp = clipState.transitionProgress;
        const tType = clipState.transitionOut;

        const drawClipBackdrop = (
          fgCanvas: HTMLCanvasElement,
          retouchCanvas: HTMLCanvasElement | null | undefined,
          extraDx: number,
          extraDy: number,
          extraScale: number,
          extraRotRad: number,
          extraAlpha: number
        ) => {
          ctx.save();
          ctx.globalAlpha = clamp(extraAlpha, 0, 1);
          ctx.translate(w / 2 + panX + kfOffsetX + extraDx, h / 2 + panY + kfOffsetY + extraDy);
          if (Math.abs(kfRotRad + extraRotRad) > 0.0005) {
            ctx.rotate(kfRotRad + extraRotRad);
          }
          ctx.scale(combinedScale * extraScale, combinedScale * extraScale);
          ctx.drawImage(fgCanvas, -w / 2, -h / 2, w, h);
          if (curStage.retouchIntensity > 0.02 && retouchCanvas) {
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = clamp(curStage.retouchIntensity * 0.38 * extraAlpha, 0, 0.45);
            ctx.drawImage(retouchCanvas, -w / 2, -h / 2, w, h);
          }
          ctx.restore();
        };

        if (tType === 'none' || !incomingBackdrops || tp <= 0.001) {
          drawClipBackdrop(drawFg, drawRetouch, 0, 0, 1, 0, clipKf.opacity);
        } else if (tType === 'fade') {
          // Smooth dip-through-black fade between clips
          if (tp < 0.5) {
            const outAlpha = (1 - tp * 2) * clipKf.opacity;
            drawClipBackdrop(drawFg, drawRetouch, 0, 0, 1, 0, outAlpha);
          } else {
            const inAlpha = (tp - 0.5) * 2;
            drawClipBackdrop(incomingBackdrops.fg, incomingBackdrops.retouchGlow, 0, 0, 1, 0, inAlpha);
          }
        } else if (tType === 'dissolve') {
          drawClipBackdrop(drawFg, drawRetouch, 0, 0, 1, 0, (1 - tp) * clipKf.opacity);
          drawClipBackdrop(incomingBackdrops.fg, incomingBackdrops.retouchGlow, 0, 0, 1, 0, tp);
        } else if (tType === 'slide') {
          const eased = easeOutCubic(tp);
          drawClipBackdrop(drawFg, drawRetouch, -eased * w, 0, 1, 0, clipKf.opacity);
          drawClipBackdrop(incomingBackdrops.fg, incomingBackdrops.retouchGlow, (1 - eased) * w, 0, 1, 0, 1);
        } else if (tType === 'zoom') {
          const eased = easeOutCubic(tp);
          drawClipBackdrop(drawFg, drawRetouch, 0, 0, 1 + eased * 0.35, 0, (1 - eased) * clipKf.opacity);
          drawClipBackdrop(incomingBackdrops.fg, incomingBackdrops.retouchGlow, 0, 0, 0.84 + eased * 0.16, 0, eased);
        } else if (tType === 'glitch') {
          const jitter = Math.sin(tp * Math.PI * 14) * (18 * scaleUnit) * (1 - Math.abs(tp - 0.5));
          const mixIn = tp > 0.45 ? (tp - 0.45) / 0.55 : 0;
          drawClipBackdrop(drawFg, drawRetouch, jitter, 0, 1 + tp * 0.04, 0, (1 - mixIn) * clipKf.opacity);
          drawClipBackdrop(incomingBackdrops.fg, incomingBackdrops.retouchGlow, -jitter, 0, 1, 0, mixIn);
          if (tp > 0.15 && tp < 0.85) {
            ctx.fillStyle = `rgba(110, 225, 255, ${(0.18 * (1 - Math.abs(tp - 0.5) * 2)).toFixed(3)})`;
            ctx.fillRect(jitter * 2, h * 0.36, w, 16 * scaleUnit);
          }
        }

        ctx.restore();
      }

      // Color Temperature adjustment pass (cool < 0 < warm)
      const tempVal = clamp(curStage.temperature ?? 0, -1, 1);
      if (Math.abs(tempVal) > 0.02) {
        ctx.save();
        if (tempVal > 0) {
          ctx.globalCompositeOperation = 'soft-light';
          ctx.fillStyle = `rgba(255, 166, 74, ${(tempVal * 0.34).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.globalCompositeOperation = 'soft-light';
          ctx.fillStyle = `rgba(88, 168, 255, ${(Math.abs(tempVal) * 0.32).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }

      // Picture-in-Picture / Texture Overlay layer (with Keyframes, Rotation, Blend Modes & Masking)
      if (curStage.overlay.enabled && overlayImgRef.current && ovReady) {
        const ovImg = overlayImgRef.current;
        const ovKf = interpolateKeyframes(curStage.overlay.keyframes, curSec, {
          x: curStage.overlay.x,
          y: curStage.overlay.y,
          scale: curStage.overlay.scale,
          rotation: curStage.overlay.rotationDeg ?? 0,
          opacity: curStage.overlay.opacity,
        });
        const ovAspect = ovImg.naturalWidth / Math.max(1, ovImg.naturalHeight);
        const ovW = Math.min(w, h) * clamp(ovKf.scale, 0.15, 1.35);
        const ovH = ovW / Math.max(0.25, ovAspect);
        const ovCx = ovKf.x * w;
        const ovCy = ovKf.y * h;
        const ovRotRad = (ovKf.rotation * Math.PI) / 180;
        const maskCfg: OverlayMaskConfig = curStage.overlay.mask ?? {
          shape: 'none',
          feather: 0.28,
          size: 0.72,
          angleDeg: 0,
        };

        ctx.save();
        ctx.translate(ovCx, ovCy);
        if (Math.abs(ovRotRad) > 0.0005) {
          ctx.rotate(ovRotRad);
        }
        ctx.globalAlpha = clamp(ovKf.opacity, 0.04, 1);
        ctx.globalCompositeOperation =
          curStage.overlay.blendMode === 'normal' || !curStage.overlay.blendMode
            ? 'source-over'
            : curStage.overlay.blendMode;

        if (maskCfg.shape && maskCfg.shape !== 'none') {
          const cw = Math.max(8, Math.round(ovW));
          const ch = Math.max(8, Math.round(ovH));
          const maskKey = `${curStage.overlay.imageSrc}|${cw}x${ch}|${maskCfg.shape}|${maskCfg.feather.toFixed(2)}|${maskCfg.size.toFixed(2)}|${Math.round(maskCfg.angleDeg)}|${maskCfg.invert ? 'inv' : 'std'}`;
          let maskedCanvas = overlayMaskCacheRef.current?.key === maskKey ? overlayMaskCacheRef.current.canvas : null;
          if (!maskedCanvas) {
            maskedCanvas = document.createElement('canvas');
            maskedCanvas.width = cw;
            maskedCanvas.height = ch;
            const mCtx = maskedCanvas.getContext('2d');
            if (mCtx) {
              drawRoundedRectPath(mCtx, 0, 0, cw, ch, Math.round(12 * scaleUnit));
              mCtx.clip();
              mCtx.drawImage(ovImg, 0, 0, cw, ch);
              mCtx.globalCompositeOperation = maskCfg.invert ? 'destination-out' : 'destination-in';

              const feather = clamp(maskCfg.feather ?? 0.28, 0.02, 0.95);
              const size = clamp(maskCfg.size ?? 0.72, 0.25, 1.0);

              if (maskCfg.shape === 'circle') {
                const maxR = Math.min(cw, ch) * 0.5 * size;
                const innerR = maxR * Math.max(0.05, 1 - feather);
                const rad = mCtx.createRadialGradient(cw / 2, ch / 2, innerR, cw / 2, ch / 2, Math.max(innerR + 1, maxR));
                rad.addColorStop(0, 'rgba(255,255,255,1)');
                rad.addColorStop(1, 'rgba(255,255,255,0)');
                mCtx.fillStyle = rad;
                mCtx.fillRect(0, 0, cw, ch);
              } else if (maskCfg.shape === 'linear') {
                const radAng = ((maskCfg.angleDeg ?? 0) * Math.PI) / 180;
                const spanLen = Math.hypot(cw, ch) * 0.5 * size;
                const dx = Math.cos(radAng) * spanLen;
                const dy = Math.sin(radAng) * spanLen;
                const lin = mCtx.createLinearGradient(cw / 2 - dx, ch / 2 - dy, cw / 2 + dx, ch / 2 + dy);
                const fadeStop = clamp(1 - feather * 0.85, 0.08, 0.96);
                lin.addColorStop(0, 'rgba(255,255,255,1)');
                lin.addColorStop(fadeStop, 'rgba(255,255,255,0.94)');
                lin.addColorStop(1, 'rgba(255,255,255,0)');
                mCtx.fillStyle = lin;
                mCtx.fillRect(0, 0, cw, ch);
              } else {
                // Soft feathered rectangle mask
                const rw = cw * size;
                const rh = ch * size;
                const rx = (cw - rw) / 2;
                const ry = (ch - rh) / 2;
                const blurPx = Math.round(Math.min(cw, ch) * 0.14 * feather);
                if (blurPx > 0 && 'filter' in mCtx) {
                  mCtx.filter = `blur(${blurPx}px)`;
                }
                mCtx.fillStyle = 'rgba(255,255,255,1)';
                drawRoundedRectPath(mCtx, rx, ry, rw, rh, Math.round(14 * scaleUnit));
                mCtx.fill();
              }
            }
            overlayMaskCacheRef.current = { key: maskKey, canvas: maskedCanvas };
          }
          ctx.drawImage(maskedCanvas, -ovW / 2, -ovH / 2, ovW, ovH);
        } else {
          drawRoundedRectPath(ctx, -ovW / 2, -ovH / 2, ovW, ovH, Math.round(12 * scaleUnit));
          ctx.clip();
          ctx.drawImage(ovImg, -ovW / 2, -ovH / 2, ovW, ovH);
        }
        ctx.restore();
      }

      applyToneOverlay(
        ctx,
        w,
        h,
        curStage.colorTone,
        curStage.warmthGrade,
        smoothBassRef.current
      );

      // Stacked Retro Film Tone layer
      if (layerRetroStrength > 0.02) {
        const retroWarmAlpha = (0.08 + layerRetroStrength * 0.24) * (0.4 + layerRetroWarmth * 0.6);
        const retroMatteAlpha = 0.05 + layerRetroStrength * 0.14;
        ctx.fillStyle = `rgba(214, 152, 82, ${retroWarmAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = `rgba(220, 212, 198, ${(retroMatteAlpha * 0.6).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle Glitch / VHS layer (lightweight 60fps scanlines & tape tracking shimmer)
      if (layerVhsIntensity > 0.02) {
        const vhsPhase = t * layerVhsSpeed;
        ctx.save();
        const scanAlpha = 0.04 + layerVhsIntensity * 0.12;
        ctx.fillStyle = `rgba(8, 8, 10, ${scanAlpha.toFixed(3)})`;
        const stepY = Math.max(4, Math.round(5 * scaleUnit));
        const offsetScan = Math.floor((vhsPhase * 18) % stepY);
        for (let sy = offsetScan; sy < h; sy += stepY) {
          ctx.fillRect(0, sy, w, Math.max(1, Math.round(1.5 * scaleUnit)));
        }

        // Occasional horizontal chromatic tracking band
        const barCenter = ((vhsPhase * 0.28) % 1.25 - 0.12) * h;
        const barHeight = Math.round((14 + layerVhsIntensity * 28) * scaleUnit);
        if (barCenter > -barHeight && barCenter < h + barHeight) {
          const jitter = Math.sin(vhsPhase * 17) * (8 * layerVhsIntensity * scaleUnit);
          ctx.fillStyle = `rgba(110, 225, 255, ${(0.04 + layerVhsIntensity * 0.08).toFixed(3)})`;
          ctx.fillRect(jitter, barCenter, w, barHeight * 0.45);
          ctx.fillStyle = `rgba(255, 118, 118, ${(0.04 + layerVhsIntensity * 0.08).toFixed(3)})`;
          ctx.fillRect(-jitter, barCenter + barHeight * 0.35, w, barHeight * 0.45);
        }

        // Micro horizontal glitch slice flicker
        const pulseTrig = Math.sin(vhsPhase * 7.3) * Math.cos(vhsPhase * 13.1);
        if (pulseTrig > 0.72 - layerVhsIntensity * 0.28) {
          const sliceY = ((Math.abs(Math.sin(vhsPhase * 23.7)) * 0.85) + 0.05) * h;
          const sliceH = Math.round((4 + layerVhsIntensity * 12) * scaleUnit);
          ctx.fillStyle = `rgba(244, 239, 234, ${(0.07 + layerVhsIntensity * 0.14).toFixed(3)})`;
          ctx.fillRect(0, sliceY, w, sliceH);
        }
        ctx.restore();
      }

      if (effectiveVignette > 0.005) {
        ctx.drawImage(vignetteRef.current, 0, 0);
      }

      // Visual rain overlay (base + stacked layers)
      const baseRain = curStage.rainOverlay ? curStage.rainIntensity : 0;
      const rainStrength = Math.min(1, baseRain + layerRainStrength);
      if (rainStrength > 0.02) {
        const activeDrops = Math.max(
          12,
          Math.round(rainRef.current.length * Math.min(1, rainStrength))
        );
        ctx.save();
        ctx.strokeStyle = `rgba(220, 232, 246, ${(0.08 + 0.26 * rainStrength).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 1.25 * scaleUnit);
        ctx.beginPath();
        for (let i = 0; i < activeDrops; i++) {
          const drop = rainRef.current[i];
          if (playing) {
            drop.y += dt * drop.speed * layerRainSpeed * (0.75 + rainStrength * 0.4);
            drop.x -= dt * drop.speed * layerRainSpeed * 0.12;
            if (drop.y > 1.05) {
              drop.y = -0.05;
              drop.x = Math.random();
            }
            if (drop.x < -0.05) drop.x = 1.05;
          }
          const rx = drop.x * w;
          const ry = drop.y * h;
          const dropLen = drop.len * scaleUnit * (0.75 + rainStrength * 0.45);
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - dropLen * 0.15, ry + dropLen);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Film dust & grain overlay (base + stacked layers)
      const baseDust = curStage.filmGrain ? curStage.filmDustIntensity : 0;
      const dustStrength = Math.min(1, baseDust + layerDustStrength);
      if (dustStrength > 0.02) {
        const activeMotes = Math.max(
          6,
          Math.round(motesRef.current.length * Math.min(1, dustStrength))
        );
        for (let i = 0; i < activeMotes; i++) {
          const mote = motesRef.current[i];
          if (playing) {
            mote.x += mote.vx * dt * layerDustFlicker;
            mote.y += mote.vy * dt * layerDustFlicker;
            if (mote.y < -0.02) mote.y = 1.02;
            if (mote.x < -0.02) mote.x = 1.02;
            if (mote.x > 1.02) mote.x = -0.02;
          }
          const alpha = Math.min(
            0.85,
            mote.alpha * dustStrength * 1.35 * (0.75 + smoothBassRef.current * 0.45)
          );
          ctx.fillStyle = `rgba(255, 224, 178, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mote.x * w, mote.y * h, mote.r * scaleUnit, 0, Math.PI * 2);
          ctx.fill();
        }

        if (grainPatternRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, dustStrength * 1.15);
          if (playing) {
            ctx.translate((t * 97 * layerDustFlicker) % 128, (t * 61 * layerDustFlicker) % 128);
          }
          ctx.fillStyle = grainPatternRef.current;
          ctx.fillRect(-128, -128, w + 256, h + 256);
          ctx.restore();
        }
      }

      // Parametric Video Effects (36 modular formulas driving 640+ presets in live preview & export)
      renderParametricVisualEffects(
        ctx,
        w,
        h,
        isFrozenClip ? 0.65 : visualTimeRef.current === 0 ? 0.65 : t,
        isFrozenClip ? 0 : smoothBassRef.current,
        curStage.effectLayers
      );

      // Subtle audio-reactive EQ bars along bottom edge
      const showWm = curEffectiveWatermark ?? curStage.showWatermark;
      const barCount = w / h < 0.85 ? 16 : 22;
      const barW = Math.max(3, Math.round(4 * scaleUnit));
      const barGap = Math.max(3, Math.round(4 * scaleUnit));
      const eqBlockW = barCount * (barW + barGap) - barGap;
      const eqStartX =
        w / h < 0.85
          ? (w - eqBlockW) / 2
          : showWm && curStage.watermarkPosition === 'bottom-right'
            ? Math.round(28 * scaleUnit)
            : w - Math.round(28 * scaleUnit) - eqBlockW;
      const eqBaseY = h - Math.round(20 * scaleUnit);
      ctx.fillStyle = 'rgba(229, 154, 76, 0.58)';
      for (let b = 0; b < barCount; b++) {
        const binVal = bins[Math.min(bins.length - 1, b * 2 + 1)] || 0;
        const barH = playing
          ? Math.max(3 * scaleUnit, (binVal / 255) * 26 * scaleUnit)
          : 3 * scaleUnit;
        ctx.fillRect(eqStartX + b * (barW + barGap), eqBaseY - barH, barW, barH);
      }

      // Multi-layer Text Overlays
      const nextLayerBoxes: Record<string, NormBox> = {};
      const animTime = forceFinalTextState ? 10 : captionAnimTimeRef.current;
      const marginX = Math.round(28 * scaleUnit);
      const marginY = Math.round(24 * scaleUnit);
      const maxTextW = w - marginX * 2;

      for (let li = 0; li < curStage.textLayers.length; li++) {
        const layer: TextLayer = curStage.textLayers[li];
        const trimmed = layer.text.trim();
        if (!layer.visible || !trimmed) continue;

        const fontPx = Math.max(12, Math.round(layer.fontSize * scaleUnit));
        const fontOpt =
          CAPTION_FONT_OPTIONS.find((f) => f.id === layer.fontFamily) ||
          CAPTION_FONT_OPTIONS[0];

        ctx.font = `600 ${fontPx}px ${fontOpt.primaryFamily}`;
        const rawLines = layer.text
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 4);
        const fittedLines = rawLines.map((line) =>
          fitTextWithEllipsis(ctx, line, maxTextW)
        );
        if (fittedLines.length === 0) continue;

        const lineWidths = fittedLines.map((line) => ctx.measureText(line).width);
        const blockW = Math.max(...lineWidths, 48 * scaleUnit);
        const lineHeight = Math.round(fontPx * 1.24);
        const totalBlockH = fittedLines.length * lineHeight;

        const textKf = interpolateKeyframes(layer.keyframes, curSec, {
          x: layer.x,
          y: layer.y,
          scale: layer.scale ?? 1,
          rotation: layer.rotationDeg ?? 0,
          opacity: layer.opacity,
        });

        const halfW = blockW / 2;
        const drawX = clamp(textKf.x * w, marginX + halfW, w - marginX - halfW);
        const centerY = clamp(
          textKf.y * h,
          marginY + totalBlockH / 2,
          h - marginY - totalBlockH / 2
        );

        let alphaMult = 1;
        let offsetY = 0;
        let textScale = clamp(textKf.scale, 0.4, 2.5);
        const textRotRad = (textKf.rotation * Math.PI) / 180;
        let displayLines = fittedLines;

        if (layer.animation === 'fade' && !forceFinalTextState) {
          alphaMult = easeOutCubic(animTime / 1.0);
        } else if (layer.animation === 'slide-up' && !forceFinalTextState) {
          const p = easeOutCubic(animTime / 1.1);
          alphaMult = p;
          offsetY = (1 - p) * Math.round(28 * scaleUnit);
        } else if (layer.animation === 'typewriter' && !forceFinalTextState) {
          const joined = fittedLines.join('\n');
          const graphemes = splitGraphemes(joined);
          const revealDur = clamp(graphemes.length * 0.065, 0.8, 2.2);
          const progress = clamp(animTime / revealDur, 0, 1);
          const count = Math.max(1, Math.floor(progress * graphemes.length));
          const cursor =
            progress < 1 && Math.floor(animTime * 4) % 2 === 0 ? '|' : '';
          const revealed = `${graphemes.slice(0, count).join('')}${cursor}`;
          displayLines = revealed.split('\n');
        } else if (layer.animation === 'float') {
          const floatPhase = forceFinalTextState ? 0 : animTime + li * 0.8;
          offsetY = Math.sin(floatPhase * 1.45) * (6 * scaleUnit);
          textScale *=
            1 +
            0.015 * Math.sin(floatPhase * 1.1) +
            (playing ? smoothBassRef.current * 0.022 : 0);
          alphaMult = 0.92 + 0.08 * Math.cos(floatPhase * 1.1);
        }

        const baseOpacity = clamp(textKf.opacity, 0.04, 1);
        const boxPadX = layer.bgEnabled ? 18 * scaleUnit : 22 * scaleUnit;
        const boxPadY = layer.bgEnabled ? 10 * scaleUnit : 14 * scaleUnit;

        nextLayerBoxes[layer.id] = {
          leftPct: clamp(((drawX - halfW - boxPadX) / w) * 100, 0, 96),
          topPct: clamp(
            ((centerY - totalBlockH / 2 - boxPadY) / h) * 100,
            0,
            96
          ),
          widthPct: clamp(((blockW + boxPadX * 2) / w) * 100, 8, 100),
          heightPct: clamp(((totalBlockH + boxPadY * 2) / h) * 100, 6, 100),
        };

        ctx.save();
        ctx.translate(drawX, centerY + offsetY);
        if (Math.abs(textRotRad) > 0.0005) {
          ctx.rotate(textRotRad);
        }
        ctx.scale(textScale, textScale);

        if (layer.bgEnabled) {
          const bgW = blockW + 28 * scaleUnit;
          const bgH = totalBlockH + 16 * scaleUnit;
          drawRoundedRectPath(
            ctx,
            -bgW / 2,
            -bgH / 2,
            bgW,
            bgH,
            Math.round(10 * scaleUnit)
          );
          ctx.fillStyle = hexToRgba(
            layer.bgColor,
            layer.bgOpacity * Math.max(0.15, alphaMult)
          );
          ctx.fill();
        } else if (layer.shadowEnabled) {
          const glowAlpha = 0.36 * baseOpacity * Math.max(0.25, alphaMult);
          const glowRadius = Math.max(blockW * 0.68, 180 * scaleUnit);
          const glow = ctx.createRadialGradient(
            0,
            0,
            glowRadius * 0.15,
            0,
            0,
            glowRadius
          );
          glow.addColorStop(0, `rgba(10, 9, 8, ${glowAlpha.toFixed(3)})`);
          glow.addColorStop(1, 'rgba(10, 9, 8, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(
            -glowRadius,
            -glowRadius * 0.65,
            glowRadius * 2,
            glowRadius * 1.3
          );
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${fontPx}px ${fontOpt.primaryFamily}`;

        const startLineY = -((displayLines.length - 1) * lineHeight) / 2;
        const fillStyle = hexToRgba(layer.color, baseOpacity * alphaMult);
        const outlineStyle = hexToRgba(layer.outlineColor, baseOpacity * alphaMult);

        for (let i = 0; i < displayLines.length; i++) {
          const line = displayLines[i];
          const ly = startLineY + i * lineHeight;

          if (layer.outlineEnabled) {
            ctx.save();
            ctx.shadowColor = 'transparent';
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(2, Math.round(fontPx * 0.13));
            ctx.strokeStyle = outlineStyle;
            ctx.strokeText(line, 0, ly);
            ctx.restore();
          }

          if (layer.shadowEnabled) {
            ctx.shadowColor = `rgba(0, 0, 0, ${(0.6 * baseOpacity * alphaMult).toFixed(3)})`;
            ctx.shadowBlur = Math.round(12 * scaleUnit);
            ctx.shadowOffsetY = Math.round(2 * scaleUnit);
          } else {
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;
          }

          ctx.fillStyle = fillStyle;
          ctx.fillText(line, 0, ly);
        }

        ctx.restore();
      }

      // Sync interactive overlay boxes when geometry changes meaningfully
      const prevMap = layerBoxesRef.current;
      const prevKeys = Object.keys(prevMap);
      const nextKeys = Object.keys(nextLayerBoxes);
      let boxesChanged = prevKeys.length !== nextKeys.length;
      if (!boxesChanged) {
        for (const key of nextKeys) {
          const a = prevMap[key];
          const b = nextLayerBoxes[key];
          if (
            !a ||
            Math.abs(a.leftPct - b.leftPct) > 0.4 ||
            Math.abs(a.topPct - b.topPct) > 0.4 ||
            Math.abs(a.widthPct - b.widthPct) > 0.4 ||
            Math.abs(a.heightPct - b.heightPct) > 0.4
          ) {
            boxesChanged = true;
            break;
          }
        }
      }
      if (boxesChanged) {
        layerBoxesRef.current = nextLayerBoxes;
        setLayerBoxes(nextLayerBoxes);
      }

      // Sticker Layers
      const nextStickerBoxes: Record<string, NormBox> = {};
      for (const sticker of curStage.stickerLayers) {
        if (!sticker.visible) continue;
        nextStickerBoxes[sticker.id] = drawStickerOnCanvas(
          ctx,
          sticker,
          w,
          h,
          scaleUnit
        );
      }

      const prevStickerMap = stickerBoxesRef.current;
      const prevStickerKeys = Object.keys(prevStickerMap);
      const nextStickerKeys = Object.keys(nextStickerBoxes);
      let stickersChanged = prevStickerKeys.length !== nextStickerKeys.length;
      if (!stickersChanged) {
        for (const k of nextStickerKeys) {
          const a = prevStickerMap[k];
          const b = nextStickerBoxes[k];
          if (
            !a ||
            Math.abs(a.leftPct - b.leftPct) > 0.5 ||
            Math.abs(a.topPct - b.topPct) > 0.5
          ) {
            stickersChanged = true;
            break;
          }
        }
      }
      if (stickersChanged) {
        stickerBoxesRef.current = nextStickerBoxes;
        setStickerBoxes(nextStickerBoxes);
      }

      // Timed Captions / Transcript Subtitles synced to audio playhead
      if (curStage.captionsEnabled && curStage.captions.length > 0) {
        const audioSec = readCurTime ? readCurTime() : 0;
        const activeCue = curStage.captions.find(
          (c) => audioSec >= c.startSec && audioSec <= c.endSec
        );
        if (activeCue) {
          drawSubtitleCueOnCanvas(
            ctx,
            activeCue.text,
            curStage.captionStyle,
            w,
            h,
            scaleUnit
          );
        }
      }

      // Corner "MLC" Stamp Overlay
      if (showWm) {
        drawWatermarkStamp(ctx, w, h, scaleUnit, curStage.watermarkPosition);
      }
    }, []);

    // Preload all clip URLs so multi-clip transitions never flash blank
    useEffect(() => {
      const urls = Array.from(
        new Set([stage.imageSrc, ...stage.videoClips.map((c) => c.imageSrc)].filter(Boolean))
      );
      for (const src of urls) {
        if (clipImgCacheRef.current.has(src)) continue;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => {
          clipImgCacheRef.current.set(src, img);
        };
        img.src = src;
      }
    }, [stage.imageSrc, stage.videoClips]);

    // Load source image when activeClipImageSrc changes (keeping last good frame visible until loaded)
    useEffect(() => {
      let cancelled = false;
      const cached = clipImgCacheRef.current.get(activeClipImageSrc);
      if (cached) {
        loadedImgRef.current = cached;
        const { fg, blurBg, retouchGlow } = prepareStageBackdrops(
          cached,
          canvasW,
          canvasH,
          stage.canvasFit,
          stage.canvasZoom,
          stage.canvasOffsetX,
          stage.canvasOffsetY,
          stage.removeBgEnabled,
          stage.removeBgMode,
          stage.sharpen ?? 0
        );
        preparedFgRef.current = fg;
        preparedBlurRef.current = blurBg;
        preparedRetouchRef.current = retouchGlow;
        setImgReady(true);
        setImgError(false);
        return;
      }

      setImgError(false);
      if (!preparedFgRef.current) {
        setImgReady(false);
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (cancelled) return;
        clipImgCacheRef.current.set(activeClipImageSrc, img);
        loadedImgRef.current = img;
        const { fg, blurBg, retouchGlow } = prepareStageBackdrops(
          img,
          canvasW,
          canvasH,
          stage.canvasFit,
          stage.canvasZoom,
          stage.canvasOffsetX,
          stage.canvasOffsetY,
          stage.removeBgEnabled,
          stage.removeBgMode,
          stage.sharpen ?? 0
        );
        preparedFgRef.current = fg;
        preparedBlurRef.current = blurBg;
        preparedRetouchRef.current = retouchGlow;
        setImgReady(true);
        setImgError(false);
      };
      img.onerror = () => {
        if (cancelled) return;
        loadedImgRef.current = null;
        preparedFgRef.current = null;
        preparedBlurRef.current = null;
        preparedRetouchRef.current = null;
        setImgError(true);
        setImgReady(false);
      };
      img.src = activeClipImageSrc;
      return () => {
        cancelled = true;
      };
    }, [activeClipImageSrc]);

    // Load Overlay image when overlay.imageSrc changes
    useEffect(() => {
      if (!stage.overlay.enabled || !stage.overlay.imageSrc) {
        overlayImgRef.current = null;
        setOverlayReady(false);
        return;
      }
      let cancelled = false;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (cancelled) return;
        overlayImgRef.current = img;
        setOverlayReady(true);
      };
      img.onerror = () => {
        if (cancelled) return;
        overlayImgRef.current = null;
        setOverlayReady(false);
      };
      img.src = stage.overlay.imageSrc;
      return () => {
        cancelled = true;
      };
    }, [stage.overlay.enabled, stage.overlay.imageSrc]);

    // Re-prepare backdrop immediately when framing, fit, aspect, removeBg, sharpen, or resolution changes
    useEffect(() => {
      if (loadedImgRef.current && imgReady) {
        const { fg, blurBg, retouchGlow } = prepareStageBackdrops(
          loadedImgRef.current,
          canvasW,
          canvasH,
          stage.canvasFit,
          stage.canvasZoom,
          stage.canvasOffsetX,
          stage.canvasOffsetY,
          stage.removeBgEnabled,
          stage.removeBgMode,
          stage.sharpen ?? 0
        );
        preparedFgRef.current = fg;
        preparedBlurRef.current = blurBg;
        preparedRetouchRef.current = retouchGlow;
      }
    }, [
      canvasW,
      canvasH,
      stage.canvasFit,
      stage.canvasZoom,
      stage.canvasOffsetX,
      stage.canvasOffsetY,
      stage.removeBgEnabled,
      stage.removeBgMode,
      stage.sharpen,
      imgReady,
    ]);

    // Preload web fonts (English + Bengali + Display) only when text or font changes
    const fontTextSignature = useMemo(
      () => stage.textLayers.map((l) => `${l.fontFamily}:${l.text}`).join('|'),
      [stage.textLayers]
    );

    useEffect(() => {
      if (!('fonts' in document)) return;
      let cancelled = false;
      const sampleText =
        stage.textLayers.map((l) => l.text).join(' ').trim() || 'Aa অ আ';
      Promise.allSettled([
        document.fonts.load('600 28px "Fraunces"', sampleText),
        document.fonts.load('600 28px "Plus Jakarta Sans"', sampleText),
        document.fonts.load('500 28px "Atma"', sampleText),
        document.fonts.load('500 24px "Hind Siliguri"', sampleText),
        document.fonts.load('600 24px "Noto Serif Bengali"', sampleText),
        document.fonts.load('500 24px "JetBrains Mono"', sampleText),
        document.fonts.ready,
      ]).then(() => {
        if (!cancelled) {
          drawStageFrame(0, !stateRef.current.isPlaying && !previewAnimActiveRef.current);
        }
      });
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fontTextSignature, drawStageFrame]);

    // Trigger text animation preview when requested or text animation changes
    const animationSignature = stage.textLayers
      .map((l) => `${l.id}:${l.animation}`)
      .join('|');

    useEffect(() => {
      captionAnimTimeRef.current = 0;
      const hasAnim = stage.textLayers.some(
        (l) => l.visible && l.text.trim() && l.animation !== 'none'
      );
      if (isPlaying || !hasAnim) {
        previewAnimActiveRef.current = false;
        return;
      }

      previewAnimActiveRef.current = true;
      let rafId = 0;
      let prevNow: number | null = null;
      const startedAt = performance.now();

      const stepPreview = (now: number) => {
        if (stateRef.current.isPlaying) {
          previewAnimActiveRef.current = false;
          return;
        }
        const dt = prevNow === null ? 0 : Math.min(0.05, (now - prevNow) / 1000);
        prevNow = now;
        drawStageFrame(dt, false);
        if (now - startedAt < 2500) {
          rafId = requestAnimationFrame(stepPreview);
        } else {
          previewAnimActiveRef.current = false;
          drawStageFrame(0, true);
        }
      };

      rafId = requestAnimationFrame(stepPreview);
      return () => {
        previewAnimActiveRef.current = false;
        cancelAnimationFrame(rafId);
      };
    }, [textAnimResetSeq, animationSignature, isPlaying, drawStageFrame]);

    // Live preview burst when parametric video effects are selected or tweaked while paused
    const parametricFxSignature = useMemo(
      () =>
        stage.effectLayers
          .filter((l) => l.enabled && l.kind === 'vis-parametric')
          .map((l) => `${l.presetId || l.id}:${l.intensity.toFixed(2)}:${l.param2.toFixed(2)}`)
          .join('|'),
      [stage.effectLayers]
    );

    useEffect(() => {
      if (isPlaying || !parametricFxSignature) {
        fxPreviewActiveRef.current = false;
        return;
      }
      fxPreviewActiveRef.current = true;
      let rafId = 0;
      let prevNow: number | null = null;
      const startedAt = performance.now();

      const stepFxPreview = (now: number) => {
        if (stateRef.current.isPlaying) {
          fxPreviewActiveRef.current = false;
          return;
        }
        const dt = prevNow === null ? 0.016 : Math.min(0.05, (now - prevNow) / 1000);
        prevNow = now;
        drawStageFrame(dt, true);
        if (now - startedAt < 1800) {
          rafId = requestAnimationFrame(stepFxPreview);
        } else {
          fxPreviewActiveRef.current = false;
          drawStageFrame(0, true);
        }
      };

      rafId = requestAnimationFrame(stepFxPreview);
      return () => {
        fxPreviewActiveRef.current = false;
        cancelAnimationFrame(rafId);
      };
    }, [parametricFxSignature, isPlaying, drawStageFrame]);

    // Redraw static frame when visual controls change while paused
    useEffect(() => {
      if (!isPlaying && !previewAnimActiveRef.current && !fxPreviewActiveRef.current) {
        drawStageFrame(0, true);
      }
    }, [
      isPlaying,
      canvasW,
      canvasH,
      stage,
      effectiveWatermark,
      imgReady,
      imgError,
      drawStageFrame,
    ]);

    useEffect(() => {
      if (!isPlaying) {
        lastFrameRef.current = null;
        return;
      }

      let rafId = 0;
      const frameIntervalMs = Math.max(15.5, Math.floor(1000 / Math.max(15, targetFps)) - 1);

      const tick = (now: number) => {
        if (lastFrameRef.current === null) {
          lastFrameRef.current = now;
          drawStageFrame(0, false);
        } else {
          const elapsedMs = now - lastFrameRef.current;
          if (elapsedMs >= frameIntervalMs) {
            const dt = Math.min(0.06, elapsedMs / 1000);
            lastFrameRef.current = now;
            drawStageFrame(dt, false);
          }
        }
        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }, [isPlaying, targetFps, drawStageFrame]);

    const getNormalizedPointer = (clientX: number, clientY: number) => {
      const el = stageFrameRef.current;
      if (!el) return { nx: 0.5, ny: 0.5 };
      const rect = el.getBoundingClientRect();
      return {
        nx: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
        ny: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
      };
    };

    const startLayerDrag = (
      e: React.PointerEvent<HTMLElement>,
      kind: 'text' | 'sticker',
      layerId: string,
      curX: number,
      curY: number
    ) => {
      e.preventDefault();
      e.stopPropagation();
      if (kind === 'text') {
        onSelectTextLayer(layerId);
      } else {
        onSelectStickerLayer?.(layerId);
      }
      const { nx, ny } = getNormalizedPointer(e.clientX, e.clientY);
      dragOffsetRef.current = {
        kind,
        layerId,
        dx: curX - nx,
        dy: curY - ny,
      };
      setDraggingLayerId(layerId);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const moveLayerDrag = (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragOffsetRef.current;
      if (!drag) return;
      e.preventDefault();
      const { nx, ny } = getNormalizedPointer(e.clientX, e.clientY);
      const nextX = Math.round(clamp(nx + drag.dx, 0.06, 0.94) * 100) / 100;
      const nextY = Math.round(clamp(ny + drag.dy, 0.06, 0.94) * 100) / 100;
      if (drag.kind === 'text') {
        onUpdateTextLayerPosition(drag.layerId, nextX, nextY);
      } else {
        onUpdateStickerPosition?.(drag.layerId, nextX, nextY);
      }
    };

    const endLayerDrag = (e: React.PointerEvent<HTMLElement>) => {
      if (!dragOffsetRef.current) return;
      dragOffsetRef.current = null;
      setDraggingLayerId(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setIsFileDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file && file.type.startsWith('image/')) {
        onImageFileDrop(file);
      }
    };

    const containerAspectClass =
      stage.aspectRatio === '9:16'
        ? 'aspect-[9/16] max-w-[330px] sm:max-w-[360px] mx-auto'
        : stage.aspectRatio === '4:5'
          ? 'aspect-[4/5] max-w-[380px] sm:max-w-[400px] mx-auto'
          : stage.aspectRatio === '1:1'
            ? 'aspect-square max-w-[460px] mx-auto'
            : 'aspect-video w-full';

    return (
      <div className="w-full rounded-xl bg-[#090807]/60 p-1 sm:p-2 border border-white/6">
        <div
          ref={stageFrameRef}
          className={`relative overflow-hidden rounded-xl border transition-colors ${containerAspectClass} ${
            isFileDragging
              ? 'border-[#E59A4C] bg-[#1D1915]'
              : 'border-white/10 bg-[#141210]'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsFileDragging(true);
          }}
          onDragLeave={() => setIsFileDragging(false)}
          onDrop={handleDrop}
        >
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            className="block h-full w-full object-cover select-none"
            aria-label={`Visual stage showing ${stage.imageLabel} in ${stage.aspectRatio}`}
          />

          {/* Interactive drag handles for each visible text layer (HTML-only, never exported) */}
          {!imgError &&
            stage.textLayers.map((layer) => {
              if (!layer.visible || !layer.text.trim()) return null;
              const box = layerBoxes[layer.id];
              if (!box) return null;
              const isDragging = draggingLayerId === layer.id;
              const isHovered = hoveredLayerId === layer.id;
              const isActive = stage.activeTextLayerId === layer.id;

              return (
                <div
                  key={layer.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Drag ${layer.label} layer on frame`}
                  title={`Drag to move ${layer.label}`}
                  onPointerEnter={() => setHoveredLayerId(layer.id)}
                  onPointerLeave={() =>
                    setHoveredLayerId((cur) => (cur === layer.id ? null : cur))
                  }
                  onPointerDown={(e) =>
                    startLayerDrag(e, 'text', layer.id, layer.x, layer.y)
                  }
                  onPointerMove={moveLayerDrag}
                  onPointerUp={endLayerDrag}
                  onPointerCancel={endLayerDrag}
                  onKeyDown={(e) => {
                    const step = e.shiftKey ? 0.05 : 0.02;
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      onUpdateTextLayerPosition(
                        layer.id,
                        clamp(layer.x - step, 0.06, 0.94),
                        layer.y
                      );
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      onUpdateTextLayerPosition(
                        layer.id,
                        clamp(layer.x + step, 0.06, 0.94),
                        layer.y
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      onUpdateTextLayerPosition(
                        layer.id,
                        layer.x,
                        clamp(layer.y - step, 0.06, 0.94)
                      );
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      onUpdateTextLayerPosition(
                        layer.id,
                        layer.x,
                        clamp(layer.y + step, 0.06, 0.94)
                      );
                    }
                  }}
                  className={`absolute touch-none rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                    isDragging
                      ? 'z-20 cursor-grabbing border border-dashed border-[#E59A4C] bg-[#E59A4C]/12'
                      : isHovered
                        ? 'z-20 cursor-grab border border-dashed border-white/45 bg-black/15'
                        : isActive
                          ? 'z-10 cursor-grab border border-transparent'
                          : 'z-10 cursor-grab border border-transparent'
                  }`}
                  style={{
                    touchAction: 'none',
                    left: `${box.leftPct}%`,
                    top: `${box.topPct}%`,
                    width: `${box.widthPct}%`,
                    height: `${box.heightPct}%`,
                  }}
                >
                  {(isDragging || isHovered) && (
                    <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded bg-[#0D0C0B]/92 px-1.5 py-0.5 text-[10px] font-mono-tabular text-[#E59A4C] border border-white/10 whitespace-nowrap">
                      <Move className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>
                        {layer.label} · {Math.round(layer.x * 100)}% ·{' '}
                        {Math.round(layer.y * 100)}%
                      </span>
                    </span>
                  )}
                </div>
              );
            })}

          {/* Interactive drag handles for stickers */}
          {!imgError &&
            stage.stickerLayers.map((sticker) => {
              if (!sticker.visible) return null;
              const box = stickerBoxes[sticker.id];
              if (!box) return null;
              const isDragging = draggingLayerId === sticker.id;
              const isHovered = hoveredLayerId === sticker.id;
              const isActive = stage.activeStickerLayerId === sticker.id;

              return (
                <div
                  key={sticker.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Drag ${sticker.label} sticker on frame`}
                  title={`Drag to move ${sticker.label}`}
                  onPointerEnter={() => setHoveredLayerId(sticker.id)}
                  onPointerLeave={() =>
                    setHoveredLayerId((cur) => (cur === sticker.id ? null : cur))
                  }
                  onPointerDown={(e) =>
                    startLayerDrag(e, 'sticker', sticker.id, sticker.x, sticker.y)
                  }
                  onPointerMove={moveLayerDrag}
                  onPointerUp={endLayerDrag}
                  onPointerCancel={endLayerDrag}
                  className={`absolute touch-none rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#E59A4C] ${
                    isDragging
                      ? 'z-20 cursor-grabbing border border-dashed border-[#E59A4C] bg-[#E59A4C]/12'
                      : isHovered || isActive
                        ? 'z-20 cursor-grab border border-dashed border-white/40 bg-black/10'
                        : 'z-10 cursor-grab border border-transparent'
                  }`}
                  style={{
                    touchAction: 'none',
                    left: `${box.leftPct}%`,
                    top: `${box.topPct}%`,
                    width: `${box.widthPct}%`,
                    height: `${box.heightPct}%`,
                  }}
                />
              );
            })}

          {imgError && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1814] via-[#131110] to-[#0D0C0B] p-6 text-center">
              <ImagePlus className="mb-2 h-7 w-7 text-[#9E958B]" aria-hidden="true" />
              <p className="text-sm font-medium text-[#F4EFEA]">{stage.imageLabel}</p>
              <p className="mt-1 text-xs text-[#9E958B]">
                Backdrop could not load. Upload an image or pick another scene below.
              </p>
            </div>
          )}

          {isFileDragging && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0D0C0B]/75 backdrop-blur-xs">
              <p className="text-sm font-medium text-[#F4EFEA]">
                Drop image to update visual backdrop
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onTriggerImageUpload}
            className="absolute right-3 top-3 z-30 flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-[#0D0C0B]/75 px-3 text-xs font-medium text-[#F4EFEA] backdrop-blur-md transition-colors hover:border-[#E59A4C]/60 hover:bg-[#0D0C0B]/95 focus-visible:outline-2 focus-visible:outline-[#E59A4C] whitespace-nowrap shrink-0"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
            <span>Change Image</span>
          </button>
        </div>
      </div>
    );
  })
);
