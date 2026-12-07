export type ExportSaveVia =
  | 'capacitor-movies'
  | 'capacitor-documents'
  | 'android-bridge'
  | 'browser-download';

export interface SaveMlcExportResult {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  folderPath: string;
  fullDisplayPath: string;
  savedVia: ExportSaveVia;
  nativeUri?: string;
  fallbackNotice?: string;
}

interface CapacitorFilesystemPlugin {
  mkdir?: (opts: { path: string; directory?: string; recursive?: boolean }) => Promise<unknown>;
  writeFile: (opts: {
    path: string;
    data: string;
    directory?: string;
    recursive?: boolean;
  }) => Promise<{ uri?: string }>;
}

interface CapacitorSharePlugin {
  share: (opts: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }) => Promise<unknown>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Filesystem?: CapacitorFilesystemPlugin;
    Share?: CapacitorSharePlugin;
    MediaScanner?: {
      scanFile?: (opts: { path: string }) => Promise<unknown>;
    };
  };
}

interface AndroidWebViewBridge {
  saveToMlcFolder?: (
    base64Data: string,
    filename: string,
    mimeType: string,
    folderPath?: string
  ) => string | boolean | undefined;
  saveExportedFile?: (
    base64Data: string,
    filename: string,
    mimeType: string,
    folderPath?: string
  ) => string | boolean | undefined;
  shareExportedFile?: (uriOrBase64: string, filename: string, mimeType: string) => boolean | void;
  scanMediaFile?: (path: string) => void;
}

type BridgeWindow = Window & {
  Capacitor?: CapacitorGlobal;
  MLCAndroid?: AndroidWebViewBridge;
  AndroidBridge?: AndroidWebViewBridge;
  Android?: AndroidWebViewBridge;
};

let lastTimestampKey = '';
let sameSecondSeq = 1;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildMlcExportFilename(
  ext: 'mp4' | 'webm' | 'gif' | 'wav',
  now: Date = new Date()
): string {
  const stamp = [
    now.getFullYear(),
    pad2(now.getMonth() + 1),
    pad2(now.getDate()),
    '_',
    pad2(now.getHours()),
    pad2(now.getMinutes()),
    pad2(now.getSeconds()),
  ].join('');

  if (stamp === lastTimestampKey) {
    sameSecondSeq += 1;
    return `MLC_${stamp}_${sameSecondSeq}.${ext}`;
  }
  lastTimestampKey = stamp;
  sameSecondSeq = 1;
  return `MLC_${stamp}.${ext}`;
}

export function formatExportFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return mb >= 10 ? `${mb.toFixed(1)} MB` : `${mb.toFixed(2)} MB`;
}

export async function validateExportBlob(
  blob: Blob | null | undefined
): Promise<{ valid: true; size: number } | { valid: false; reason: string }> {
  if (!blob || !(blob instanceof Blob)) {
    return {
      valid: false,
      reason: 'Export did not generate a valid media file.',
    };
  }
  if (!Number.isFinite(blob.size) || blob.size <= 0) {
    return {
      valid: false,
      reason: 'Export produced an empty 0-byte file. Try 720p at 30fps or another container format.',
    };
  }
  try {
    const sampleSize = Math.min(64, blob.size);
    const buf = await blob.slice(0, sampleSize).arrayBuffer();
    if (!buf || buf.byteLength <= 0) {
      return {
        valid: false,
        reason: 'Exported media buffer could not be finalized cleanly.',
      };
    }
    return { valid: true, size: blob.size };
  } catch {
    return {
      valid: false,
      reason: 'Exported file stream could not be verified.',
    };
  }
}

export function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result;
      if (typeof res !== 'string') {
        reject(new Error('Could not convert exported media to base64.'));
        return;
      }
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => {
      reject(new Error('Failed to read exported media bytes.'));
    };
    reader.readAsDataURL(blob);
  });
}

