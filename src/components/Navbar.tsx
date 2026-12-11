import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  Cloud,
  Globe,
  HelpCircle,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  Package,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { ActiveTab, useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { AnimatedTooltip, MagneticButton } from './MotionPrimitives';

export const Navbar: React.FC = () => {
  const {
    user,
    profile,
    isDemoMode,
    language,
    setLanguage,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    dayOffset,
    setDayOffset,
    dailyActions,
    loginWithGoogle,
    logout,
    updateShopName,
  } = useShop();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingShop, setEditingShop] = useState(false);
  const [shopNameDraft, setShopNameDraft] = useState('');

  const copy = t(language);
  const urgentCount = dailyActions.filter((a) => a.urgency === 'urgent').length;

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'plan',
      label: language === 'hi' ? 'डैशबोर्ड' : 'Dashboard',
      icon: LayoutGrid,
    },
    {
      id: 'stock',
      label: language === 'hi' ? 'स्टॉक रजिस्टर' : 'Stock Ledger',
      icon: Package,
    },
    {
      id: 'chat',
      label: language === 'hi' ? 'वॉइस व बिल' : 'Voice & Bill',
      icon: Mic,
    },
    {
      id: 'overview',
      label: language === 'hi' ? 'परिचय / होम' : 'Overview',
      icon: Home,
    },
  ];

  const handleOpenEditShop = () => {
    setShopNameDraft(profile?.shopName || '');
    setEditingShop(true);
  };

  const handleSaveShopName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopNameDraft.trim()) return;
    await updateShopName(shopNameDraft);
    setEditingShop(false);
  };

  return (
    <>
      {/* Desktop Left Jet-Black Sidebar (#060606) matching Promage Reference */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden md:flex fixed inset-y-0 left-0 z-30 w-[228px] flex-col justify-between bg-[#060606] text-white px-5 py-6 select-none border-r border-white/5"
      >
        <div className="flex flex-col gap-6">
          {/* Top Brand Lockup: Coral Orange Emblem + Crisp White Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className="group flex items-center gap-2.5 text-left focus-visible:outline-none cursor-pointer"
          >
            <motion.span
              whileHover={{ rotate: 18, scale: 1.08 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E65F2B] text-white shadow-md shadow-[#E65F2B]/30 shrink-0"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="2.6" />
                <path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </motion.span>
            <span className="font-display text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
              {copy.brand}
            </span>
          </button>

          {/* Primary Action White Pill CTA with Orange Circular '+' Badge */}
          <MagneticButton
            strength={0.18}
            onClick={() => setActiveTab('chat')}
            className="group flex w-full items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-4 text-left text-[13px] font-semibold text-[#060606] shadow-md hover:bg-[#FFF7F3] hover:shadow-[0_0_20px_rgba(230,95,43,0.32)] transition-all cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E65F2B] text-white shrink-0 transition-transform duration-200 group-hover:rotate-90">
              <Plus className="h-4 w-4 stroke-[2.5]" />
            </span>
            <span className="leading-tight whitespace-nowrap truncate">
              {language === 'hi' ? 'स्टॉक / वॉइस जोड़ें' : 'Add stock / voice'}
            </span>
          </MagneticButton>

          {/* Vertical Navigation Stack with White Active Pill & Coral Text */}
          <nav className="flex flex-col gap-1.5 mt-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`group relative flex w-full items-center justify-between rounded-full px-3.5 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#E65F2B] font-semibold'
                      : 'text-[#CFCAC6] hover:text-white hover:bg-white/6'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="promage-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3 whitespace-nowrap">
                    <motion.span
                      className="inline-flex"
                      whileHover={{ scale: 1.12, rotate: isActive ? 0 : -8 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                    >
                      <Icon className="h-[17px] w-[17px]" />
                    </motion.span>
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'plan' && urgentCount > 0 && (
                    <span
                      className={`relative z-10 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold tabular-nums ${
                        isActive
                          ? 'bg-[#E65F2B]/14 text-[#E65F2B]'
                          : 'bg-[#E65F2B] text-white'
                      }`}
                    >
                      {urgentCount}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Settings Trigger in Nav Stack */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="group flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-[13px] font-medium text-[#CFCAC6] hover:text-white hover:bg-white/6 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="h-[17px] w-[17px] transition-transform duration-300 group-hover:rotate-45" />
              <span>{language === 'hi' ? 'दुकान सेटिंग्स' : 'Menu settings'}</span>
            </button>
          </nav>
        </div>

        {/* Bottom Utility Row: Signature Coral '?' Help Circle + Auth Action */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <AnimatedTooltip
            label={language === 'hi' ? 'परिचय और सहायता' : 'Guide & Quick Help'}
            side="right"
          >
            <MagneticButton
              strength={0.28}
              onClick={() => setActiveTab('overview')}
              aria-label="Open guide and help"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E65F2B] text-white shadow-lg shadow-[#E65F2B]/30 hover:bg-[#D55220] transition-colors cursor-pointer"
            >
              <HelpCircle className="h-5 w-5" />
            </MagneticButton>
          </AnimatedTooltip>

          {user ? (
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-[#BDB6B1] hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{language === 'hi' ? 'लॉगआउट' : 'Logout'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={loginWithGoogle}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/16 transition-colors cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5 text-[#E65F2B]" />
              <span>{language === 'hi' ? 'साइन इन' : 'Sign in'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Top Header (<= 56px) */}
      <header className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between bg-[#060606] text-white px-4 border-b border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-white cursor-pointer"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E65F2B] text-xs font-bold text-white">
            DD
          </span>
          <span>{copy.brand}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            className="rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
          >
            {language === 'en' ? 'हिन्दी' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu and settings"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#DFD1C8] dark:border-[#241F1B] bg-[#F7F1EC]/95 dark:bg-[#171412]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'plan'
                ? 'text-[#E65F2B] font-semibold'
                : 'text-[#6B5E55] dark:text-[#A3968D]'
            }`}
          >
            <CalendarCheck2 className="h-5 w-5" />
            <span className="text-[11px] whitespace-nowrap">
              {language === 'hi' ? 'डैशबोर्ड' : 'Dashboard'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'text-[#E65F2B] font-semibold'
                : 'text-[#6B5E55] dark:text-[#A3968D]'
            }`}
          >
            <Mic className="h-5 w-5" />
            <span className="text-[11px] whitespace-nowrap">
              {language === 'hi' ? 'वॉइस' : 'Voice'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'stock'
                ? 'text-[#E65F2B] font-semibold'
                : 'text-[#6B5E55] dark:text-[#A3968D]'
            }`}
          >
            <Package className="h-5 w-5" />
            <span className="text-[11px] whitespace-nowrap">
              {language === 'hi' ? 'स्टॉक' : 'Stock'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              drawerOpen
                ? 'text-[#E65F2B] font-semibold'
                : 'text-[#6B5E55] dark:text-[#A3968D]'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span className="text-[11px] whitespace-nowrap">
              {language === 'hi' ? 'सेटिंग्स' : 'Settings'}
            </span>
          </button>
        </div>
      </nav>

      {/* Responsive Settings & Account Slide-over Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-full md:w-[380px] max-h-[88vh] md:max-h-full overflow-y-auto rounded-t-3xl md:rounded-none md:border-l border-[#DFD1C8] dark:border-[#2B2520] bg-[#F7F1EC] dark:bg-[#191614] p-6 pb-8 shadow-2xl"
            >
              <div className="md:hidden mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#CFC0B6] dark:bg-[#3A332D]" />

              <div className="flex items-center justify-between pb-4 border-b border-[#E4D7CE] dark:border-[#2B2520]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#060606] dark:text-[#F5EFEA]">
                    {language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings'}
                  </h2>
                  <p className="text-xs text-[#6B5E55] dark:text-[#9A8E85] mt-0.5">
                    {isDemoMode ? copy.demoSandbox : copy.cloudSynced}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close settings"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white dark:bg-[#24201C] text-[#6B5E55] hover:text-[#060606] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                {/* Account Block */}
                <div className="rounded-2xl border border-white/80 dark:border-[#2B2520] bg-white/85 dark:bg-[#211D1A] p-4">
                  {user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={profile?.ownerName || 'Owner'}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-full object-cover border border-[#E4D7CE]"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E65F2B]/15 text-[#E65F2B] font-semibold">
                            {(profile?.ownerName || 'D')[0]}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#060606] dark:text-white truncate">
                            {profile?.shopName || 'My Kirana Store'}
                          </p>
                          <p className="text-xs text-[#6B5E55] dark:text-[#9A8E85] truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      {editingShop ? (
                        <form onSubmit={handleSaveShopName} className="flex gap-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={shopNameDraft}
                            onChange={(e) => setShopNameDraft(e.target.value)}
                            placeholder="Shop name"
                            className="flex-1 rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-[#F7F1EC] dark:bg-[#161311] px-3 py-2 text-sm text-[#060606] dark:text-white"
                          />
                          <button
                            type="submit"
                            className="rounded-xl bg-[#E65F2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D55220] cursor-pointer"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={handleOpenEditShop}
                            className="text-xs font-semibold text-[#E65F2B] hover:underline cursor-pointer"
                          >
                            {language === 'hi' ? 'दुकान का नाम बदलें' : 'Rename shop'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await logout();
                              setDrawerOpen(false);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5E55] hover:text-[#EE201C] cursor-pointer"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>{copy.signOut}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <Cloud className="h-5 w-5 text-[#E65F2B] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold text-[#060606] dark:text-white">
                            {language === 'hi' ? 'क्लाउड में डेटा सुरक्षित रखें' : 'Sync your shop in real time'}
                          </p>
                          <p className="text-xs text-[#6B5E55] dark:text-[#9A8E85] mt-1">
                            {copy.saveToCloud}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await loginWithGoogle();
                          setDrawerOpen(false);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#E65F2B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#D55220] transition-colors cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>{language === 'hi' ? 'Google से साइन इन करें' : 'Continue with Google'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Theme Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-[#E4D7CE] dark:border-[#2B2520]">
                  <div className="flex items-center gap-3">
                    {theme === 'dark' ? (
                      <Moon className="h-4 w-4 text-[#F0C274]" />
                    ) : (
                      <Sun className="h-4 w-4 text-[#E65F2B]" />
                    )}
                    <span className="text-sm font-medium text-[#060606] dark:text-[#F5EFEA]">
                      {language === 'hi' ? 'थीम' : 'Theme'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-[#EBDFD7] dark:bg-[#24201C] p-1">
                    <button
                      type="button"
                      onClick={() => theme === 'dark' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white text-[#E65F2B] shadow-xs'
                          : 'text-[#9A8E85] hover:text-white'
                      }`}
                    >
                      Sand
                    </button>
                    <button
                      type="button"
                      onClick={() => theme === 'light' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#E65F2B] text-white shadow-xs'
                          : 'text-[#6B5E55] hover:text-[#060606]'
                      }`}
                    >
                      Dark
                    </button>
                  </div>
                </div>

                {/* Language Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-[#E4D7CE] dark:border-[#2B2520]">
                  <div className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-[#6B5E55] dark:text-[#9A8E85]" />
                    <span className="text-sm font-medium text-[#060606] dark:text-[#F5EFEA]">
                      {language === 'hi' ? 'भाषा' : 'Language'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-[#EBDFD7] dark:bg-[#24201C] p-1">
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        language === 'en'
                          ? 'bg-white dark:bg-[#E65F2B] text-[#E65F2B] dark:text-white shadow-xs'
                          : 'text-[#6B5E55] dark:text-[#9A8E85]'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('hi')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        language === 'hi'
                          ? 'bg-white dark:bg-[#E65F2B] text-[#E65F2B] dark:text-white shadow-xs'
                          : 'text-[#6B5E55] dark:text-[#9A8E85]'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>

                {/* Demo Time-Travel Simulator */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#060606] dark:text-[#F5EFEA]">
                      {language === 'hi' ? 'तारीख आगे बढ़ाएं (डेमो)' : 'Simulate Expiry Date'}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#E65F2B] tabular-nums">
                      {dayOffset === 0 ? 'Today' : `+${dayOffset} days`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#EBDFD7] dark:bg-[#24201C] p-1">
                    {[0, 2, 4, 7].map((offset) => (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setDayOffset(offset)}
                        className={`py-2 text-xs font-semibold rounded-xl transition-colors tabular-nums cursor-pointer ${
                          dayOffset === offset
                            ? 'bg-white dark:bg-[#E65F2B] text-[#E65F2B] dark:text-white shadow-xs'
                            : 'text-[#6B5E55] dark:text-[#9A8E85] hover:text-[#060606] dark:hover:text-white'
                        }`}
                      >
                        {offset === 0 ? 'Today' : `+${offset}d`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Mobile Overview Link */}
                <div className="md:hidden pt-2 border-t border-[#E4D7CE] dark:border-[#2B2520]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('overview');
                      setDrawerOpen(false);
                    }}
                    className="w-full text-left py-2.5 text-sm font-medium text-[#060606] dark:text-[#F5EFEA] hover:text-[#E65F2B] cursor-pointer"
                  >
                    {copy.navOverview}
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
