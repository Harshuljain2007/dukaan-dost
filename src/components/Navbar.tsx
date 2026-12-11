import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  Cloud,
  Globe,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  Package,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { ActiveTab, useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { AnimatedTooltip } from './MotionPrimitives';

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

  const railItems: {
    id: ActiveTab;
    label: string;
    tooltip: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'overview',
      label: language === 'hi' ? 'होम' : 'Home',
      tooltip: language === 'hi' ? 'Dukaan Dost परिचय' : 'Overview & Guide',
      icon: Home,
    },
    {
      id: 'plan',
      label: language === 'hi' ? 'डैशबोर्ड' : 'Tracking',
      tooltip: language === 'hi' ? 'स्टॉक व एक्सपायरी डैशबोर्ड' : 'Inventory & Expiry Dashboard',
      icon: LayoutGrid,
    },
    {
      id: 'chat',
      label: language === 'hi' ? 'वॉइस' : 'Voice',
      tooltip: language === 'hi' ? 'हिंदी वॉइस व बिल स्कैनर' : 'Hindi Voice & Bill OCR',
      icon: Mic,
    },
    {
      id: 'stock',
      label: language === 'hi' ? 'स्टॉक' : 'Stock',
      tooltip: language === 'hi' ? 'पूरा स्टॉक रजिस्टर' : 'Full Stock Ledger',
      icon: Package,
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
      {/* Desktop Left Vertical Obsidian Icon Rail (Interactive Animated Nav + Tooltips) */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden md:flex fixed inset-y-0 left-0 z-30 w-[88px] flex-col items-center justify-between border-r border-[#E2E5EA] dark:border-[#24272C] bg-white dark:bg-[#191B1E] py-5 select-none"
      >
        <div className="flex flex-col items-center w-full gap-6">
          {/* Crisp Animated Monogram Brand Mark */}
          <AnimatedTooltip label="Dukaan Dost · Dashboard" side="right">
            <motion.button
              type="button"
              whileHover={{ scale: 1.08, rotate: -3 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              onClick={() => setActiveTab('plan')}
              className="group relative flex h-11 w-11 items-center justify-center rounded-xl text-[#14171A] dark:text-white hover:bg-[#F3F4F6] dark:hover:bg-[#23262B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0097B2] cursor-pointer"
            >
              <span className="font-display text-xl font-bold tracking-tight">DD</span>
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#0097B2]"
              />
            </motion.button>
          </AnimatedTooltip>

          {/* Vertical Icon + Label Nav Stack with Shared Spring Active Pill */}
          <nav className="flex flex-col items-center w-full gap-3 px-2">
            {railItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <AnimatedTooltip key={item.id} label={item.tooltip} side="right">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setActiveTab(item.id)}
                    className="group relative flex w-16 flex-col items-center gap-1.5 py-1 focus-visible:outline-none cursor-pointer"
                  >
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-150 ${
                        isActive
                          ? 'text-white'
                          : 'text-[#6B7280] dark:text-[#8E95A2] hover:bg-[#F3F4F6] dark:hover:bg-[#23262B] hover:text-[#14171A] dark:hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="rail-active-tile"
                          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                          className="absolute inset-0 rounded-xl bg-[#0097B2] shadow-lg shadow-[#0097B2]/35"
                        />
                      )}
                      <motion.span
                        className="relative z-10 inline-flex"
                        whileHover={{ rotate: isActive ? 0 : -8, scale: 1.12 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                      >
                        <Icon className="h-5 w-5" />
                      </motion.span>
                      {item.id === 'plan' && urgentCount > 0 && !isActive && (
                        <span className="absolute -top-1 -right-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                          {urgentCount}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'text-[#14171A] dark:text-white font-semibold'
                          : 'text-[#6B7280] dark:text-[#8E95A2] group-hover:text-[#14171A] dark:group-hover:text-[#D1D5DB]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </motion.button>
                </AnimatedTooltip>
              );
            })}

            {/* Settings Drawer Trigger */}
            <AnimatedTooltip label={language === 'hi' ? 'दुकान सेटिंग्स और थीम' : 'Shop Settings & Theme'} side="right">
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setDrawerOpen(true)}
                className="group flex w-16 flex-col items-center gap-1.5 py-1 focus-visible:outline-none cursor-pointer"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B7280] dark:text-[#8E95A2] hover:bg-[#F3F4F6] dark:hover:bg-[#23262B] hover:text-[#14171A] dark:hover:text-white transition-colors">
                  <motion.span
                    className="inline-flex"
                    whileHover={{ rotate: 65 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                  >
                    <Settings className="h-5 w-5" />
                  </motion.span>
                </div>
                <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#8E95A2] group-hover:text-[#14171A] dark:group-hover:text-[#D1D5DB] whitespace-nowrap">
                  {language === 'hi' ? 'सेटिंग्स' : 'Settings'}
                </span>
              </motion.button>
            </AnimatedTooltip>
          </nav>
        </div>

        {/* Bottom Auth Action */}
        <div className="w-full flex justify-center px-2">
          {user ? (
            <AnimatedTooltip label="Sign Out" side="right">
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={logout}
                className="group flex w-16 flex-col items-center gap-1.5 py-1 cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6B7280] dark:text-[#8E95A2] hover:bg-[#FEE2E2] dark:hover:bg-[#2D1B1E] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors">
                  <LogOut className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#8E95A2] whitespace-nowrap">
                  {language === 'hi' ? 'लॉगआउट' : 'Logout'}
                </span>
              </motion.button>
            </AnimatedTooltip>
          ) : (
            <AnimatedTooltip label="Sign In with Google" side="right">
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={loginWithGoogle}
                className="group flex w-16 flex-col items-center gap-1.5 py-1 cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6B7280] dark:text-[#8E95A2] hover:bg-[#0097B2]/15 hover:text-[#0097B2] dark:hover:text-[#38BDF8] transition-colors">
                  <LogIn className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#8E95A2] whitespace-nowrap">
                  {language === 'hi' ? 'साइन इन' : 'Sign In'}
                </span>
              </motion.button>
            </AnimatedTooltip>
          )}
        </div>
      </aside>

      {/* Mobile Compact Top Header (<= 56px) */}
      <header className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E2E5EA] dark:border-[#24272C] bg-white/92 dark:bg-[#141619]/92 backdrop-blur-md px-4">
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-[#14171A] dark:text-white cursor-pointer"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0097B2] text-xs font-bold text-white">
            DD
          </span>
          <span>{copy.brand}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            className="rounded-lg border border-[#D8DCE2] dark:border-[#2B2F36] bg-[#F4F5F7] dark:bg-[#1E2125] px-2.5 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] cursor-pointer"
          >
            {language === 'en' ? 'हिन्दी' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu and settings"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#23262B] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2E5EA] dark:border-[#24272C] bg-white/95 dark:bg-[#16181B]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'plan'
                ? 'text-[#0097B2]'
                : 'text-[#6B7280] dark:text-[#8E95A2]'
            }`}
          >
            <CalendarCheck2 className="h-5 w-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {language === 'hi' ? 'डैशबोर्ड' : 'Tracking'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'text-[#0097B2]'
                : 'text-[#6B7280] dark:text-[#8E95A2]'
            }`}
          >
            <Mic className="h-5 w-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {language === 'hi' ? 'वॉइस' : 'Voice'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'stock'
                ? 'text-[#0097B2]'
                : 'text-[#6B7280] dark:text-[#8E95A2]'
            }`}
          >
            <Package className="h-5 w-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">
              {language === 'hi' ? 'स्टॉक' : 'Stock'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              drawerOpen
                ? 'text-[#0097B2]'
                : 'text-[#6B7280] dark:text-[#8E95A2]'
            }`}
          >
            <Settings className="h-5 w-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">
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
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-full md:w-[380px] max-h-[88vh] md:max-h-full overflow-y-auto rounded-t-3xl md:rounded-none md:border-l border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-6 pb-8 shadow-2xl"
            >
              <div className="md:hidden mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#D1D5DB] dark:bg-[#343840]" />

              <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB] dark:border-[#26292F]">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#14171A] dark:text-white">
                    {language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings'}
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-0.5">
                    {isDemoMode ? copy.demoSandbox : copy.cloudSynced}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close settings"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#F3F4F6] dark:hover:bg-[#23262B] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                {/* Account Block */}
                <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#141619] p-4">
                  {user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={profile?.ownerName || 'Owner'}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-full object-cover border border-[#2B2F36]"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0097B2]/20 text-[#0097B2] font-semibold">
                            {(profile?.ownerName || 'D')[0]}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#14171A] dark:text-white truncate">
                            {profile?.shopName || 'My Kirana Store'}
                          </p>
                          <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] truncate">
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
                            className="flex-1 rounded-xl border border-[#D1D5DB] dark:border-[#2F333B] bg-white dark:bg-[#1E2125] px-3 py-2 text-sm text-[#14171A] dark:text-white"
                          />
                          <button
                            type="submit"
                            className="rounded-xl bg-[#0097B2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={handleOpenEditShop}
                            className="text-xs font-semibold text-[#0097B2] hover:underline cursor-pointer"
                          >
                            {language === 'hi' ? 'दुकान का नाम बदलें' : 'Rename shop'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await logout();
                              setDrawerOpen(false);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] dark:text-[#8E95A2] hover:text-[#EF4444] cursor-pointer"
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
                        <Cloud className="h-5 w-5 text-[#0097B2] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold text-[#14171A] dark:text-white">
                            {language === 'hi' ? 'क्लाउड में डेटा सुरक्षित रखें' : 'Sync your shop in real time'}
                          </p>
                          <p className="text-xs text-[#6B7280] dark:text-[#8E95A2] mt-1">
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
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#00829A] transition-colors cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>{language === 'hi' ? 'Google से साइन इन करें' : 'Continue with Google'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Appearance (Obsidian Dark / Light) */}
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB] dark:border-[#26292F]">
                  <div className="flex items-center gap-3">
                    {theme === 'dark' ? (
                      <Moon className="h-4 w-4 text-[#C8E051]" />
                    ) : (
                      <Sun className="h-4 w-4 text-[#D97706]" />
                    )}
                    <span className="text-sm font-medium text-[#14171A] dark:text-[#E5E7EB]">
                      {language === 'hi' ? 'थीम' : 'Theme'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-[#F3F4F6] dark:bg-[#141619] border border-[#E5E7EB] dark:border-[#26292F] p-1">
                    <button
                      type="button"
                      onClick={() => theme === 'dark' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white text-[#14171A] shadow-xs'
                          : 'text-[#8E95A2] hover:text-white'
                      }`}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => theme === 'light' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#0097B2] text-white shadow-xs'
                          : 'text-[#6B7280] hover:text-[#14171A]'
                      }`}
                    >
                      Dark
                    </button>
                  </div>
                </div>

                {/* Language Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB] dark:border-[#26292F]">
                  <div className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-[#6B7280] dark:text-[#8E95A2]" />
                    <span className="text-sm font-medium text-[#14171A] dark:text-[#E5E7EB]">
                      {language === 'hi' ? 'भाषा' : 'Language'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-[#F3F4F6] dark:bg-[#141619] border border-[#E5E7EB] dark:border-[#26292F] p-1">
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        language === 'en'
                          ? 'bg-white dark:bg-[#0097B2] text-[#14171A] dark:text-white shadow-xs'
                          : 'text-[#6B7280] dark:text-[#8E95A2]'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('hi')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        language === 'hi'
                          ? 'bg-white dark:bg-[#0097B2] text-[#14171A] dark:text-white shadow-xs'
                          : 'text-[#6B7280] dark:text-[#8E95A2]'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>

                {/* Demo Time-Travel Simulator */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#14171A] dark:text-[#E5E7EB]">
                      {language === 'hi' ? 'तारीख आगे बढ़ाएं (डेमो)' : 'Simulate Expiry Date'}
                    </span>
                    <span className="font-mono text-xs text-[#E8C947] tabular-nums">
                      {dayOffset === 0 ? 'Today' : `+${dayOffset} days`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#F3F4F6] dark:bg-[#141619] p-1 border border-[#E5E7EB] dark:border-[#26292F]">
                    {[0, 2, 4, 7].map((offset) => (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setDayOffset(offset)}
                        className={`py-2 text-xs font-medium rounded-lg transition-colors tabular-nums cursor-pointer ${
                          dayOffset === offset
                            ? 'bg-white dark:bg-[#0097B2] text-[#14171A] dark:text-white shadow-xs'
                            : 'text-[#6B7280] dark:text-[#8E95A2] hover:text-[#14171A] dark:hover:text-white'
                        }`}
                      >
                        {offset === 0 ? 'Today' : `+${offset}d`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Mobile Overview Link */}
                <div className="md:hidden pt-2 border-t border-[#E5E7EB] dark:border-[#26292F]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('overview');
                      setDrawerOpen(false);
                    }}
                    className="w-full text-left py-2.5 text-sm font-medium text-[#374151] dark:text-[#D1D5DB] hover:text-[#0097B2] cursor-pointer"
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
