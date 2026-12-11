import React, { useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useShop } from '../context/ShopContext';
import { MagneticButton } from './MotionPrimitives';

export const PWAInstallButton: React.FC = () => {
  const { canInstall, isInstalled, isIOS, installApp } = usePWAInstall();
  const { language, showToast } = useShop();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled || (!canInstall && !isIOS)) return null;

  const handleClick = async () => {
    if (canInstall) {
      const ok = await installApp();
      if (ok) {
        showToast(language === 'hi' ? 'Dukaan Dost ऐप इंस्टॉल हो गया!' : 'Dukaan Dost installed on your device!');
      }
    } else if (isIOS) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <MagneticButton
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#0097B2]/40 bg-[#0097B2]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:bg-[#0097B2]/20 transition-colors cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{language === 'hi' ? 'ऐप इंस्टॉल करें' : 'Install App'}</span>
      </MagneticButton>

      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'iPhone पर इंस्टॉल करें' : 'Install on iPhone / iPad'}
              </h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-[#9AA3AE] leading-relaxed">
              {language === 'hi'
                ? 'Safari में नीचे Share आइकन पर टैप करें और "Add to Home Screen" चुनें ताकि Dukaan Dost ऑफ़लाइन भी चल सके।'
                : 'Tap the Share icon in Safari and select "Add to Home Screen" to use Dukaan Dost offline like a native app.'}
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-[#1B1F24] p-3 text-xs text-slate-700 dark:text-[#D5DBE3]">
              <Share className="h-4 w-4 text-[#0097B2] shrink-0" />
              <span>Share → Add to Home Screen</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { isOnline, offlineQueue, syncOfflineQueue, language } = useShop();
  const [syncing, setSyncing] = useState(false);

  if (isOnline && offlineQueue.length === 0) return null;

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncOfflineQueue();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl border border-[#E9C846]/40 bg-[#15181C]/95 px-4 py-2.5 text-xs font-medium text-white shadow-2xl backdrop-blur-md">
      {!isOnline ? (
        <>
          <WifiOff className="h-4 w-4 text-[#E9C846] shrink-0" />
          <span>
            {language === 'hi'
              ? `ऑफ़लाइन मोड सक्रिय${offlineQueue.length > 0 ? ` · ${offlineQueue.length} एंट्री कतार में` : ''}`
              : `Offline Mode active${offlineQueue.length > 0 ? ` · ${offlineQueue.length} queued` : ''}`}
          </span>
        </>
      ) : (
        <>
          <RefreshCw className={`h-4 w-4 text-[#1DD3B0] shrink-0 ${syncing ? 'animate-spin' : ''}`} />
          <span>
            {language === 'hi'
              ? `${offlineQueue.length} ऑफ़लाइन एंट्री सिंक के लिए तैयार`
              : `${offlineQueue.length} offline entry(s) ready to sync`}
          </span>
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="rounded-lg bg-[#0097B2] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#00829A] transition-colors cursor-pointer"
          >
            {syncing ? 'Syncing…' : language === 'hi' ? 'सिंक करें' : 'Sync Now'}
          </button>
        </>
      )}
    </div>
  );
};
