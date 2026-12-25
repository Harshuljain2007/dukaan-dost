import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart2,
  Bot,
  CalendarCheck2,
  Cloud,
  FlaskConical,
  Globe,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  Package,
  Receipt,
  Sun,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab, useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { AnimatedTooltip, MagneticButton } from './MotionPrimitives';
import { PWAInstallButton } from './PWAControls';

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
    anomalies,
    loginWithGoogle,
    logout,
    updateShopName,
  } = useShop();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingShop, setEditingShop] = useState(false);
  const [shopNameDraft, setShopNameDraft] = useState('');

  const copy = t(language);
  const urgentCount = dailyActions.filter((a) => a.urgency === 'urgent').length;

  const primaryNavItems: {
    id: ActiveTab;
    label: string;
    tooltip: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'plan',
      label: language === 'hi' ? 'होम' : 'Home',
      tooltip: language === 'hi' ? 'आज की दुकान एक नज़र में' : "Today's shop at a glance",
      icon: Home,
      badge: urgentCount > 0 ? urgentCount : undefined,
    },
    {
      id: 'billing',
      label: language === 'hi' ? 'बिल' : 'Bill',
      tooltip: language === 'hi' ? 'जल्दी बिल बनाएं और स्कैन करें' : 'Quick bill & barcode scan',
      icon: Receipt,
    },
    {
      id: 'stock',
      label: language === 'hi' ? 'स्टॉक' : 'Stock',
      tooltip: language === 'hi' ? 'आपका सामान और एक्सपायरी' : 'Your items & expiry dates',
      icon: Package,
    },
    {
      id: 'crm',
      label: language === 'hi' ? 'उधार' : 'Udhaar',
      tooltip: language === 'hi' ? 'ग्राहक उधार और रिमाइंडर' : 'Customer credit & reminders',
      icon: Users,
    },
    {
      id: 'chat',
      label: language === 'hi' ? 'वॉइस' : 'Voice',
      tooltip: language === 'hi' ? 'बोलकर या बिल फोटो से जोड़ें' : 'Speak or snap a bill to add',
      icon: Mic,
    },
  ];

  const extraNavItems: {
    id: ActiveTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'suppliers',
      label: language === 'hi' ? 'सप्लायर ऑर्डर' : 'Suppliers & Orders',
      desc: language === 'hi' ? 'WhatsApp पर कम स्टॉक ऑर्डर भेजें' : 'Order low-stock items on WhatsApp',
      icon: Truck,
    },
    {
      id: 'advisor',
      label: language === 'hi' ? 'स्मार्ट सलाह' : 'Smart Advice',
      desc: language === 'hi' ? 'मुनाफा, बिक्री सुझाव और स्टॉक जांच' : 'Sales tips, profit & stock checks',
      icon: Bot,
      badge: anomalies.length > 0 ? anomalies.length : undefined,
    },
    {
      id: 'simulator',
      label: language === 'hi' ? 'प्रॉफिट टेस्ट' : 'Profit Test',
      desc: language === 'hi' ? 'छूट या कीमत बदलने से पहले अंदाज़ा देखें' : 'Preview discount or price changes',
      icon: FlaskConical,
    },
    {
      id: 'overview',
      label: language === 'hi' ? 'ऐप जानकारी' : 'About App',
      desc: language === 'hi' ? 'दुकान दोस्त का परिचय' : 'Overview of Dukaan Dost',
      icon: BarChart2,
    },
  ];

  const isExtraActive = extraNavItems.some((item) => item.id === activeTab);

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
      {/* Desktop Clean Top Navigation Bar (No Sidebar) */}
      <header
        aria-label="Primary top navigation"
        className="hidden md:block sticky top-0 z-30 bg-white/95 dark:bg-[#14171A]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E2227] select-none"
      >
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-6 lg:px-8">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className="group flex shrink-0 items-center gap-2.5 text-[#111418] dark:text-white cursor-pointer"
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#0097B2] font-display text-sm font-extrabold text-white shadow-sm">
              DD
            </span>
            <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
              {copy.brand}
            </span>
          </button>

          {/* Horizontal Primary Navigation */}
          <nav className="flex items-center gap-1">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <AnimatedTooltip key={item.id} label={item.tooltip} side="bottom">
                  <button
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'text-white'
                        : 'text-[#475569] dark:text-[#9AA3B2] hover:text-[#111418] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E2228]'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="top-nav-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-[#0097B2] shadow-sm shadow-[#0097B2]/30"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                      {item.badge && item.badge > 0 && (
                        <span
                          className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold tabular-nums ${
                            isActive ? 'bg-white text-[#0097B2]' : 'bg-[#F04452] text-white'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                  </button>
                </AnimatedTooltip>
              );
            })}

            <div className="mx-1.5 h-5 w-px bg-[#E2E8F0] dark:bg-[#262B33]" />

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className={`relative flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isExtraActive || drawerOpen
                  ? 'bg-[#0097B2]/15 text-[#0097B2] dark:text-[#1DD3B0]'
                  : 'text-[#475569] dark:text-[#9AA3B2] hover:text-[#111418] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E2228]'
              }`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>{language === 'hi' ? 'और' : 'More'}</span>
              {anomalies.length > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F5B72F] px-1 font-mono text-[10px] font-bold text-[#111418] tabular-nums">
                  {anomalies.length}
                </span>
              )}
            </button>
          </nav>

          {/* Compact Auth Utility */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <MagneticButton
                strength={0.18}
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#262B33] px-3 py-2 text-xs font-semibold text-[#64748B] dark:text-[#9AA3B2] hover:border-[#F04452]/50 hover:text-[#F04452] transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{language === 'hi' ? 'लॉगआउट' : 'Logout'}</span>
              </MagneticButton>
            ) : (
              <MagneticButton
                strength={0.18}
                onClick={loginWithGoogle}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0097B2]/12 px-3 py-2 text-xs font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:bg-[#0097B2] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{language === 'hi' ? 'साइन इन' : 'Sign in'}</span>
              </MagneticButton>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Top Header (<= 56px) */}
      <header className="md:hidden sticky top-0 z-30 flex h-14 items-center justify-between bg-white dark:bg-[#14171A] text-[#111418] dark:text-white px-4 border-b border-[#E2E8F0] dark:border-[#1E2227]">
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className="flex items-center gap-2 font-display text-base font-bold tracking-tight cursor-pointer"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-[#0097B2] text-xs font-bold text-white">
            DD
          </span>
          <span>{copy.brand}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            className="rounded-lg border border-[#E2E8F0] dark:border-[#262B33] bg-[#F8FAFC] dark:bg-[#1B1F24] px-2.5 py-1 text-xs font-medium text-[#111418] dark:text-[#E2E8F0] cursor-pointer"
          >
            {language === 'en' ? 'हिन्दी' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu and settings"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#64748B] dark:text-[#9AA3B2] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2228] cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2E8F0] dark:border-[#1E2227] bg-white/95 dark:bg-[#14171A]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'plan'
                ? 'text-[#0097B2] font-semibold'
                : 'text-[#64748B] dark:text-[#8E96A4]'
            }`}
          >
            <CalendarCheck2 className="h-5 w-5" />
            <span className="text-[10px] whitespace-nowrap">
              {language === 'hi' ? 'होम' : 'Home'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('billing')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'billing'
                ? 'text-[#0097B2] font-semibold'
                : 'text-[#64748B] dark:text-[#8E96A4]'
            }`}
          >
            <Receipt className="h-5 w-5" />
            <span className="text-[10px] whitespace-nowrap">
              {language === 'hi' ? 'बिल' : 'Bill'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'text-[#0097B2] font-semibold'
                : 'text-[#64748B] dark:text-[#8E96A4]'
            }`}
          >
            <Mic className="h-5 w-5" />
            <span className="text-[10px] whitespace-nowrap">
              {language === 'hi' ? 'वॉइस' : 'Voice'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('crm')}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              activeTab === 'crm'
                ? 'text-[#0097B2] font-semibold'
                : 'text-[#64748B] dark:text-[#8E96A4]'
            }`}
          >
            <Users className="h-5 w-5" />
            <span className="text-[10px] whitespace-nowrap">
              {language === 'hi' ? 'उधार' : 'Udhaar'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
              drawerOpen || isExtraActive
                ? 'text-[#0097B2] font-semibold'
                : 'text-[#64748B] dark:text-[#8E96A4]'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span className="text-[10px] whitespace-nowrap">
              {language === 'hi' ? 'और' : 'More'}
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
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            <motion.aside
              initial={{ y: '100%', opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-full md:w-[380px] max-h-[88vh] md:max-h-full overflow-y-auto rounded-t-3xl md:rounded-none md:border-l border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#14171A] p-6 pb-8 shadow-2xl"
            >
              <div className="md:hidden mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#2E343E]" />

              <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] dark:border-[#23272E]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111418] dark:text-white">
                    {language === 'hi' ? 'और टूल्स व सेटिंग्स' : 'More & Settings'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#8E96A4] mt-0.5">
                    {isDemoMode ? copy.demoSandbox : copy.cloudSynced}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close settings"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#1E2228] text-[#64748B] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 space-y-6">
                {/* Account Block */}
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#1A1E24] p-4">
                  {user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={profile?.ownerName || 'Owner'}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-full object-cover border border-[#E2E8F0] dark:border-[#2D333D]"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0097B2]/15 text-[#0097B2] font-semibold">
                            {(profile?.ownerName || 'D')[0]}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#111418] dark:text-white truncate">
                            {profile?.shopName || 'My Store'}
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#8E96A4] truncate">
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
                            className="flex-1 rounded-lg border border-[#CBD5E1] dark:border-[#2E343E] bg-white dark:bg-[#121518] px-3 py-2 text-sm text-[#111418] dark:text-white"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#0097B2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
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
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#F04452] cursor-pointer"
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
                          <p className="text-sm font-semibold text-[#111418] dark:text-white">
                            {language === 'hi' ? 'क्लाउड में डेटा सुरक्षित रखें' : 'Sync your shop in real time'}
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#8E96A4] mt-1">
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
                        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0097B2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#00829A] transition-colors cursor-pointer"
                      >
                        <LogIn className="h-4 w-4" />
                        <span>{language === 'hi' ? 'Google से साइन इन करें' : 'Continue with Google'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Theme Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-[#23272E]">
                  <div className="flex items-center gap-3">
                    {theme === 'dark' ? (
                      <Moon className="h-4 w-4 text-[#0097B2]" />
                    ) : (
                      <Sun className="h-4 w-4 text-[#F5B72F]" />
                    )}
                    <span className="text-sm font-medium text-[#111418] dark:text-white">
                      {language === 'hi' ? 'थीम' : 'Theme'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1B1F25] p-1">
                    <button
                      type="button"
                      onClick={() => theme === 'dark' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white text-[#111418] shadow-xs'
                          : 'text-[#8E96A4] hover:text-white'
                      }`}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => theme === 'light' && toggleTheme()}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#0097B2] text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#111418]'
                      }`}
                    >
                      Dark
                    </button>
                  </div>
                </div>

                {/* Language Toggle */}
                <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0] dark:border-[#23272E]">
                  <div className="flex items-center gap-3">
                    <Globe className="h-4 w-4 text-[#64748B] dark:text-[#8E96A4]" />
                    <span className="text-sm font-medium text-[#111418] dark:text-white">
                      {language === 'hi' ? 'भाषा' : 'Language'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1B1F25] p-1">
                    <button
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        language === 'en'
                          ? 'bg-[#0097B2] text-white shadow-xs'
                          : 'text-[#64748B] dark:text-[#8E96A4]'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setLanguage('hi')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        language === 'hi'
                          ? 'bg-[#0097B2] text-white shadow-xs'
                          : 'text-[#64748B] dark:text-[#8E96A4]'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>
                </div>

                {/* Mobile Quick Main Menu */}
                <div className="md:hidden pt-3 border-t border-[#E2E8F0] dark:border-[#23272E] space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#8E96A4]">
                    {language === 'hi' ? 'मुख्य मेनू' : 'Main Menu'}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {primaryNavItems.map((nav) => {
                      const Icon = nav.icon;
                      return (
                        <button
                          key={nav.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(nav.id);
                            setDrawerOpen(false);
                          }}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer ${
                            activeTab === nav.id
                              ? 'border-[#0097B2] bg-[#0097B2]/15 text-[#0097B2] dark:text-[#1DD3B0]'
                              : 'border-[#E2E8F0] dark:border-[#262C34] text-[#111418] dark:text-[#E2E8F0]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{nav.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Extra Tools (Desktop + Mobile) */}
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#23272E] space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#8E96A4]">
                    {language === 'hi' ? 'और टूल्स' : 'More Tools'}
                  </p>
                  <div className="space-y-2">
                    {extraNavItems.map((nav) => {
                      const Icon = nav.icon;
                      const isActive = activeTab === nav.id;
                      return (
                        <button
                          key={nav.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(nav.id);
                            setDrawerOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#0097B2] bg-[#0097B2]/12 text-[#0097B2] dark:text-[#1DD3B0]'
                              : 'border-[#E2E8F0] dark:border-[#262C34] bg-[#F8FAFC] dark:bg-[#1A1E24] text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2]/60'
                          }`}
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              isActive
                                ? 'bg-[#0097B2] text-white'
                                : 'bg-white dark:bg-[#14171A] text-[#0097B2] dark:text-[#1DD3B0]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold truncate">{nav.label}</span>
                              {nav.badge && nav.badge > 0 && (
                                <span className="rounded-full bg-[#F5B72F] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111418] tabular-nums">
                                  {nav.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#64748B] dark:text-[#8E96A4] truncate">
                              {nav.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Install App Button (tucked neatly out of top bar) */}
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#23272E] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#111418] dark:text-white">
                      {language === 'hi' ? 'फोन में इंस्टॉल करें' : 'Install App'}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#8E96A4]">
                      {language === 'hi' ? 'ऑफ़लाइन भी चलेगा' : 'Works offline on phone & PC'}
                    </p>
                  </div>
                  <PWAInstallButton />
                </div>

                {/* Demo Future Date Preview */}
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#23272E] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#8E96A4]">
                      {language === 'hi' ? 'आने वाली तारीखें देखें (डेमो)' : 'Preview Future Dates (Demo)'}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#0097B2] tabular-nums">
                      {dayOffset === 0 ? 'Today' : `+${dayOffset} days`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#F1F5F9] dark:bg-[#1B1F25] p-1">
                    {[0, 2, 4, 7].map((offset) => (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setDayOffset(offset)}
                        className={`py-1.5 text-xs font-semibold rounded-md transition-colors tabular-nums cursor-pointer ${
                          dayOffset === offset
                            ? 'bg-[#0097B2] text-white shadow-xs'
                            : 'text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white'
                        }`}
                      >
                        {offset === 0 ? 'Today' : `+${offset}d`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
