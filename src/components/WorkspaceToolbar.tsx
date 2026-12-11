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

    // Find any canonical names whose alias matches q (e.g., "maggie" -> "Maggi 2-Minute Noodles")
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
    <div className="mx-auto max-w-[1380px] px-4 pt-5 pb-4 sm:px-6 lg:px-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Breadcrumb + Title + Quiet Subtitle */}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-[#7E8592]">
            <span>Dukaan Dost</span>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            <span className="text-[#374151] dark:text-[#B4BAC4]">{breadcrumb}</span>
            <span aria-hidden="true" className="mx-1 opacity-40">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#6B7280] dark:text-[#8E95A2]">
              {formatShortDate(virtualTodayIso)}
              {dayOffset > 0 ? ` (+${dayOffset}d)` : ''}
            </span>
          </div>

          <h1 className="mt-1.5 font-display text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[#14171A] dark:text-white leading-tight">
            {title}
          </h1>

          <p className="mt-1 text-xs sm:text-sm text-[#6B7280] dark:text-[#7E8592]">
            {subtitle}
          </p>
        </div>

        {/* Right: Live Search with Dropdown + Quick Controls + User Profile */}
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
                    ? 'सामान खोजें (जैसे Maggi, Dahi, Bread)...'
                    : 'Search items (Maggi, Dahi, Bread)...'
                }
                className="w-full h-10 rounded-full border border-[#D8DCE2] dark:border-[#2A2E35] bg-white dark:bg-[#1E2125] pl-4 pr-10 text-sm text-[#14171A] dark:text-[#E5E7EB] placeholder:text-[#8E95A2] focus:outline-none focus:border-[#0097B2] focus:ring-2 focus:ring-[#0097B2]/25 transition-all"
              />
              {globalSearch ? (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8E95A2] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E95A2]" />
              )}

              {/* Live Animated Search Results Dropdown */}
              <AnimatePresence>
                {showDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 left-0 sm:left-auto sm:w-[360px] top-12 z-50 rounded-2xl border border-[#D8DCE2] dark:border-[#2C3038] bg-white dark:bg-[#181A1E] shadow-2xl overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#E5E7EB] dark:border-[#252930] bg-[#F8F9FA] dark:bg-[#1E2126]">
                      <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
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
                        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0097B2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add “{globalSearch.trim()}” (+5)</span>
                        </button>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#EEF0F3] dark:divide-[#23272E] max-h-80 overflow-y-auto">
                        {searchResults.map((item) => {
                          const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                          const isCritical = item.quantity === 0 || daysLeft <= 1;
                          return (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 hover:bg-[#F8F9FA] dark:hover:bg-[#20242A] transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ProductBadge name={item.name} category={item.category} size="sm" />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#14171A] dark:text-white truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                                    {item.quantity} {item.unit} · ₹{item.unitPrice} ·{' '}
                                    <span className={isCritical ? 'text-[#EF4444]' : 'text-[#2AD4A5]'}>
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
                                  className="inline-flex h-7 items-center gap-0.5 rounded-md border border-[#D8DCE2] dark:border-[#2E333B] px-2 text-[11px] font-medium text-[#374151] dark:text-[#D1D5DB] hover:border-[#0097B2] disabled:opacity-40 cursor-pointer"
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
                                  className="inline-flex h-7 items-center gap-0.5 rounded-md bg-[#0097B2]/15 border border-[#0097B2]/40 px-2 text-[11px] font-semibold text-[#0097B2] dark:text-[#38BDF8] hover:bg-[#0097B2]/25 cursor-pointer"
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

          {/* Compact Language Toggle */}
          <div className="hidden sm:inline-flex items-center rounded-full border border-[#D8DCE2] dark:border-[#2A2E35] bg-white dark:bg-[#1E2125] p-0.5">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-[#0097B2] text-white'
                  : 'text-[#6B7280] dark:text-[#8E95A2] hover:text-[#14171A] dark:hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                language === 'hi'
                  ? 'bg-[#0097B2] text-white'
                  : 'text-[#6B7280] dark:text-[#8E95A2] hover:text-[#14171A] dark:hover:text-white'
              }`}
            >
              हिन्दी
            </button>
          </div>

          <AnimatedTooltip label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'} side="bottom">
            <MagneticButton
              strength={0.25}
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D8DCE2] dark:border-[#2A2E35] bg-white dark:bg-[#1E2125] text-[#4B5563] dark:text-[#9CA3AF] hover:border-[#0097B2] hover:text-[#0097B2] dark:hover:text-[#C8E051] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </MagneticButton>
          </AnimatedTooltip>

          {/* User Avatar & Name */}
          <AnimatedTooltip
            label={user ? 'Synced with Firebase Cloud' : 'Click to Sign In with Google'}
            side="bottom"
          >
            <MagneticButton
              strength={0.14}
              onClick={() => !user && loginWithGoogle()}
              className="inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 border border-transparent hover:border-[#2A2E35] hover:bg-[#E5E7EB]/60 dark:hover:bg-[#1E2125] transition-colors cursor-pointer"
            >
              <img
                src={user?.photoURL || avatarImg}
                alt={ownerDisplay}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover border border-[#D8DCE2] dark:border-[#2F333B]"
              />
              <div className="hidden sm:block text-left">
                <p className="text-sm font-medium text-[#14171A] dark:text-[#F3F4F6] leading-tight whitespace-nowrap max-w-[140px] truncate">
                  {profile?.shopName || ownerDisplay}
                </p>
              </div>
            </MagneticButton>
          </AnimatedTooltip>
        </div>
      </div>
    </div>
  );
};
