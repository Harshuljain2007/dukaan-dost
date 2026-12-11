import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronRight,
  Minus,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { SHELF_LIFE_TABLE, diffDaysIso, formatShortDate } from '../data/shelfLife';
import { AnimatedTooltip, MagneticButton } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';
import { PWAInstallButton } from './PWAControls';
import avatarImg from '../assets/images/avatar_shopkeeper_1797004909295.jpg';

interface WorkspaceToolbarProps {
  breadcrumb: string;
  title: string;
  subtitle: string;
  showSearch?: boolean;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  breadcrumb,
  title,
  subtitle,
  showSearch = true,
}) => {
  const {
    user,
    profile,
    items,
    language,
    setLanguage,
    theme,
    toggleTheme,
    globalSearch,
    setGlobalSearch,
    dayOffset,
    virtualTodayIso,
    setActiveTab,
    recordSale,
    addOrRestockItem,
    loginWithGoogle,
    showToast,
  } = useShop();

  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const ownerDisplay =
    profile?.ownerName ||
    user?.displayName ||
    (language === 'hi' ? 'रवि शर्मा' : 'Ravi Sharma');

  // Fuzzy live search across name, Hindi localName, category, and SHELF_LIFE_TABLE aliases
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];

    const aliasMatchedCanonicals = new Set(
      SHELF_LIFE_TABLE.filter(
        (row) =>
          row.canonicalName.toLowerCase().includes(q) ||
          row.localName.toLowerCase().includes(q) ||
          row.aliases.some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase()))
      ).map((row) => row.canonicalName.toLowerCase())
    );

    return items
      .filter((it) => it.status === 'active')
      .filter((it) => {
        const nameLow = it.name.toLowerCase();
        const localLow = (it.localName || '').toLowerCase();
        const catLow = it.category.toLowerCase();
        const barcodeLow = (it.barcode || '').toLowerCase();
        return (
          nameLow.includes(q) ||
          localLow.includes(q) ||
          catLow.includes(q) ||
          barcodeLow.includes(q) ||
          aliasMatchedCanonicals.has(nameLow)
        );
      })
      .slice(0, 6);
  }, [items, globalSearch]);

  const showDropdown = searchFocused && globalSearch.trim().length > 0;

  return (
    <div className="border-b border-[#E2E8F0] dark:border-[#1E2227]">
      <div className="mx-auto max-w-[1380px] px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: MediServe Breadcrumb + Bold Title + Quiet Status Subline */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] dark:text-[#7E8794]">
              <span>Dukaan Dost</span>
              <ChevronRight className="h-3 w-3 shrink-0" />
              <span className="text-[#111418] dark:text-[#C4CBD6]">{breadcrumb}</span>
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#111418] dark:text-white leading-tight">
              {title}
            </h1>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8E96A4] truncate">
              {subtitle} ·{' '}
              <span className="font-mono tabular-nums">
                {formatShortDate(virtualTodayIso)}
                {dayOffset > 0 ? ` (+${dayOffset}d)` : ''}
              </span>
            </p>
          </div>

          {/* Right: Dark Rounded Search Input + EN/HI Toggle + Theme + Owner Profile */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {showSearch && (
              <div ref={searchBoxRef} className="relative flex-1 sm:flex-initial sm:w-80">
                <input
                  type="text"
                  value={globalSearch}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder={
                    language === 'hi'
                      ? 'सामान खोजें (Maggi, Dahi, Bread)...'
                      : 'Search for items, stock, expiry...'
                  }
                  className="w-full h-10 rounded-full border border-[#CBD5E1] dark:border-[#262B33] bg-white dark:bg-[#191D22] pl-4 pr-10 text-sm text-[#111418] dark:text-[#F3F5F7] placeholder:text-[#94A3B8] dark:placeholder:text-[#6E7785] focus:outline-none focus:border-[#0097B2] focus:ring-2 focus:ring-[#0097B2]/20 transition-all"
                />
                {globalSearch ? (
                  <button
                    type="button"
                    onClick={() => setGlobalSearch('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8E96A4] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#8E96A4]" />
                )}

                {/* Live Animated Search Results Dropdown */}
                <AnimatePresence>
                  {showDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 left-0 sm:left-auto sm:w-[370px] top-12 z-50 rounded-xl border border-[#E2E8F0] dark:border-[#2A303A] bg-white dark:bg-[#16191E] shadow-2xl overflow-hidden"
                    >
                      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#1B1F26]">
                        <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#8E96A4]">
                          {searchResults.length > 0
                            ? `${searchResults.length} matching item${searchResults.length > 1 ? 's' : ''}`
                            : language === 'hi'
                              ? 'कोई आइटम नहीं मिला'
                              : 'No matching stock items'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            setActiveTab('stock');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0097B2] hover:underline cursor-pointer"
                        >
                          <span>Open Ledger</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </div>

                      {searchResults.length === 0 ? (
                        <div className="p-4 text-center space-y-2.5">
                          <p className="text-xs text-[#64748B] dark:text-[#8E96A4]">
                            “{globalSearch.trim()}” is not in stock yet.
                          </p>
                          <button
                            type="button"
                            onClick={async () => {
                              const added = await addOrRestockItem({
                                name: globalSearch.trim(),
                                quantity: 5,
                                source: 'quick_action',
                              });
                              showToast(`Added +5 ${added.name} to stock.`);
                              setGlobalSearch('');
                              setSearchFocused(false);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0097B2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add “{globalSearch.trim()}” (+5)</span>
                          </button>
                        </div>
                      ) : (
                        <ul className="divide-y divide-[#E2E8F0] dark:divide-[#23272E] max-h-80 overflow-y-auto">
                          {searchResults.map((item) => {
                            const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                            const isCritical = item.quantity === 0 || daysLeft <= 1;
                            return (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#F8FAFC] dark:hover:bg-[#1E222A] transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <ProductBadge name={item.name} category={item.category} size="sm" />
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[#111418] dark:text-white truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                                      {item.quantity} {item.unit} · ₹{item.unitPrice} ·{' '}
                                      <span className={isCritical ? 'text-[#F04452]' : 'text-[#2ED47A]'}>
                                        Exp {formatShortDate(item.expiryDateIso)}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={item.quantity <= 0}
                                    onClick={async () => {
                                      await recordSale(item.id, 1, 'quick_action');
                                      showToast(`Logged 1 ${item.name} sold.`);
                                    }}
                                    title="Sold 1"
                                    className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[#CBD5E1] dark:border-[#2E343E] px-2 text-[11px] font-semibold text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] hover:text-[#0097B2] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Minus className="h-3 w-3" />1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await addOrRestockItem({
                                        name: item.name,
                                        localName: item.localName,
                                        category: item.category,
                                        quantity: 5,
                                        unit: item.unit,
                                        unitPrice: item.unitPrice,
                                        source: 'quick_action',
                                      });
                                      showToast(`Restocked +5 ${item.name}.`);
                                    }}
                                    title="Restock +5"
                                    className="inline-flex h-7 items-center gap-0.5 rounded-lg bg-[#0097B2]/16 px-2 text-[11px] font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:bg-[#0097B2] hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Plus className="h-3 w-3" />5
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Installable PWA Trigger */}
            <PWAInstallButton />

            {/* Compact Language Switch */}
            <div className="hidden sm:inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#262B33] bg-white dark:bg-[#191D22] p-0.5">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#0097B2] text-white'
                    : 'text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  language === 'hi'
                    ? 'bg-[#0097B2] text-white'
                    : 'text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* Theme Toggle */}
            <AnimatedTooltip
              label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              side="bottom"
            >
              <MagneticButton
                strength={0.22}
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#262B33] bg-white dark:bg-[#191D22] text-[#64748B] dark:text-[#C4CBD6] hover:border-[#0097B2] hover:text-[#0097B2] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </MagneticButton>
            </AnimatedTooltip>

            {/* Clean MediServe Profile Lockup (Circular Avatar + Name) */}
            <AnimatedTooltip
              label={user ? 'Synced with Firebase Cloud' : 'Click to Sign In with Google'}
              side="bottom"
            >
              <MagneticButton
                strength={0.12}
                onClick={() => !user && loginWithGoogle()}
                className="inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 hover:bg-[#E2E8F0]/50 dark:hover:bg-[#1A1E24] transition-colors cursor-pointer"
              >
                <img
                  src={user?.photoURL || avatarImg}
                  alt={ownerDisplay}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-full object-cover border border-[#CBD5E1] dark:border-[#2D333D]"
                />
                <span className="hidden sm:block text-sm font-medium text-[#111418] dark:text-[#E8ECF2] whitespace-nowrap max-w-[140px] truncate">
                  {ownerDisplay}
                </span>
              </MagneticButton>
            </AnimatedTooltip>
          </div>
        </div>
      </div>
    </div>
  );
};
