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
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  Package,
  Receipt,
  Settings,
  Sun,
  Truck,
  Users,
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

  const navItems: {
    id: ActiveTab;
    label: string;
    tooltip: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'plan',
      label: language === 'hi' ? 'डैशबोर्ड' : 'Dashboard',
      tooltip: language === 'hi' ? 'स्टॉक ट्रैकिंग डैशबोर्ड' : 'Daily Action & Tracking Dashboard',
      icon: BarChart2,
      badge: urgentCount > 0 ? urgentCount : undefined,
    },
    {
      id: 'billing',
      label: language === 'hi' ? 'POS बिल' : 'POS Bill',
      tooltip: language === 'hi' ? 'स्मार्ट GST POS बिलिंग व बारकोड' : 'Smart POS Billing & Barcode Scanner',
      icon: Receipt,
    },
    {
      id: 'chat',
      label: language === 'hi' ? 'वॉइस AI' : 'Voice AI',
      tooltip: language === 'hi' ? 'हिंदी वॉइस असिस्टेंट व बिल स्कैनर' : 'AI Voice Assistant & Bill OCR',
      icon: Mic,
    },
    {
      id: 'stock',
      label: language === 'hi' ? 'स्टॉक' : 'Stock',
      tooltip: language === 'hi' ? 'FEFO बैच व एक्सपायरी रजिस्टर' : 'Stock Ledger & FEFO Expiry Tiers',
      icon: Package,
    },
    {
      id: 'advisor',
      label: language === 'hi' ? 'AI सलाह' : 'Advisor',
      tooltip: language === 'hi' ? 'AI बिज़नेस एडवाइज़र, फोरकास्ट व ऑडिट' : 'AI Advisor, Forecasting & Anomalies',
      icon: Bot,
      badge: anomalies.length > 0 ? anomalies.length : undefined,
    },
    {
      id: 'crm',
      label: language === 'hi' ? 'उधार' : 'Udhaar',
      tooltip: language === 'hi' ? 'उधार खाता, WhatsApp रिमाइंडर व लॉयल्टी' : 'Udhaar Ledger & Customer CRM',
      icon: Users,
    },
    {
      id: 'suppliers',
      label: language === 'hi' ? 'सप्लायर' : 'Suppliers',
      tooltip: language === 'hi' ? 'सप्लायर व परचेज़ ऑर्डर हब' : 'Supplier Intelligence & Purchase Orders',
      icon: Truck,
    },
    {
      id: 'simulator',
      label: language === 'hi' ? 'सिमुलेटर' : 'Simulator',
      tooltip: language === 'hi' ? 'शॉप व्हाट-इफ़ प्रॉफिट सिमुलेटर' : 'What-If Profit & Discount Simulator',
      icon: FlaskConical,
    },
    {
      id: 'overview',
      label: language === 'hi' ? 'परिचय' : 'Overview',
      tooltip: language === 'hi' ? 'ऐप ओवरव्यू' : 'Platform Overview',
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
      {/* Desktop Left Slim 84px Icon-Rail Sidebar */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden md:flex fixed inset-y-0 left-0 z-30 w-[84px] flex-col items-center justify-between bg-white dark:bg-[#14171A] border-r border-[#E2E8F0] dark:border-[#1E2227] py-4 select-none"
      >
        <div className="flex flex-col items-center gap-3 w-full px-2 min-h-0 flex-1 overflow-y-auto no-scrollbar">
          {/* Top Brand Lockup */}
          <AnimatedTooltip label={copy.brand} side="right">
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              aria-label="Go to Inventory Tracking"
              className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#111418] dark:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E2228] transition-colors cursor-pointer"
            >
              <span className="font-display text-lg font-extrabold tracking-tight">DD</span>
              <span className="absolute top-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-[#0097B2] text-[10px] font-bold leading-none text-white transition-transform duration-200 group-hover:scale-115 group-hover:rotate-90">
                +
              </span>
            </button>
          </AnimatedTooltip>

          {/* Vertical Icon + Micro-Label Stack */}
          <nav className="flex flex-col items-center gap-1.5 w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <AnimatedTooltip key={item.id} label={item.tooltip} side="right">
                  <button
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className="group relative flex w-[68px] flex-col items-center gap-1 py-1 focus-visible:outline-none cursor-pointer"
                  >
                    <div
                      className={`relative flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                        isActive
                          ? 'text-white'
                          : 'text-[#64748B] dark:text-[#8E96A4] group-hover:text-[#111418] dark:group-hover:text-white group-hover:bg-[#F1F5F9] dark:group-hover:bg-[#1E2228]'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="mediserve-rail-active"
                          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                          className="absolute inset-0 rounded-xl bg-[#0097B2] shadow-lg shadow-[#0097B2]/35"
                        />
                      )}
                      <motion.span
                        whileHover={{ scale: 1.12, rotate: isActive ? 0 : -6 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 18 }}
                        className="relative z-10 inline-flex"
                      >
                        <Icon className="h-[17px] w-[17px]" />
                      </motion.span>
                      {item.badge && item.badge > 0 && (
                        <span className="absolute -top-1 -right-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F04452] px-1 font-mono text-[9px] font-bold text-white tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[9.5px] font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'text-[#0097B2] dark:text-white font-semibold'
                          : 'text-[#64748B] dark:text-[#8E96A4] group-hover:text-[#111418] dark:group-hover:text-white'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                </AnimatedTooltip>
              );
            })}

            {/* Settings Icon in Rail */}
            <AnimatedTooltip
              label={language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings & Date Sim'}
              side="right"
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="group flex w-[68px] flex-col items-center gap-1 py-1 focus-visible:outline-none cursor-pointer"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl text-[#64748B] dark:text-[#8E96A4] group-hover:text-[#111418] dark:group-hover:text-white group-hover:bg-[#F1F5F9] dark:group-hover:bg-[#1E2228] transition-colors">
                  <Settings className="h-[17px] w-[17px] transition-transform duration-300 group-hover:rotate-45" />
                </div>
                <span className="text-[9.5px] font-medium text-[#64748B] dark:text-[#8E96A4] group-hover:text-[#111418] dark:group-hover:text-white whitespace-nowrap">
                  {language === 'hi' ? 'सेटिंग्स' : 'Settings'}
                </span>
              </button>
            </AnimatedTooltip>
          </nav>
        </div>

        {/* Bottom Auth Utility */}
        <div className="flex flex-col items-center gap-1.5 w-full px-2 pt-2.5 border-t border-[#E2E8F0] dark:border-[#1E2227] shrink-0">
          {user ? (
            <AnimatedTooltip label={language === 'hi' ? 'लॉगआउट करें' : 'Sign out'} side="right">
              <MagneticButton
                strength={0.22}
                onClick={logout}
                className="group flex w-[68px] flex-col items-center gap-1 py-1 rounded-xl text-[#64748B] dark:text-[#8E96A4] hover:text-[#F04452] transition-colors cursor-pointer"
              >
                <LogOut className="h-[17px] w-[17px]" />
                <span className="text-[9.5px] font-medium whitespace-nowrap">
                  {language === 'hi' ? 'लॉगआउट' : 'Logout'}
                </span>
              </MagneticButton>
            </AnimatedTooltip>
          ) : (
            <AnimatedTooltip
              label={language === 'hi' ? 'Google से सिंक करें' : 'Sign in with Google'}
              side="right"
            >
              <MagneticButton
                strength={0.22}
                onClick={loginWithGoogle}
                className="group flex w-[68px] flex-col items-center gap-1 py-1 rounded-xl text-[#0097B2] hover:bg-[#0097B2]/12 transition-colors cursor-pointer"
              >
                <LogIn className="h-[17px] w-[17px]" />
                <span className="text-[9.5px] font-semibold whitespace-nowrap">
                  {language === 'hi' ? 'साइन इन' : 'Sign in'}
                </span>
              </MagneticButton>
            </AnimatedTooltip>
          )}
        </div>
      </aside>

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
              {language === 'hi' ? 'डैशबोर्ड' : 'Home'}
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
              {language === 'hi' ? 'POS' : 'POS'}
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
              drawerOpen
                ? 'text-[#0097B2] font-semibold'
                : 'text-[#64748B] dark:text-[#8E96A4]'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[10px] whitespace-nowrap">
              {language === 'hi' ? 'मेनू' : 'More'}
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
                    {language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings'}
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
                            {profile?.shopName || 'My Kirana Store'}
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

                {/* Demo Time-Travel Simulator */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#111418] dark:text-white">
                      {language === 'hi' ? 'तारीख आगे बढ़ाएं (डेमो)' : 'Simulate Expiry Date'}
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
                        className={`py-2 text-xs font-semibold rounded-md transition-colors tabular-nums cursor-pointer ${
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

                {/* Mobile All-Modules Switcher */}
                <div className="md:hidden pt-3 border-t border-[#E2E8F0] dark:border-[#23272E] space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#8E96A4]">
                    {language === 'hi' ? 'सभी स्मार्ट मॉड्यूल' : 'All Smart Modules'}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {navItems.map((nav) => {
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
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
