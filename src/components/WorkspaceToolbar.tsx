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
    <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-[#0D1424]/75">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Shop context & virtual date */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {profile?.shopName || (language === 'hi' ? 'शर्मा किराना (डेमो)' : 'Sharma Kirana (Demo)')}
          </span>
          <span className="text-slate-400" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <Calendar className="h-3.5 w-3.5" />
            <span>{formatShortDate(virtualTodayIso)}</span>
            {dayOffset > 0 && (
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                (+{dayOffset}d)
              </span>
            )}
          </span>
          {isDemoMode && (
            <>
              <span className="hidden sm:inline text-slate-400" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={loginWithGoogle}
                className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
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
            className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 p-0.5"
          >
            {[0, 2, 4, 7].map((offset) => (
              <button
                key={offset}
                type="button"
                onClick={() => setDayOffset(offset)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums cursor-pointer whitespace-nowrap ${
                  dayOffset === offset
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {offset === 0 ? (language === 'hi' ? 'आज' : 'Today') : `+${offset}d`}
              </button>
            ))}
          </div>

          <div className="hidden sm:inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/90 p-0.5">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                language === 'en'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                language === 'hi'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="hidden sm:inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {!user && (
            <button
              type="button"
              onClick={loginWithGoogle}
              className="sm:hidden inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white cursor-pointer"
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
