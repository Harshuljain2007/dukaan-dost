import React, { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShopProvider, useShop } from './context/ShopContext';
import { Navbar } from './components/Navbar';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import { OverviewLanding } from './components/OverviewLanding';
import { DailyPlanView } from './components/DailyPlanView';
import { VoiceChatView } from './components/VoiceChatView';
import { StockLedgerView } from './components/StockLedgerView';
import { SmartBillingView } from './components/SmartBillingView';
import { AIAdvisorView } from './components/AIAdvisorView';
import { UdhaarCRMView } from './components/UdhaarCRMView';
import { SupplierHubView } from './components/SupplierHubView';
import { ShopSimulatorView } from './components/ShopSimulatorView';
import { OfflineIndicator } from './components/PWAControls';
import { SplashScreen } from './components/SplashScreen';

function ModuleFrame({
  breadcrumb,
  title,
  subtitle,
  children,
}: {
  breadcrumb: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="pb-24 md:pb-12">
      <WorkspaceToolbar breadcrumb={breadcrumb} title={title} subtitle={subtitle} />
      <div className="mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-8">{children}</div>
    </div>
  );
}

function MainShell() {
  const { activeTab, authError, clearAuthError, toastMessage, language } = useShop();
  const [showSplash, setShowSplash] = useState(true);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8] text-[#111418] dark:bg-[#0D0F10] dark:text-[#F3F5F7] transition-colors duration-200">
      <AnimatePresence>
        {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      </AnimatePresence>

      <Navbar />

      {/* Main Content Area (Full Width, No Sidebar) */}
      <div className="flex-1 flex flex-col min-w-0">
        {authError && (
          <div className="mx-auto mt-4 w-full max-w-[1380px] px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F04452]/40 bg-[#F04452]/10 px-4 py-3 text-sm text-[#D92D3A] dark:text-[#FCA5A5]">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-[#F04452]/15 cursor-pointer"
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
              {activeTab === 'billing' && (
                <ModuleFrame
                  breadcrumb={language === 'hi' ? 'जल्दी बिल' : 'Quick Bill'}
                  title={language === 'hi' ? 'जल्दी बिल' : 'Quick Bill'}
                  subtitle={
                    language === 'hi'
                      ? 'सामान स्कैन या टैप करके बिल बनाएं और WhatsApp पर भेजें'
                      : 'Scan or tap items to make a bill & share on WhatsApp'
                  }
                >
                  <SmartBillingView />
                </ModuleFrame>
              )}
              {activeTab === 'advisor' && (
                <ModuleFrame
                  breadcrumb={language === 'hi' ? 'स्मार्ट सलाह' : 'Smart Advice'}
                  title={language === 'hi' ? 'स्मार्ट सलाह' : 'Smart Advice'}
                  subtitle={
                    language === 'hi'
                      ? 'तेज़ बिकने वाले आइटम, कम बिक्री और स्टॉक अलर्ट'
                      : 'Top sellers, slow items & stock alerts'
                  }
                >
                  <AIAdvisorView />
                </ModuleFrame>
              )}
              {activeTab === 'crm' && (
                <ModuleFrame
                  breadcrumb={language === 'hi' ? 'उधार खाता' : 'Udhaar Book'}
                  title={language === 'hi' ? 'उधार खाता' : 'Udhaar Book'}
                  subtitle={
                    language === 'hi'
                      ? 'ग्राहकों का उधार लिखें और WhatsApp रिमाइंडर भेजें'
                      : 'Track customer credit & send WhatsApp reminders'
                  }
                >
                  <UdhaarCRMView />
                </ModuleFrame>
              )}
              {activeTab === 'suppliers' && (
                <ModuleFrame
                  breadcrumb={language === 'hi' ? 'सप्लायर ऑर्डर' : 'Suppliers & Orders'}
                  title={language === 'hi' ? 'सप्लायर ऑर्डर' : 'Suppliers & Orders'}
                  subtitle={
                    language === 'hi'
                      ? 'कम स्टॉक के ऑर्डर सीधे WhatsApp पर भेजें'
                      : 'Send low-stock orders directly on WhatsApp'
                  }
                >
                  <SupplierHubView />
                </ModuleFrame>
              )}
              {activeTab === 'simulator' && (
                <ModuleFrame
                  breadcrumb={language === 'hi' ? 'प्रॉफिट टेस्ट' : 'Profit Test'}
                  title={language === 'hi' ? 'प्रॉफिट टेस्ट' : 'Profit Test'}
                  subtitle={
                    language === 'hi'
                      ? 'देखें कि छूट या कीमत बदलने से मुनाफे पर क्या असर होगा'
                      : 'See how a discount or price change affects your profit'
                  }
                >
                  <ShopSimulatorView />
                </ModuleFrame>
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Quiet Single-Line Footer */}
        <footer className="hidden md:block border-t border-[#E2E8F0] dark:border-[#1E2227] bg-[#F4F6F8] dark:bg-[#0D0F10]">
          <div className="mx-auto max-w-[1380px] px-6 py-4 text-xs text-[#64748B] dark:text-[#8E96A4] lg:px-8">
            © {new Date().getFullYear()} Dukaan Dost ·{' '}
            {language === 'hi'
              ? 'भारतीय दुकानों के लिए आसान रोज़ाना साथी'
              : 'Simple daily helper for Indian shops'}
          </div>
        </footer>
      </div>

      {/* Offline & Background Sync Indicator */}
      <OfflineIndicator />

      {/* Crisp Obsidian & Teal Toast Confirmation */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-2.5 rounded-xl border border-[#0097B2]/40 bg-[#14171A] px-4 py-3 text-sm font-medium text-white shadow-2xl"
          >
            <CheckCircle2 className="h-4 w-4 text-[#1DD3B0] shrink-0" />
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
