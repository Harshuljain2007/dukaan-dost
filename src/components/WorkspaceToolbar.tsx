import React from 'react';
import { ChevronRight, Moon, Search, Sun } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatShortDate } from '../data/shelfLife';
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
    language,
    setLanguage,
    theme,
    toggleTheme,
    globalSearch,
    setGlobalSearch,
    dayOffset,
    virtualTodayIso,
    loginWithGoogle,
  } = useShop();

  const ownerDisplay =
    profile?.ownerName ||
    user?.displayName ||
    (language === 'hi' ? 'रवि शर्मा' : 'Ravi Sharma');

  return (
    <div className="mx-auto max-w-[1380px] px-4 pt-5 pb-4 sm:px-6 lg:px-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Breadcrumb + Title + Quiet Subtitle (Matches Reference Top-Left) */}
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

        {/* Right: Pill Dark Search + Quick Controls + User Profile (Matches Reference Top-Right) */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {showSearch && (
            <div className="relative flex-1 sm:flex-initial sm:w-72">
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'सामान, कैटेगरी खोजें...'
                    : 'Search for items, categories...'
                }
                className="w-full h-10 rounded-full border border-[#D8DCE2] dark:border-[#2A2E35] bg-white dark:bg-[#1E2125] pl-4 pr-10 text-sm text-[#14171A] dark:text-[#E5E7EB] placeholder:text-[#8E95A2] focus:outline-none focus:border-[#0097B2] transition-colors"
              />
              <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8E95A2]" />
            </div>
          )}

          {/* Compact Language + Theme Controls */}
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

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D8DCE2] dark:border-[#2A2E35] bg-white dark:bg-[#1E2125] text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#14171A] dark:hover:text-white transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* User Avatar & Name (Exact Reference Top-Right Profile Lockup) */}
          <button
            type="button"
            onClick={() => !user && loginWithGoogle()}
            title={user ? profile?.shopName || ownerDisplay : 'Sign in with Google to sync'}
            className="inline-flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 hover:bg-[#E5E7EB]/60 dark:hover:bg-[#1E2125] transition-colors cursor-pointer"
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
          </button>
        </div>
      </div>
    </div>
  );
};
