import { useCallback, useEffect, useRef, useState } from 'react';
import { generateParametricVideoEffectsCatalog } from '../engine/parametricEffects';
import type {
  AmbienceAssetItem,
  ColorFilterAssetItem,
  DemoLoopOption,
  EffectCatalogItem,
  StickerAssetItem,
  StudioPreset,
  VideoEffectPreset,
} from '../types/studio';

export type OnlineAssetsStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error';

export interface OnlineAssetsState {
  status: OnlineAssetsStatus;
  effects: EffectCatalogItem[];
  videoEffects: VideoEffectPreset[];
  filters: ColorFilterAssetItem[];
  stickers: StickerAssetItem[];
  demoLoops: DemoLoopOption[];
  soundPresets: StudioPreset[];
  ambienceAssets: AmbienceAssetItem[];
}

const EMPTY_ASSETS: OnlineAssetsState = {
  status: 'idle',
  effects: [],
  videoEffects: [],
  filters: [],
  stickers: [],
  demoLoops: [],
  soundPresets: [],
  ambienceAssets: [],
};

async function fetchJsonNoStore<T>(path: string, signal: AbortSignal): Promise<T> {
  const url = `${path}?_t=${Date.now()}`;
  const res = await fetch(url, {
    cache: 'no-store',
    signal,
    headers: {
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error('Unexpected HTML fallback for online asset');
  }
  return (await res.json()) as T;
}

export function useOnlineAssets(
  isOnline: boolean,
  onRetryConnection: () => Promise<boolean>
) {
  const [state, setState] = useState<OnlineAssetsState>(() => ({
    ...EMPTY_ASSETS,
    status: isOnline ? 'loading' : 'offline',
  }));
  const [isRetrying, setIsRetrying] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const loadOnlinePacks = useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      abortRef.current?.abort();
      if (mountedRef.current) {
        setState({ ...EMPTY_ASSETS, status: 'offline' });
      }
      return false;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    if (mountedRef.current) {
      setState((prev) => ({
        ...prev,
        status: 'loading',
      }));
    }

    try {
      const [effectsRes, filtersRes, stickersRes, soundRes] = await Promise.all([
        fetchJsonNoStore<{
          effects?: EffectCatalogItem[];
          parametricCatalogVersion?: number;
        }>(
          '/online-assets/effects.json',
          controller.signal
        ),
        fetchJsonNoStore<{ filters?: ColorFilterAssetItem[] }>(
          '/online-assets/filters.json',
          controller.signal
        ),
        fetchJsonNoStore<{ stickers?: StickerAssetItem[] }>(
          '/online-assets/stickers.json',
          controller.signal
        ),
        fetchJsonNoStore<{
          demoLoops?: DemoLoopOption[];
          soundPresets?: StudioPreset[];
          ambienceAssets?: AmbienceAssetItem[];
        }>('/online-assets/sound-assets.json', controller.signal),
      ]);

      if (controller.signal.aborted || !mountedRef.current) {
        return false;
      }

      const effects = Array.isArray(effectsRes.effects) ? effectsRes.effects : [];
      const filters = Array.isArray(filtersRes.filters) ? filtersRes.filters : [];
      const stickers = Array.isArray(stickersRes.stickers) ? stickersRes.stickers : [];
      const demoLoops = Array.isArray(soundRes.demoLoops) ? soundRes.demoLoops : [];
      const soundPresets = Array.isArray(soundRes.soundPresets) ? soundRes.soundPresets : [];
      const ambienceAssets = Array.isArray(soundRes.ambienceAssets)
        ? soundRes.ambienceAssets
        : [];

      if (effects.length === 0 || filters.length === 0 || stickers.length === 0) {
        throw new Error('Incomplete online asset payload');
      }

      const videoEffects =
        effectsRes.parametricCatalogVersion || effects.length > 0
          ? generateParametricVideoEffectsCatalog()
          : [];

      setState({
        status: 'ready',
        effects,
        videoEffects,
        filters,
        stickers,
        demoLoops,
        soundPresets,
        ambienceAssets,
      });
      return true;
    } catch {
      if (controller.signal.aborted || !mountedRef.current) {
        return false;
      }
      setState({
        ...EMPTY_ASSETS,
        status: 'error',
      });
      return false;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  useEffect(() => {
    if (!isOnline) {
      abortRef.current?.abort();
      setState({ ...EMPTY_ASSETS, status: 'offline' });
      return;
    }
    void loadOnlinePacks();
  }, [isOnline, loadOnlinePacks]);

  const retryFetchAssets = useCallback(async (): Promise<boolean> => {
    setIsRetrying(true);
    try {
      const ok = await onRetryConnection();
      if (!ok) {
        if (mountedRef.current) {
          setState({ ...EMPTY_ASSETS, status: 'offline' });
        }
        return false;
      }
      return await loadOnlinePacks();
    } finally {
      if (mountedRef.current) {
        setIsRetrying(false);
      }
    }
  }, [loadOnlinePacks, onRetryConnection]);

  const isAvailable = isOnline && state.status === 'ready';
  const isLoading = isRetrying || (isOnline && state.status === 'loading');

  return {
    ...state,
    isAvailable,
    isLoading,
    retryFetchAssets,
  };
}
