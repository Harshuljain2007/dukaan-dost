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
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#14171A] dark:bg-[#0D0E10] dark:text-[#F3F4F6] transition-colors duration-200">
      <AnimatePresence>
        {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      </AnimatePresence>

      <Navbar />

      {/* Main Content Area offset for Desktop 88px Vertical Rail */}
      <div className="flex-1 flex flex-col md:pl-[88px] min-w-0">
        {authError && (
          <div className="mx-auto mt-4 w-full max-w-[1380px] px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FCA5A5] dark:border-[#5C262C] bg-[#FEF2F2] dark:bg-[#241416] px-4 py-3 text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-[#FEE2E2] dark:hover:bg-[#3A1B1F] cursor-pointer"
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
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && <OverviewLanding />}
              {activeTab === 'plan' && <DailyPlanView />}
              {activeTab === 'chat' && <VoiceChatView />}
              {activeTab === 'stock' && <StockLedgerView />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Quiet Obsidian Footer */}
        <footer className="hidden md:block border-t border-[#E2E5EA] dark:border-[#1E2126] bg-white dark:bg-[#0D0E10]">
          <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-6 py-4 text-xs text-[#6B7280] dark:text-[#6E7582] lg:px-8">
            <span>
              © {new Date().getFullYear()} Dukaan Dost ·{' '}
              {language === 'hi'
                ? 'किराना, डेयरी और बेकरी के लिए स्मार्ट स्टॉक और एक्सपायरी ट्रैकिंग'
                : 'Smart stock & expiry tracking for local kirana, dairy & medical stores'}
            </span>
            <span>
              {language === 'hi'
                ? 'हिंदी वॉइस · बिल OCR · ₹ INR हिसाब'
                : 'Hindi Voice · Bill OCR · ₹ INR Ledger'}
            </span>
          </div>
        </footer>
      </div>

      {/* Crisp Dark/Cyan Toast Confirmation */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-2.5 rounded-xl border border-[#0097B2]/40 bg-white dark:bg-[#191B1E] px-4 py-3 text-sm font-medium text-[#14171A] dark:text-white shadow-2xl"
          >
            <CheckCircle2 className="h-4 w-4 text-[#2AD4A5] shrink-0" />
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
