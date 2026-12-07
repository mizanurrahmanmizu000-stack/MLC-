import React, { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-10 items-center gap-2 rounded-lg border border-[#E59A4C]/45 bg-[#1C1814] px-3.5 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C] hover:bg-[#251F1A] focus-visible:outline-2 focus-visible:outline-[#E59A4C] whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-10 items-center gap-2 rounded-lg border border-white/12 bg-[#1A1714] px-3.5 text-xs font-medium text-[#F4EFEA] transition-colors hover:border-[#E59A4C]/50 hover:bg-[#24201C] focus-visible:outline-2 focus-visible:outline-[#E59A4C] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#E59A4C]" aria-hidden="true" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-xl border border-white/10 bg-[#181614] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-medium text-[#F4EFEA]"
                >
                  Install MLC
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9E958B] hover:bg-white/8 hover:text-[#F4EFEA]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#C9C0B6]">
                <li>1. Tap the Share button in Safari&apos;s toolbar.</li>
                <li>2. Scroll down and tap Add to Home Screen.</li>
                <li>3. Launch MLC anytime as a standalone studio app.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 h-10 w-full rounded-lg bg-[#E59A4C] text-xs font-semibold text-[#110F0D] transition-colors hover:bg-[#EEAA63]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
