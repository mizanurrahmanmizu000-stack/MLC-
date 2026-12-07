/**
 * Pure-TypeScript GIF89a animated encoder for local/offline browser exports.
 * Uses a deterministic 256-color palette (6x6x6 RGB cube + 40-step grayscale ramp)
 * with ordered Bayer dithering and typed-array LZW compression for fast client-side encoding.
 */

const PALETTE_SIZE = 256;
const COLOR_CUBE_LEVELS = 6; // 6^3 = 216 entries
const GRAY_COUNT = 40; // 216 + 40 = 256 entries

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

function buildGlobalPalette(): { rgb: Uint8Array<ArrayBuffer>; lut: Uint8Array<ArrayBuffer> } {
  const rgb = new Uint8Array(PALETTE_SIZE * 3);
  let idx = 0;

  // 216-color uniform RGB cube (indices 0..215)
  for (let r = 0; r < COLOR_CUBE_LEVELS; r++) {
    for (let g = 0; g < COLOR_CUBE_LEVELS; g++) {
      for (let b = 0; b < COLOR_CUBE_LEVELS; b++) {
        rgb[idx * 3] = Math.round((r * 255) / (COLOR_CUBE_LEVELS - 1));
        rgb[idx * 3 + 1] = Math.round((g * 255) / (COLOR_CUBE_LEVELS - 1));
        rgb[idx * 3 + 2] = Math.round((b * 255) / (COLOR_CUBE_LEVELS - 1));
        idx++;
      }
    }
  }

  // 40-step grayscale ramp (indices 216..255) for smooth dark/amber/lofi gradients
  for (let i = 0; i < GRAY_COUNT; i++) {
    const v = Math.round((i * 255) / (GRAY_COUNT - 1));
    rgb[idx * 3] = v;
    rgb[idx * 3 + 1] = v;
    rgb[idx * 3 + 2] = v;
    idx++;
  }

  // 32x32x32 15-bit RGB lookup table -> nearest palette index
  const lut = new Uint8Array(32 * 32 * 32);
  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        let bestIdx = 0;
        let bestDist = Infinity;

        // Check nearest cube entry + neighbors
        const rQ = Math.round((r * 5) / 255);
        const gQ = Math.round((g * 5) / 255);
        const bQ = Math.round((b * 5) / 255);
        for (let dr = -1; dr <= 1; dr++) {
          const rr = rQ + dr;
          if (rr < 0 || rr >= 6) continue;
          for (let dg = -1; dg <= 1; dg++) {
            const gg = gQ + dg;
            if (gg < 0 || gg >= 6) continue;
            for (let db = -1; db <= 1; db++) {
              const bb = bQ + db;
              if (bb < 0 || bb >= 6) continue;
              const ci = rr * 36 + gg * 6 + bb;
              const cr = rgb[ci * 3] - r;
              const cg = rgb[ci * 3 + 1] - g;
              const cb = rgb[ci * 3 + 2] - b;
              const dist = cr * cr + cg * cg + cb * cb;
              if (dist < bestDist) {
                bestDist = dist;
                bestIdx = ci;
              }
            }
          }
        }

        // Check grayscale ramp when saturation is modest
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (maxC - minC < 38) {
          const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          const gQIdx = Math.round((luma * (GRAY_COUNT - 1)) / 255);
          for (let dg = -1; dg <= 1; dg++) {
            const gi = gQIdx + dg;
            if (gi < 0 || gi >= GRAY_COUNT) continue;
            const ci = 216 + gi;
            const cr = rgb[ci * 3] - r;
            const cg = rgb[ci * 3 + 1] - g;
            const cb = rgb[ci * 3 + 2] - b;
            const dist = cr * cr + cg * cg + cb * cb;
            if (dist < bestDist) {
              bestDist = dist;
              bestIdx = ci;
            }
          }
        }

        lut[(r5 << 10) | (g5 << 5) | b5] = bestIdx;
      }
    }
  }

  return { rgb, lut };
}

let cachedPalette: { rgb: Uint8Array<ArrayBuffer>; lut: Uint8Array<ArrayBuffer> } | null = null;
function getPalette(): { rgb: Uint8Array<ArrayBuffer>; lut: Uint8Array<ArrayBuffer> } {
  if (!cachedPalette) {
    cachedPalette = buildGlobalPalette();
  }
  return cachedPalette;
}

function quantizeFrame(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  lut: Uint8Array
): Uint8Array {
  const out = new Uint8Array(width * height);
  let p = 0;
  for (let y = 0; y < height; y++) {
    const rowOff = (y & 3) << 2;
    for (let x = 0; x < width; x++) {
      const i = p << 2;
      const d = (BAYER_4X4[rowOff | (x & 3)] - 7.5) * 1.15;
      const r = Math.max(0, Math.min(255, rgba[i] + d));
      const g = Math.max(0, Math.min(255, rgba[i + 1] + d));
      const b = Math.max(0, Math.min(255, rgba[i + 2] + d));
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      out[p] = lut[key];
      p++;
    }
  }
  return out;
}

const HASH_SIZE = 8192; // power of 2 >= 4096

class LzwFrameWriter {
  private hashKeys = new Int32Array(HASH_SIZE);
  private hashCodes = new Int16Array(HASH_SIZE);
  private subBlock = new Uint8Array(256);
  private subLen = 0;
  private curBits = 0;
  private curBitCount = 0;
  private chunks: Uint8Array<ArrayBuffer>[] = [];

  private resetHash(): void {
    this.hashKeys.fill(-1);
  }

