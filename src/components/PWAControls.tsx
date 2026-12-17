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
        className="flex items-center gap-1.5 bg-black hover:bg-blue-600 border-2 border-white shadow-[2px_2px_0px_0px_#2563eb] px-2.5 py-1 text-xs font-extrabold uppercase text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
      >
        <Download className="w-3.5 h-3.5 text-blue-300" />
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
          className="flex items-center gap-1.5 bg-black hover:bg-blue-600 border-2 border-white shadow-[2px_2px_0px_0px_#2563eb] px-2.5 py-1 text-xs font-extrabold uppercase text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          <Smartphone className="w-3.5 h-3.5 text-blue-300" />
          <span>iOS App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
            <div className="w-full max-w-sm bg-[#070b14] border-2 border-white shadow-[6px_6px_0px_0px_#2563eb] p-6">
              <h3 className="font-display text-lg font-bold uppercase text-white">
                Play Offline on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                1. Tap the <strong className="text-white">Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong className="text-white">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full bg-blue-600 hover:bg-blue-500 border-2 border-white shadow-[3px_3px_0px_0px_#000000] py-2.5 text-sm font-extrabold uppercase text-white transition-colors cursor-pointer"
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
    <div className="flex items-center gap-1.5 text-xs font-medium text-blue-300 whitespace-nowrap shrink-0">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode · Cached</span>
    </div>
  );
}
