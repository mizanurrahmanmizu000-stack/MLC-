import React, { useEffect, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline?: boolean;
  isChecking?: boolean;
  onRetry?: () => void;
  variant?: 'floating' | 'banner';
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline: controlledOnline,
  isChecking = false,
  onRetry,
  variant = 'floating',
}) => {
  const [fallbackOnline, setFallbackOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [dismissedFloating, setDismissedFloating] = useState(false);

  const isOnline = controlledOnline !== undefined ? controlledOnline : fallbackOnline;

  useEffect(() => {
    if (controlledOnline !== undefined) return;
    const handleOnline = () => setFallbackOnline(true);
    const handleOffline = () => setFallbackOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [controlledOnline]);

  useEffect(() => {
    if (isOnline) {
      setDismissedFloating(false);
    }
  }, [isOnline]);

  if (isOnline) return null;

  if (variant === 'banner') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-b border-[#E59A4C]/25 bg-[#181410]"
      >
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#E59A4C]" aria-hidden="true" />
            <p className="text-xs text-[#E8DFD5] truncate">
              <span className="font-semibold text-[#E59A4C]">Offline Mode</span>
              <span aria-hidden="true"> · </span>
              <span>Local editing, auto-save &amp; Trash stay active.</span>
            </p>
          </div>

          {onRetry && (
            <button
              type="button"
              disabled={isChecking}
              onClick={onRetry}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#E59A4C]/35 bg-[#E59A4C]/12 px-2.5 text-[11px] font-semibold text-[#E59A4C] transition-colors hover:bg-[#E59A4C]/20 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3 w-3 ${isChecking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isChecking ? 'Checking…' : 'Retry'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (dismissedFloating) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-14 right-3 z-40 flex max-w-[calc(100vw-24px)] items-center gap-2 rounded-xl border border-[#E59A4C]/40 bg-[#181614]/95 px-3 py-2 text-xs font-medium text-[#F4EFEA] shadow-xl backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#E59A4C]" aria-hidden="true" />
      <span className="truncate">Offline Mode · Local edits active</span>
      {onRetry && (
        <button
          type="button"
          disabled={isChecking}
          onClick={onRetry}
          className="ml-1 flex h-7 shrink-0 items-center gap-1 rounded-md bg-[#E59A4C]/15 px-2 text-[11px] font-semibold text-[#E59A4C] hover:bg-[#E59A4C]/25 disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3 w-3 ${isChecking ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isChecking ? 'Checking' : 'Retry'}</span>
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss offline banner"
        onClick={() => setDismissedFloating(true)}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#9E958B] hover:text-[#F4EFEA]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

interface OfflineRequiredNoticeProps {
  title: string;
  isChecking?: boolean;
  onRetry: () => void;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export const OfflineRequiredNotice: React.FC<OfflineRequiredNoticeProps> = ({
  title,
  isChecking = false,
  onRetry,
  secondaryAction,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[#E59A4C]/30 bg-[#171310] p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E59A4C]/14 text-[#E59A4C]">
          <WifiOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1">
          <h2 className="text-sm font-semibold text-[#F4EFEA]">{title}</h2>
          <p className="text-xs text-[#C7BEB4] leading-relaxed">
            Internet connection required for this feature. Your local projects remain saved.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isChecking}
          onClick={onRetry}
          className="flex h-10 items-center gap-2 rounded-xl bg-[#E59A4C] px-4 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isChecking ? 'Checking connection…' : 'Retry Connection'}</span>
        </button>

        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="flex h-10 items-center rounded-xl border border-white/12 bg-[#1D1916] px-4 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 whitespace-nowrap"
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  );
};

interface OfflineAssetsNoticeProps {
  title?: string;
  isLoading?: boolean;
  onRetry: () => void;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export const OfflineAssetsNotice: React.FC<OfflineAssetsNoticeProps> = ({
  title = 'Online Assets Unavailable',
  isLoading = false,
  onRetry,
  secondaryAction,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-[#E59A4C]/30 bg-[#151210] p-4 space-y-3"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E59A4C]/14 text-[#E59A4C]">
          <WifiOff className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1">
          <h3 className="text-xs font-semibold text-[#F4EFEA]">{title}</h3>
          <p className="text-xs text-[#C7BEB4] leading-relaxed">
            Internet connection required to load effects, filters, or stickers. Local projects and basic editing still work offline.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isLoading}
          onClick={onRetry}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#E59A4C] px-3.5 text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63] disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isLoading ? 'Loading…' : 'Retry'}</span>
        </button>

        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="flex h-9 items-center rounded-lg border border-white/12 bg-[#1D1916] px-3.5 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/55 whitespace-nowrap"
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  );
};