export function triggerBrowserBlobDownload(
  blobUrl: string,
  filename: string
): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    // Keep the anchor attached briefly so mobile browsers / Android WebViews do not abort the download
    window.setTimeout(() => {
      if (a.parentNode) {
        a.parentNode.removeChild(a);
      }
    }, 2500);
    return true;
  } catch {
    return false;
  }
}

function getAndroidBridge(): AndroidWebViewBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as BridgeWindow;
  return w.MLCAndroid || w.AndroidBridge || w.Android || null;
}

function getCapacitorGlobal(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  return (window as BridgeWindow).Capacitor || null;
}

function isAndroidWebViewOrApk(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cap = getCapacitorGlobal();
  if (cap?.isNativePlatform?.() || cap?.getPlatform?.() === 'android') return true;
  if (getAndroidBridge()) return true;
  return /wv\)|Android.*Version\/\d+/i.test(navigator.userAgent);
}

export async function saveMlcExportFile(params: {
  blob: Blob;
  blobUrl: string;
  filename: string;
  mimeType: string;
  triggerDownloadInBrowser?: boolean;
}): Promise<SaveMlcExportResult> {
  const { blob, blobUrl, filename, mimeType, triggerDownloadInBrowser = true } = params;
  const sizeBytes = blob.size;
  const sizeLabel = formatExportFileSize(sizeBytes);
  const cap = getCapacitorGlobal();
  const fs = cap?.Plugins?.Filesystem;
  const androidBridge = getAndroidBridge();

  let nativeAttemptError: string | null = null;

  // 1. Native Capacitor APK Filesystem -> target Movies/MLC (fallback Documents/MLC)
  if (fs && typeof fs.writeFile === 'function') {
    try {
      const base64Data = await blobToBase64Data(blob);
      try {
        await fs.mkdir?.({
          path: 'Movies/MLC',
          directory: 'EXTERNAL_STORAGE',
          recursive: true,
        });
      } catch {
        // Folder may already exist
      }
      try {
        const writeRes = await fs.writeFile({
          path: `Movies/MLC/${filename}`,
          data: base64Data,
          directory: 'EXTERNAL_STORAGE',
          recursive: true,
        });
        const uri = writeRes?.uri;
        if (uri) {
          try {
            await cap?.Plugins?.MediaScanner?.scanFile?.({ path: uri });
            androidBridge?.scanMediaFile?.(uri);
          } catch {
            // Optional media scan
          }
        }
        return {
          filename,
          mimeType,
          sizeBytes,
          sizeLabel,
          folderPath: 'Movies/MLC',
          fullDisplayPath: `Movies/MLC/${filename}`,
          savedVia: 'capacitor-movies',
          nativeUri: uri,
        };
      } catch {
        // Android Scoped Storage may restrict root EXTERNAL_STORAGE; try Documents/MLC
        try {
          await fs.mkdir?.({
            path: 'MLC',
            directory: 'DOCUMENTS',
            recursive: true,
          });
        } catch {
          // Ignore already exists
        }
        const docRes = await fs.writeFile({
          path: `MLC/${filename}`,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true,
        });
        const uri = docRes?.uri;
        if (uri) {
          try {
            await cap?.Plugins?.MediaScanner?.scanFile?.({ path: uri });
            androidBridge?.scanMediaFile?.(uri);
          } catch {
            // Optional media scan
          }
        }
        return {
          filename,
          mimeType,
          sizeBytes,
          sizeLabel,
          folderPath: 'Documents/MLC',
          fullDisplayPath: `Documents/MLC/${filename}`,
          savedVia: 'capacitor-documents',
          nativeUri: uri,
          fallbackNotice:
            'Direct Movies/MLC write was restricted by Android storage permissions; saved to Documents/MLC instead.',
        };
      }
    } catch (err) {
      nativeAttemptError =
        err instanceof Error ? err.message : 'Native storage permission denied.';
    }
  }

  // 2. Custom Android WebView JavascriptInterface bridge -> target Movies/MLC
  if (androidBridge) {
    const saveMethod = androidBridge.saveToMlcFolder || androidBridge.saveExportedFile;
    if (typeof saveMethod === 'function') {
      try {
        const base64Data = await blobToBase64Data(blob);
        const rawResult = saveMethod.call(
          androidBridge,
          base64Data,
          filename,
          mimeType,
          'Movies/MLC'
        );
        if (rawResult) {
          let parsedFolder = 'Movies/MLC';
          let parsedPath = `Movies/MLC/${filename}`;
          let parsedUri: string | undefined;
          if (typeof rawResult === 'string' && rawResult.trim().startsWith('{')) {
            try {
              const obj = JSON.parse(rawResult) as {
                ok?: boolean;
                folder?: string;
                path?: string;
                uri?: string;
              };
              if (obj.ok !== false) {
                parsedFolder = obj.folder || parsedFolder;
                parsedPath = obj.path || parsedPath;
                parsedUri = obj.uri;
              }
            } catch {
              parsedUri = rawResult;
            }
          } else if (typeof rawResult === 'string') {
            parsedUri = rawResult;
          }
          return {
            filename,
            mimeType,
            sizeBytes,
            sizeLabel,
            folderPath: parsedFolder,
            fullDisplayPath: parsedPath,
            savedVia: 'android-bridge',
            nativeUri: parsedUri,
          };
        }
      } catch (err) {
        nativeAttemptError =
          err instanceof Error ? err.message : 'Android bridge write failed.';
      }
    }
  }

  // 3. Browser / WebView Download Fallback -> Downloads/<filename>
  if (triggerDownloadInBrowser) {
    triggerBrowserBlobDownload(blobUrl, filename);
  }

  const isApkLike = isAndroidWebViewOrApk();
  const fallbackNotice = nativeAttemptError
    ? `Direct Movies/MLC folder access was restricted (${nativeAttemptError}) — saved via Downloads fallback. You can also tap Save / Download or Share below.`
    : isApkLike
      ? 'Native folder bridge unavailable in this WebView — saved via device Downloads. Use Save / Download or Share if your WebView blocks background downloads.'
      : 'Browser security saves exported files to your device Downloads folder (APK builds save directly to Movies/MLC).';

  return {
    filename,
    mimeType,
    sizeBytes,
    sizeLabel,
    folderPath: 'Downloads',
    fullDisplayPath: `Downloads/${filename}`,
    savedVia: 'browser-download',
    fallbackNotice,
  };
}

