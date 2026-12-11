import React from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShopProvider, useShop } from './context/ShopContext';
import { Navbar } from './components/Navbar';
import { OverviewLanding } from './components/OverviewLanding';
import { DailyPlanView } from './components/DailyPlanView';
import { VoiceChatView } from './components/VoiceChatView';
import { StockLedgerView } from './components/StockLedgerView';

function MainShell() {
  const { activeTab, authError, clearAuthError, toastMessage, language } = useShop();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#090E17] dark:text-slate-100 transition-colors duration-200">
      <Navbar />

      {authError && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer"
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

      {/* Quiet Editorial Footer */}
      <footer className="hidden md:block border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1220]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 text-xs text-slate-500 dark:text-slate-400 lg:px-8">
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

      {/* Subtle Toast Confirmation */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-white px-4 py-3 text-sm font-medium text-white dark:text-slate-900 shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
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
