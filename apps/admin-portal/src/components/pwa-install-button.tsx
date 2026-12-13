'use client';

import * as React from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaInstallButtonProps {
  appName?: string;
  variant?: 'marketplace' | 'portal';
}

export function PwaInstallButton({
  appName = 'BuyBabu Super Admin',
  variant = 'portal',
}: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [showInstructions, setShowInstructions] = React.useState(false);
  const [isIos, setIsIos] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const checkStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    setIsStandalone(checkStandalone);

    setIsIos(/iPad|iPhone|iPod/.test(window.navigator.userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowInstructions(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isStandalone) {
    return null;
  }

  const handleClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
        return;
      } catch {
        // Fallback to manual instructions if prompt fails
      }
    }
    setShowInstructions(true);
  };

  const buttonClasses =
    variant === 'marketplace'
      ? 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-white text-[11px] sm:text-xs font-bold shadow-sm transition-all active:scale-95 whitespace-nowrap'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary/40 hover:bg-secondary/70 border border-border/80 text-foreground text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={`Install ${appName} App`}
        className={buttonClasses}
      >
        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showInstructions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Install ${appName}`}
          onClick={() => setShowInstructions(false)}
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-card text-foreground border border-border shadow-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Install {appName}</h3>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                aria-label="Close install instructions"
                className="w-7 h-7 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground"
              >
                ✕
              </button>
            </div>
            {isIos ? (
              <ol className="text-xs text-muted-foreground space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong className="text-foreground">Share</strong> button in your Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-foreground">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-muted-foreground space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Click the <strong className="text-foreground">Install</strong> icon in your browser&apos;s address bar.
                </li>
                <li>
                  Or open your browser menu (⋮ / ⋯) and choose <strong className="text-foreground">Install {appName}</strong>.
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="w-full py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