export async function shareMlcExportFile(params: {
  blob: Blob;
  filename: string;
  mimeType: string;
  title: string;
  text: string;
  nativeUri?: string;
}): Promise<'shared' | 'copied' | 'cancelled'> {
  const { blob, filename, mimeType, title, text, nativeUri } = params;
  const cap = getCapacitorGlobal();
  const androidBridge = getAndroidBridge();

  // 1. Capacitor Share plugin if native URI exists
  if (nativeUri && cap?.Plugins?.Share?.share) {
    try {
      await cap.Plugins.Share.share({
        title,
        text,
        url: nativeUri,
        dialogTitle: 'Share MLC Export',
      });
      return 'shared';
    } catch {
      // Continue to next share option or treat cancel gracefully
    }
  }

  // 2. Android WebView native Share intent bridge
  if (androidBridge?.shareExportedFile) {
    try {
      const payload = nativeUri || (await blobToBase64Data(blob));
      const ok = androidBridge.shareExportedFile(payload, filename, mimeType);
      if (ok !== false) {
        return 'shared';
      }
    } catch {
      // Fallback to Web Share API
    }
  }

  // 3. Web Share API Level 2 (file sharing)
  try {
    const shareFile = new File([blob], filename, { type: mimeType });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [shareFile] })
    ) {
      await navigator.share({
        title,
        text,
        files: [shareFile],
      });
      return 'shared';
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({
        title,
        text,
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
  }

  // 4. Clipboard fallback
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(`${title} — ${text}`);
    return 'copied';
  }

  return 'cancelled';
}
