import { useCallback, useEffect, useRef, useState } from 'react';

interface NetworkInformationLike extends EventTarget {
  effectiveType?: string;
}

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const checkingRef = useRef(false);

  const recheckConnection = useCallback(async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      setLastCheckedAt(Date.now());
      return false;
    }

    if (checkingRef.current) {
      return typeof navigator !== 'undefined' ? navigator.onLine : true;
    }

    checkingRef.current = true;
    setIsChecking(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);

    try {
      const pingUrl = `${window.location.origin}/?_netcheck=${Date.now()}`;
      await fetch(pingUrl, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      setIsOnline(true);
      setLastCheckedAt(Date.now());
      return true;
    } catch {
      const fallbackOnline = false;
      setIsOnline(fallbackOnline);
      setLastCheckedAt(Date.now());
      return fallbackOnline;
    } finally {
      window.clearTimeout(timeoutId);
      checkingRef.current = false;
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void recheckConnection();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLastCheckedAt(Date.now());
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void recheckConnection();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    const navConnection = (
      navigator as Navigator & { connection?: NetworkInformationLike }
    ).connection;
    const handleConnectionChange = () => {
      void recheckConnection();
    };
    navConnection?.addEventListener?.('change', handleConnectionChange);

    // Verify real connectivity once on mount
    void recheckConnection();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      navConnection?.removeEventListener?.('change', handleConnectionChange);
    };
  }, [recheckConnection]);

  return {
    isOnline,
    isChecking,
    lastCheckedAt,
    recheckConnection,
  };
}
