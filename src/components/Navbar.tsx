import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  Cloud,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  Package,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { ActiveTab, useShop } from '../context/ShopContext';
import { t } from '../data/translations';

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

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'overview', label: copy.navOverview },
    { id: 'plan', label: copy.navPlan },
    { id: 'chat', label: copy.navChat },
    { id: 'stock', label: copy.navStock },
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
      {/* Desktop & Mobile Top Navigation Bar (Strict 3-zone Top Bar Contract) */}
      <header className="sticky top-0 z-30 border-b border-[#E6E2EE] dark:border-[#252A3D] bg-[#FFFFFF]/88 dark:bg-[#11131C]/88 backdrop-blur-md">
        <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-lg font-bold tracking-tight text-[#1F2430] dark:text-[#F2F1F7] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D7A5F] rounded-md px-1 -ml-1"
          >
            {copy.brand}
          </button>

          {/* Zone 2: 4 clean single-line text nav links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#1F2430] dark:text-[#FFFFFF]'
                      : 'text-[#5B6070] hover:text-[#1F2430] dark:text-[#A3A7BC] dark:hover:text-[#F2F1F7]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'plan' && urgentCount > 0 && (
                    <span className="ml-1.5 font-mono text-xs font-semibold text-[#B43D4B] dark:text-[#F9A8B4] tabular-nums">
                      ({urgentCount})
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#2D7A5F] dark:bg-[#8CE0BD]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (Desktop) / Compact Menu Trigger (Mobile) */}
          <div className="flex items-center shrink-0">
            <div className="hidden md:flex items-center">
              {user ? (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex items-center gap-2.5 rounded-xl border border-[#DFD8F7] dark:border-[#343252] bg-[#F2EFFB] dark:bg-[#211E33] px-3.5 py-2 text-sm font-medium text-[#372B66] dark:text-[#DDD6FE] hover:bg-[#E8E2F8] dark:hover:bg-[#2B2742] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={profile?.ownerName || 'Shopkeeper'}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full object-cover"
                    />
                  ) : (
                    <Store className="h-4 w-4 text-[#2D7A5F] dark:text-[#8CE0BD]" />
                  )}
                  <span className="max-w-[140px] truncate">
                    {profile?.shopName || user.displayName || 'My Shop'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={loginWithGoogle}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#BFE4D0] dark:border-[#2C5446] bg-[#DFF3EA] dark:bg-[#1C382F] px-4 py-2 text-sm font-semibold text-[#14533C] dark:text-[#A4ECCC] hover:bg-[#CEEBD9] dark:hover:bg-[#24483C] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{copy.signIn}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu and settings"
              className="md:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#3F4454] dark:text-[#D9DAE6] hover:bg-[#F2EFFB] dark:hover:bg-[#211E33] transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Ergonomics) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E6E2EE] dark:border-[#252A3D] bg-[#FFFFFF]/95 dark:bg-[#151824]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'plan'
                ? 'text-[#246A52] dark:text-[#8CE0BD]'
                : 'text-[#6A6F82] dark:text-[#969AB0]'
            }`}
          >
            <CalendarCheck2 className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              {language === 'hi' ? 'योजना' : 'Plan'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'text-[#246A52] dark:text-[#8CE0BD]'
                : 'text-[#6A6F82] dark:text-[#969AB0]'
            }`}
          >
            <Mic className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              {language === 'hi' ? 'वॉइस' : 'Voice'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'stock'
                ? 'text-[#246A52] dark:text-[#8CE0BD]'
                : 'text-[#6A6F82] dark:text-[#969AB0]'
            }`}
          >
            <Package className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              {language === 'hi' ? 'स्टॉक' : 'Stock'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              drawerOpen
                ? 'text-[#246A52] dark:text-[#8CE0BD]'
                : 'text-[#6A6F82] dark:text-[#969AB0]'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              {language === 'hi' ? 'मेनू' : 'Menu'}
            </span>
          </button>
        </div>
      </nav>

      {/* Responsive Bottom Sheet (Mobile) / Slide-over Drawer (Desktop) */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-[#181A24]/45 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-full md:w-[380px] max-h-[88vh] md:max-h-full overflow-y-auto rounded-t-3xl md:rounded-none md:border-l border-[#E6E2EE] dark:border-[#292E42] bg-[#FFFFFF] dark:bg-[#181B27] p-6 pb-8 shadow-2xl"
            >
              {/* Mobile drag handle */}
              <div className="md:hidden mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#DFD8F7] dark:bg-[#343A52]" />

              <div className="flex items-center justify-between pb-4 border-b border-[#E6E2EE] dark:border-[#292E42]">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1F2430] dark:text-[#F2F1F7]">
                    {language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings'}
                  </h2>
                  <p className="text-xs text-[#5B6070] dark:text-[#A3A7BC] mt-0.5">
                    {isDemoMode ? copy.demoSandbox : copy.cloudSynced}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close settings"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5B6070] hover:bg-[#F2EFFB] dark:hover:bg-[#23273A] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                {/* Account Block */}
                <div className="rounded-2xl border border-[#DFD8F7] dark:border-[#343252] bg-[#F5F2FC] dark:bg-[#211E33] p-4">
                  {user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={profile?.ownerName || 'Owner'}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#DFF3EA] dark:bg-[#1E3B31] text-[#14533C] dark:text-[#8CE0BD] font-semibold">
                            {(profile?.ownerName || 'D')[0]}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#1F2430] dark:text-[#F2F1F7] truncate">
                            {profile?.shopName || 'My Kirana Store'}
                          </p>
                          <p className="text-xs text-[#5B6070] dark:text-[#A3A7BC] truncate">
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
                            className="flex-1 rounded-xl border border-[#D4CEE8] dark:border-[#3C415C] bg-white dark:bg-[#141722] px-3 py-2 text-sm text-[#1F2430] dark:text-[#F2F1F7]"
                          />
                          <button
                            type="submit"
                            className="rounded-xl bg-[#2D7A5F] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#24664F] cursor-pointer"
                          >
                            Save
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={handleOpenEditShop}
                            className="text-xs font-semibold text-[#246A52] dark:text-[#8CE0BD] hover:underline cursor-pointer"
                          >
                            {language === 'hi' ? 'दुकान का नाम बदलें' : 'Rename shop'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await logout();
                              setDrawerOpen(false);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6070] dark:text-[#A3A7BC] hover:text-[#9F2D3A] dark:hover:text-[#F9A8B4] cursor-pointer"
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
                        <Cloud className="h-5 w-5 text-[#2D7A5F] dark:text-[#8CE0BD] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold text-[#1F2430] dark:text-[#F2F1F7]">
                            {language === 'hi' ? 'क्लाउड में डेटा सुरक्षित रखें' : 'Sync your shop in real time'}
                          </p>
                          <p className="text-xs text-[#5B6070] dark:text-[#B5B9CC] mt-1">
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
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2D7A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#24664F] transition-colors cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>{language === 'hi' ? 'Google से साइन इन करें' : 'Continue with Google'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Appearance (Dark Mode) */}
                <div className="flex items-center justify-between py-2 border-b border-[#E6E2EE] dark:border-[#292E42]">
                  <div className="flex items-center gap-3">
                    {theme === 'dark' ? (
                      <Moon className="h-4 w-4 text-[#A3A7BC]" />
                    ) : (
                      <Sun className="h-4 w-4 text-[#5B6070]" />
                    )}
                    <span className="text-sm font-medium text-[#1F2430] dark:text-[#E5E6F0]">
                      {language === 'hi' ? 'थीम (डार्क / लाइट)' : 'Appearance'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-[#F2EFFB] dark:bg-[#222638] p-1">
                    <button
                      type="button"
                      onClick={() => theme === 'dark' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white text-[#1F2430] shadow-xs'
                          : 'text-[#A3A7BC] hover:text-white'
                      }`}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => theme === 'light' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#11131C] text-[#F2F1F7] shadow-xs'
                          : 'text-[#5B6070] hover:text-[#1F2430]'
                      }`}
                    >
                      Dark
                    </button>
                  </div>
                </div>

                {/* Language Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-[#E6E2EE] dark:border-[#292E42]">
                  <div className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-[#5B6070] dark:text-[#A3A7BC]" />
                    <span className="text-sm font-medium text-[#1F2430] dark:text-[#E5E6F0]">
                      {language === 'hi' ? 'भाषा' : 'Language'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-[#F2EFFB] dark:bg-[#222638] p-1">
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        language === 'en'
                          ? 'bg-white dark:bg-[#11131C] text-[#1F2430] dark:text-[#F2F1F7] shadow-xs'
                          : 'text-[#5B6070] dark:text-[#A3A7BC]'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('hi')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        language === 'hi'
                          ? 'bg-white dark:bg-[#11131C] text-[#1F2430] dark:text-[#F2F1F7] shadow-xs'
                          : 'text-[#5B6070] dark:text-[#A3A7BC]'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>

                {/* Demo Time-Travel Simulator */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#1F2430] dark:text-[#E5E6F0]">
                      {language === 'hi' ? 'तारीख आगे बढ़ाएं (डेमो)' : 'Fast-Forward Demo Date'}
                    </span>
                    <span className="font-mono text-xs text-[#5B6070] dark:text-[#A3A7BC] tabular-nums">
                      {dayOffset === 0 ? 'Today' : `+${dayOffset} days`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#FEF6E4] dark:bg-[#2A2319] p-1 border border-[#F7E0B5] dark:border-[#4A3C26]">
                    {[0, 2, 4, 7].map((offset) => (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setDayOffset(offset)}
                        className={`py-2 text-xs font-medium rounded-lg transition-colors tabular-nums cursor-pointer ${
                          dayOffset === offset
                            ? 'bg-white dark:bg-[#181B27] text-[#8A4F08] dark:text-[#FCD48B] shadow-xs'
                            : 'text-[#7C5B2C] dark:text-[#C5AE82] hover:text-[#1F2430] dark:hover:text-white'
                        }`}
                      >
                        {offset === 0 ? 'Today' : `+${offset}d`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Mobile Page Links */}
                <div className="md:hidden pt-2 border-t border-[#E6E2EE] dark:border-[#292E42]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('overview');
                      setDrawerOpen(false);
                    }}
                    className="w-full text-left py-2.5 text-sm font-medium text-[#3F4454] dark:text-[#D9DAE6] hover:text-[#2D7A5F] dark:hover:text-[#8CE0BD] cursor-pointer"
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
