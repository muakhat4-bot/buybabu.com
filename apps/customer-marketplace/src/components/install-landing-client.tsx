'use client';

import * as React from 'react';
import Link from 'next/link';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type DevicePlatform = 'android' | 'ios' | 'desktop';

const INSTALL_URL = 'https://buybabu.com/install';

export function InstallLandingClient() {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [isInstalled, setIsInstalled] = React.useState(false);
  const [platform, setPlatform] = React.useState<DevicePlatform>('desktop');
  const [isInAppBrowser, setIsInAppBrowser] = React.useState(false);
  const [installStatus, setInstallStatus] = React.useState<'idle' | 'prompting' | 'dismissed'>('idle');
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const ua = window.navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) {
      setPlatform('ios');
    } else if (/Android/i.test(ua)) {
      setPlatform('android');
    } else {
      setPlatform('desktop');
    }

    setIsInAppBrowser(/WhatsApp|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua));

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setInstallStatus('prompting');
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsInstalled(true);
      } else {
        setInstallStatus('dismissed');
      }
    } catch {
      setInstallStatus('idle');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard permission is unavailable
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#F97316] via-[#ea580c] to-[#c2410c] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden text-neutral-900">
        {/* Header / Branding */}
        <div className="bg-[#F97316] px-6 pt-8 pb-6 flex flex-col items-center text-center text-white">
          <div className="w-20 h-20 rounded-2xl shadow-lg overflow-hidden border-2 border-white/40 mb-4 bg-[#F97316]">
            <img
              src="/icon-192.png"
              alt="BuyBabu App Icon"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Get the BuyBabu App</h1>
          <p className="mt-1.5 text-sm text-white/95 font-medium">
            One tap to add BuyBabu to your home screen or desktop
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {isStandalone || isInstalled ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                BuyBabu is already installed!
              </div>
              <p className="text-xs text-emerald-700">
                Launch BuyBabu anytime from your home screen or desktop.
              </p>
              <Link
                href="/"
                className="inline-flex w-full items-center justify-center rounded-xl bg-[#F97316] hover:bg-[#ea580c] text-white font-bold py-3 px-4 transition-colors"
              >
                Open BuyBabu
              </Link>
            </div>
          ) : (
            <>
              {deferredPrompt ? (
                <div className="space-y-3 text-center">
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    disabled={installStatus === 'prompting'}
                    className="w-full rounded-xl bg-[#F97316] hover:bg-[#ea580c] active:scale-[0.99] text-white font-bold text-base py-3.5 px-5 shadow-lg shadow-orange-500/30 transition-all cursor-pointer disabled:opacity-70"
                  >
                    {installStatus === 'prompting'
                      ? 'Opening Install Prompt...'
                      : 'Install BuyBabu App'}
                  </button>
                  {installStatus === 'dismissed' && (
                    <p className="text-xs text-neutral-500">
                      Install was dismissed. Tap the button above anytime to install.
                    </p>
                  )}
                </div>
              ) : platform === 'ios' ? (
                <div className="rounded-2xl bg-orange-50 border border-orange-200 p-4 space-y-3">
                  <p className="text-sm font-bold text-neutral-900">
                    Install on iPhone / iPad (Safari):
                  </p>
                  <ol className="text-xs text-neutral-700 space-y-2 list-decimal list-inside">
                    <li>
                      Tap the <strong>Share</strong> icon (square with arrow up) in Safari.
                    </li>
                    <li>
                      Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                    </li>
                    <li>
                      Tap <strong>&ldquo;Add&rdquo;</strong> — the BuyBabu icon appears on your home screen.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-2xl bg-orange-50 border border-orange-200 p-4 space-y-2">
                  {platform === 'android' ? (
                    <>
                      <p className="text-sm font-bold text-neutral-900">Install on Android:</p>
                      <p className="text-xs text-neutral-700">
                        Tap the browser menu <strong>(&#8942;)</strong> and choose{' '}
                        <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-bold text-neutral-900">Install on Desktop:</p>
                      <p className="text-xs text-neutral-700">
                        Click the <strong>Install App</strong> icon on the right side of your browser&apos;s address bar.
                      </p>
                    </>
                  )}
                </div>
              )}

              {isInAppBrowser && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                  <strong>Tip:</strong> Tap <strong>&#8942; (menu) &rarr; Open in Chrome</strong> to install the app icon.
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <Link
                  href="/"
                  className="inline-flex w-full items-center justify-center rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-800 font-semibold text-sm py-2.5 px-4 transition-colors"
                >
                  Continue to Website
                </Link>
              </div>
            </>
          )}

          {/* Shareable Link Utility */}
          <div className="pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
            <span className="text-xs text-neutral-500 truncate">{INSTALL_URL}</span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="shrink-0 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold text-xs px-3 py-1.5 transition-colors cursor-pointer"
            >
              {copied ? 'Copied!' : 'Copy Install Link'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
