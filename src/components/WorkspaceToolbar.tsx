import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronDown,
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
import avatarImg from '../assets/images/avatar_shopkeeper_1797004909295.jpg';

interface WorkspaceToolbarProps {
  breadcrumb: string;
  title: string;
  subtitle: string;
  showSearch?: boolean;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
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
        return (
          nameLow.includes(q) ||
          localLow.includes(q) ||
          catLow.includes(q) ||
          aliasMatchedCanonicals.has(nameLow)
        );
      })
      .slice(0, 6);
  }, [items, globalSearch]);

  const showDropdown = searchFocused && globalSearch.trim().length > 0;

  return (
    <div className="border-b border-[#DFD1C8]/90 dark:border-[#241F1B]">
      <div className="mx-auto max-w-[1380px] px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Clean Promage Page Title + Subtle Subtitle */}
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#060606] dark:text-[#F5EFEA] leading-tight">
              {title}
            </h1>
            <p className="mt-0.5 text-xs text-[#6B5E55] dark:text-[#9A8E85] truncate">
              {subtitle} ·{' '}
              <span className="font-mono tabular-nums">
                {formatShortDate(virtualTodayIso)}
                {dayOffset > 0 ? ` (+${dayOffset}d)` : ''}
              </span>
            </p>
          </div>

          {/* Right: Pure White Pill Search Bar + Circular Utility Buttons + White Profile Pill */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {showSearch && (
              <div ref={searchBoxRef} className="relative flex-1 sm:flex-initial sm:w-80">
                <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#796C64] dark:text-[#9A8E85]" />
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
                      : 'Search for anything (Maggi, Dahi...)'
                  }
                  className="w-full h-11 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#1E1A17] pl-11 pr-9 text-sm text-[#060606] dark:text-[#F5EFEA] placeholder:text-[#8E8178] shadow-[0_2px_10px_rgba(6,6,6,0.03)] focus:outline-none focus:border-[#E65F2B] focus:ring-2 focus:ring-[#E65F2B]/18 transition-all"
                />
                {globalSearch && (
                  <button
                    type="button"
                    onClick={() => setGlobalSearch('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8E8178] hover:text-[#060606] dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}

                {/* Live Animated Search Results Dropdown */}
                <AnimatePresence>
                  {showDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 left-0 sm:left-auto sm:w-[370px] top-13 z-50 rounded-2xl border border-[#DFD1C8] dark:border-[#302924] bg-white dark:bg-[#1C1816] shadow-2xl overflow-hidden"
                    >
                      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EFE6DF] dark:border-[#2A2420] bg-[#FAF6F3] dark:bg-[#221D1A]">
                        <span className="text-[11px] font-semibold text-[#6B5E55] dark:text-[#A3968D]">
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
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E65F2B] hover:underline cursor-pointer"
                        >
                          <span>Open Ledger</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </div>

                      {searchResults.length === 0 ? (
                        <div className="p-4 text-center space-y-2.5">
                          <p className="text-xs text-[#6B5E55] dark:text-[#A3968D]">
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
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#E65F2B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D55220] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add “{globalSearch.trim()}” (+5)</span>
                          </button>
                        </div>
                      ) : (
                        <ul className="divide-y divide-[#F1E8E2] dark:divide-[#2A2420] max-h-80 overflow-y-auto">
                          {searchResults.map((item) => {
                            const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                            const isCritical = item.quantity === 0 || daysLeft <= 1;
                            return (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#FAF6F3] dark:hover:bg-[#24201C] transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <ProductBadge name={item.name} category={item.category} size="sm" />
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[#060606] dark:text-white truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] font-mono text-[#6B5E55] dark:text-[#A3968D] tabular-nums">
                                      {item.quantity} {item.unit} · ₹{item.unitPrice} ·{' '}
                                      <span className={isCritical ? 'text-[#EE201C]' : 'text-[#1A932E]'}>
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
                                    className="inline-flex h-7 items-center gap-0.5 rounded-full border border-[#DFD1C8] dark:border-[#342D28] px-2.5 text-[11px] font-semibold text-[#060606] dark:text-[#F5EFEA] hover:border-[#E65F2B] hover:text-[#E65F2B] disabled:opacity-40 cursor-pointer"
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
                                    className="inline-flex h-7 items-center gap-0.5 rounded-full bg-[#E65F2B]/14 px-2.5 text-[11px] font-semibold text-[#E65F2B] hover:bg-[#E65F2B] hover:text-white transition-colors cursor-pointer"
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

            {/* Compact White Pill Language Switch */}
            <div className="hidden sm:inline-flex items-center rounded-full bg-white dark:bg-[#1E1A17] p-1 shadow-[0_2px_10px_rgba(6,6,6,0.03)] border border-white/80 dark:border-[#2E2722]">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#060606] text-white dark:bg-[#E65F2B]'
                    : 'text-[#6B5E55] dark:text-[#9A8E85] hover:text-[#060606] dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  language === 'hi'
                    ? 'bg-[#060606] text-white dark:bg-[#E65F2B]'
                    : 'text-[#6B5E55] dark:text-[#9A8E85] hover:text-[#060606] dark:hover:text-white'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* White Circular Theme Toggle (matches circular bell button in Promage top bar) */}
            <AnimatedTooltip
              label={theme === 'dark' ? 'Switch to Warm Sand Theme' : 'Switch to Dark Mode'}
              side="bottom"
            >
              <MagneticButton
                strength={0.24}
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-[#1E1A17] border border-white/80 dark:border-[#2E2722] text-[#060606] dark:text-[#F5EFEA] shadow-[0_2px_10px_rgba(6,6,6,0.03)] hover:border-[#E65F2B] hover:text-[#E65F2B] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
              </MagneticButton>
            </AnimatedTooltip>

            {/* White Rounded Profile Pill (exact Promage top-right profile chip) */}
            <AnimatedTooltip
              label={user ? 'Synced with Firebase Cloud' : 'Click to Sign In with Google'}
              side="bottom"
            >
              <MagneticButton
                strength={0.12}
                onClick={() => !user && loginWithGoogle()}
                className="inline-flex items-center gap-2.5 rounded-full bg-white dark:bg-[#1E1A17] border border-white/80 dark:border-[#2E2722] py-1.5 pl-1.5 pr-3.5 shadow-[0_2px_10px_rgba(6,6,6,0.03)] hover:border-[#E65F2B]/50 transition-colors cursor-pointer"
              >
                <img
                  src={user?.photoURL || avatarImg}
                  alt={ownerDisplay}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover border border-[#EBDFD7] dark:border-[#342D28]"
                />
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-[13px] font-semibold text-[#060606] dark:text-[#F5EFEA] whitespace-nowrap max-w-[130px] truncate">
                    {ownerDisplay}
                  </p>
                  <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85] whitespace-nowrap max-w-[130px] truncate">
                    {profile?.shopName || (language === 'hi' ? 'किराना स्टोर' : 'Shop manager')}
                  </p>
                </div>
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-[#796C64]" />
              </MagneticButton>
            </AnimatedTooltip>
          </div>
        </div>
      </div>
    </div>
  );
};
