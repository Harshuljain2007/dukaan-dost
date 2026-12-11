import React from 'react';
import { Calendar, Cloud, LogIn, Moon, Sun } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { formatShortDate } from '../data/shelfLife';

export const WorkspaceToolbar: React.FC = () => {
  const {
    user,
    profile,
    isDemoMode,
    language,
    setLanguage,
    theme,
    toggleTheme,
    dayOffset,
    setDayOffset,
    virtualTodayIso,
    loginWithGoogle,
  } = useShop();

  const copy = t(language);

  return (
    <div className="border-b border-[#E6E2EE] dark:border-[#252A3D] bg-[#F4F2FA]/85 dark:bg-[#151824]/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Shop context & virtual date */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
          <span className="font-semibold text-[#1F2430] dark:text-[#F2F1F7]">
            {profile?.shopName || (language === 'hi' ? 'शर्मा किराना (डेमो)' : 'Sharma Kirana (Demo)')}
          </span>
          <span className="text-[#A8A3BC]" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#5B6070] dark:text-[#A3A7BC] tabular-nums">
            <Calendar className="h-3.5 w-3.5" />
            <span>{formatShortDate(virtualTodayIso)}</span>
            {dayOffset > 0 && (
              <span className="font-semibold text-[#8A4F08] dark:text-[#FCD48B]">
                (+{dayOffset}d)
              </span>
            )}
          </span>
          {isDemoMode && (
            <>
              <span className="hidden sm:inline text-[#A8A3BC]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={loginWithGoogle}
                className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[#246A52] dark:text-[#8CE0BD] hover:underline cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>{language === 'hi' ? 'क्लाउड सिंक के लिए साइन इन करें' : 'Sign in to sync'}</span>
              </button>
            </>
          )}
        </div>

        {/* Right: Time-travel demo control + language + theme */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Fast-forward demo date"
            className="inline-flex items-center gap-0.5 rounded-xl bg-[#FEF6E4] dark:bg-[#2A2319] border border-[#F7E0B5] dark:border-[#4A3C26] p-0.5"
          >
            {[0, 2, 4, 7].map((offset) => (
              <button
                key={offset}
                type="button"
                onClick={() => setDayOffset(offset)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors tabular-nums cursor-pointer whitespace-nowrap ${
                  dayOffset === offset
                    ? 'bg-white dark:bg-[#181B27] text-[#8A4F08] dark:text-[#FCD48B] shadow-xs'
                    : 'text-[#7C5B2C] dark:text-[#C5AE82] hover:text-[#1F2430] dark:hover:text-white'
                }`}
              >
                {offset === 0 ? (language === 'hi' ? 'आज' : 'Today') : `+${offset}d`}
              </button>
            ))}
          </div>

          <div className="hidden sm:inline-flex items-center rounded-xl bg-white dark:bg-[#1E2233] border border-[#E6E2EE] dark:border-[#2E344B] p-0.5">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                language === 'en'
                  ? 'bg-[#F2EFFB] dark:bg-[#2B2742] text-[#372B66] dark:text-[#DDD6FE]'
                  : 'text-[#5B6070] dark:text-[#A3A7BC]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                language === 'hi'
                  ? 'bg-[#F2EFFB] dark:bg-[#2B2742] text-[#372B66] dark:text-[#DDD6FE]'
                  : 'text-[#5B6070] dark:text-[#A3A7BC]'
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="hidden sm:inline-flex items-center justify-center rounded-xl border border-[#E6E2EE] dark:border-[#2E344B] bg-white dark:bg-[#1E2233] px-2.5 py-1.5 text-xs font-medium text-[#3F4454] dark:text-[#E5E6F0] hover:bg-[#F2EFFB] dark:hover:bg-[#282D42] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {!user && (
            <button
              type="button"
              onClick={loginWithGoogle}
              className="sm:hidden inline-flex items-center gap-1 rounded-xl bg-[#2D7A5F] px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{copy.signIn}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