  private emitByte(b: number): void {
    this.subBlock[this.subLen++] = b & 0xff;
    if (this.subLen === 255) {
      const block = new Uint8Array(256);
      block[0] = 255;
      block.set(this.subBlock.subarray(0, 255), 1);
      this.chunks.push(block);
      this.subLen = 0;
    }
  }

  private writeBits(code: number, bitWidth: number): void {
    this.curBits |= (code & ((1 << bitWidth) - 1)) << this.curBitCount;
    this.curBitCount += bitWidth;
    while (this.curBitCount >= 8) {
      this.emitByte(this.curBits & 0xff);
      this.curBits >>= 8;
      this.curBitCount -= 8;
    }
  }

  private flushBits(): void {
    if (this.curBitCount > 0) {
      this.emitByte(this.curBits & 0xff);
      this.curBits = 0;
      this.curBitCount = 0;
    }
    if (this.subLen > 0) {
      const block = new Uint8Array(this.subLen + 1);
      block[0] = this.subLen;
      block.set(this.subBlock.subarray(0, this.subLen), 1);
      this.chunks.push(block);
      this.subLen = 0;
    }
    this.chunks.push(new Uint8Array([0])); // Image data block terminator
  }

  encode(indexedPixels: Uint8Array): Uint8Array<ArrayBuffer>[] {
    const minCodeSize = 8;
    const clearCode = 256;
    const eoiCode = 257;

    let codeSize = minCodeSize + 1; // 9
    let nextCode = eoiCode + 1; // 258
    let maxCode = 1 << codeSize; // 512

    this.chunks = [new Uint8Array([minCodeSize])];
    this.subLen = 0;
    this.curBits = 0;
    this.curBitCount = 0;
    this.resetHash();

    this.writeBits(clearCode, codeSize);

    if (indexedPixels.length === 0) {
      this.writeBits(eoiCode, codeSize);
      this.flushBits();
      return this.chunks;
    }

    let prefix = indexedPixels[0];

    for (let i = 1; i < indexedPixels.length; i++) {
      const suffix = indexedPixels[i];
      const key = (prefix << 8) | suffix;
      let slot = ((prefix << 5) ^ suffix) & (HASH_SIZE - 1);
      let foundCode = -1;

      while (this.hashKeys[slot] !== -1) {
        if (this.hashKeys[slot] === key) {
          foundCode = this.hashCodes[slot];
          break;
        }
        slot = (slot + 1) & (HASH_SIZE - 1);
      }

      if (foundCode !== -1) {
        prefix = foundCode;
      } else {
        this.writeBits(prefix, codeSize);
        if (nextCode < 4096) {
          this.hashKeys[slot] = key;
          this.hashCodes[slot] = nextCode;
          nextCode++;
          if (nextCode > maxCode && codeSize < 12) {
            codeSize++;
            maxCode = 1 << codeSize;
          }
        } else {
          this.writeBits(clearCode, codeSize);
          this.resetHash();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
          maxCode = 1 << codeSize;
        }
        prefix = suffix;
      }
    }

    this.writeBits(prefix, codeSize);
    this.writeBits(eoiCode, codeSize);
    this.flushBits();
    return this.chunks;
  }
}

export interface GifEncodeOptions {
  width: number;
  height: number;
  delayCs: number; // centiseconds per frame (1/100s)
  frames: Uint8ClampedArray[];
  onProgress?: (pct: number) => void;
  isCancelled?: () => boolean;
}

export async function encodeAnimatedGifBlob({
  width,
  height,
  delayCs,
  frames,
  onProgress,
  isCancelled,
}: GifEncodeOptions): Promise<Blob> {
  const { rgb, lut } = getPalette();
  const parts: BlobPart[] = [];

  // GIF89a Header + Logical Screen Descriptor
  const header = new Uint8Array(13);
  header.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61], 0); // "GIF89a"
  header[6] = width & 0xff;
  header[7] = (width >> 8) & 0xff;
  header[8] = height & 0xff;
  header[9] = (height >> 8) & 0xff;
  header[10] = 0xf7; // GCT present, 8-bit color res, 256 colors
  header[11] = 0x00; // BG index
  header[12] = 0x00; // Pixel aspect ratio
  parts.push(header);

  // Global Color Table (768 bytes)
  parts.push(rgb);

  // Netscape 2.0 infinite loop extension
  parts.push(
    new Uint8Array([
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
      0x03, 0x01, 0x00, 0x00, 0x00,
    ])
  );

  const safeDelay = Math.max(2, Math.min(65535, Math.round(delayCs)));
  const writer = new LzwFrameWriter();

  for (let i = 0; i < frames.length; i++) {
    if (isCancelled?.()) {
      throw new Error('GIF export cancelled.');
    }

    // Graphic Control Extension
    parts.push(
      new Uint8Array([
        0x21, 0xf9, 0x04,
        0x04, // Disposal method 1 (keep frame), no transparency
        safeDelay & 0xff,
        (safeDelay >> 8) & 0xff,
        0x00,
        0x00,
      ])
    );

    // Image Descriptor
    parts.push(
      new Uint8Array([
        0x2c,
        0x00, 0x00, 0x00, 0x00,
        width & 0xff, (width >> 8) & 0xff,
        height & 0xff, (height >> 8) & 0xff,
        0x00, // Use global color table
      ])
    );

    const indexed = quantizeFrame(frames[i], width, height, lut);
    const lzwChunks = writer.encode(indexed);
    for (const chunk of lzwChunks) {
      parts.push(chunk as BlobPart);
    }

    onProgress?.((i + 1) / Math.max(1, frames.length));

    // Yield every 2 frames to keep UI responsive and progress smooth
    if (i % 2 === 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  // GIF Trailer
  parts.push(new Uint8Array([0x3b]));

  return new Blob(parts, { type: 'image/gif' });
}
