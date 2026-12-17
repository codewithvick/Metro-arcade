import {Download, Smartphone, WifiOff} from 'lucide-react';
import {useState} from 'react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex items-center gap-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-black shadow-[2px_2px_0px_0px_#facc15] px-2.5 py-1 text-xs font-extrabold uppercase text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
      >
        <Download className="w-3.5 h-3.5 text-black" />
        <span className="hidden md:inline">Install App</span>
        <span className="md:hidden">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 bg-emerald-400 hover:bg-emerald-300 border-2 border-black shadow-[2px_2px_0px_0px_#facc15] px-2.5 py-1 text-xs font-extrabold uppercase text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          <Smartphone className="w-3.5 h-3.5 text-black" />
          <span>iOS App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
            <div className="w-full max-w-sm bg-[#130d24] border-2 border-violet-400 shadow-[6px_6px_0px_0px_#facc15] p-6">
              <h3 className="font-display text-lg font-bold uppercase text-white">
                Play Offline on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                1. Tap the <strong className="text-amber-300">Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong className="text-emerald-300">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full bg-emerald-400 hover:bg-emerald-300 border-2 border-black shadow-[3px_3px_0px_0px_#facc15] py-2.5 text-sm font-extrabold uppercase text-black transition-colors cursor-pointer"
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
}

export function OfflineStatusNotice() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300 whitespace-nowrap shrink-0">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode · Cached</span>
    </div>
  );
}
