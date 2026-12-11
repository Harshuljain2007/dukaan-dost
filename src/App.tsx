import React, { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShopProvider, useShop } from './context/ShopContext';
import { Navbar } from './components/Navbar';
import { OverviewLanding } from './components/OverviewLanding';
import { DailyPlanView } from './components/DailyPlanView';
import { VoiceChatView } from './components/VoiceChatView';
import { StockLedgerView } from './components/StockLedgerView';
import { SplashScreen } from './components/SplashScreen';

function MainShell() {
  const { activeTab, authError, clearAuthError, toastMessage, language } = useShop();
  const [showSplash, setShowSplash] = useState(true);

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8FC] text-[#1F2430] dark:bg-[#11131C] dark:text-[#F2F1F7] transition-colors duration-200">
      <AnimatePresence>
        {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      </AnimatePresence>
      <Navbar />

      {authError && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F5C7BE] dark:border-[#63363E] bg-[#FDEEEB] dark:bg-[#2B1B22] px-4 py-3 text-sm text-[#9F2D3A] dark:text-[#F9A8B4]">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-[#F7DBD5] dark:hover:bg-[#3F2630] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'overview' && <OverviewLanding />}
            {activeTab === 'plan' && <DailyPlanView />}
            {activeTab === 'chat' && <VoiceChatView />}
            {activeTab === 'stock' && <StockLedgerView />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Pastel Footer */}
      <footer className="hidden md:block border-t border-[#E6E2EE] dark:border-[#252A3D] bg-[#FFFFFF] dark:bg-[#151824]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 text-xs text-[#5B6070] dark:text-[#A3A7BC] lg:px-8">
          <span>
            © {new Date().getFullYear()} Dukaan Dost ·{' '}
            {language === 'hi'
              ? 'किराना, डेयरी और बेकरी दुकानों के लिए रोज़ का स्टॉक सहायक'
              : 'Daily stock & expiry action assistant for neighborhood stores'}
          </span>
          <span>
            {language === 'hi'
              ? 'कोई टाइपिंग नहीं · कोई बारकोड नहीं · सीधी कार्य-सूची'
              : 'No typing · No barcodes · Actionable daily plan'}
          </span>
        </div>
      </footer>

      {/* Soft Pastel Toast Confirmation */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-2.5 rounded-2xl border border-[#CBEAD9] dark:border-[#2C5446] bg-[#EBF7F1] dark:bg-[#192B26] px-4 py-3 text-sm font-medium text-[#14533C] dark:text-[#9BE8C7] shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 text-[#2D7A5F] dark:text-[#8CE0BD] shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ShopProvider>
          <MainShell />
        </ShopProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
