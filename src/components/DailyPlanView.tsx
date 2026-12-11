import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mic,
  PackagePlus,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { formatShortDate } from '../data/shelfLife';
import { WorkspaceToolbar } from './WorkspaceToolbar';

export const DailyPlanView: React.FC = () => {
  const {
    items,
    transactions,
    dailyActions,
    language,
    isLoadingData,
    setActiveTab,
    applyItemDiscount,
    recordSale,
    addOrRestockItem,
    seedStarterStock,
    showToast,
  } = useShop();

  const copy = t(language);
  const [filter, setFilter] = useState<'all' | 'urgent' | 'reorder' | 'healthy'>('all');
  const [eveningDismissedId, setEveningDismissedId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const salesTx = transactions.filter((tx) => tx.type === 'sale');
    const revenue = salesTx.reduce((sum, tx) => sum + tx.totalAmount, 0);
    const units = salesTx.reduce((sum, tx) => sum + tx.quantity, 0);
    const urgentActions = dailyActions.filter((a) => a.urgency === 'urgent');
    const atRisk = urgentActions.reduce((sum, a) => sum + a.atRiskValueInr, 0);
    return {
      revenue,
      units,
      atRisk,
      urgentCount: urgentActions.length,
      reorderCount: dailyActions.filter((a) => a.urgency === 'reorder').length,
    };
  }, [transactions, dailyActions]);

  const filteredActions = useMemo(() => {
    if (filter === 'all') return dailyActions;
    return dailyActions.filter((a) => a.urgency === filter);
  }, [dailyActions, filter]);

  const eveningCandidate = useMemo(() => {
    const perishable = items.find(
      (it) =>
        it.status === 'active' &&
        it.quantity > 0 &&
        it.id !== eveningDismissedId &&
        (it.category === 'dairy' || it.category === 'bakery')
    );
    return perishable || null;
  }, [items, eveningDismissedId]);

  const handleApplyDiscount = async (actionId: string, itemId: string, percent: number) => {
    setBusyActionId(actionId);
    try {
      await applyItemDiscount(itemId, percent);
    } finally {
      setBusyActionId(null);
    }
  };

  const handleQuickRestock = async (
    actionId: string,
    item: (typeof dailyActions)[number]['item'],
    qty: number
  ) => {
    setBusyActionId(actionId);
    try {
      await addOrRestockItem({
        name: item.name,
        localName: item.localName,
        category: item.category,
        quantity: qty,
        unit: item.unit,
        unitPrice: item.unitPrice,
        avgDailySales: item.avgDailySales,
        source: 'quick_action',
      });
      showToast(
        language === 'hi'
          ? `${item.name} के ${qty} ${item.unit} स्टॉक में जोड़े गए।`
          : `Restocked +${qty} ${item.unit} of ${item.name} with fresh expiry.`
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const handleQuickSale = async (actionId: string, itemId: string, qty: number, name: string) => {
    setBusyActionId(actionId);
    try {
      await recordSale(itemId, qty, 'quick_action');
      showToast(
        language === 'hi' ? `${qty} ${name} बिक्री दर्ज हुई।` : `Logged sale of ${qty} ${name}.`
      );
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="pb-24 md:pb-16">
      <WorkspaceToolbar />

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
              {copy.todayPlanTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {copy.todayPlanSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Mic className="h-4 w-4" />
            <span>{language === 'hi' ? 'वॉइस / बिल से अपडेट करें' : 'Log by Voice or Bill'}</span>
          </button>
        </div>

        {/* 4-Column KPI Strip (Single elevation, tabular numerals) */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B]">
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {copy.todaySales}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 dark:text-white tabular-nums">
              ₹{metrics.revenue.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {copy.unitsSold}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 dark:text-white tabular-nums">
              {metrics.units}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {copy.atRiskValue}
            </p>
            <p
              className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                metrics.atRisk > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              ₹{metrics.atRisk.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {copy.urgentTasks}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 dark:text-white tabular-nums">
              {metrics.urgentCount + metrics.reorderCount}
            </p>
          </div>
        </div>

        {/* Main 12-Col Layout: Action List (8 cols) + Evening Check-in & Sales Ledger (4 cols) */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Prioritized Action Feed */}
          <div className="lg:col-span-8 space-y-5">
            {/* Segmented Filter Control */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1 overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'all', label: language === 'hi' ? 'सभी' : 'All Actions', count: dailyActions.length },
                    { id: 'urgent', label: copy.urgentExpiry, count: metrics.urgentCount },
                    { id: 'reorder', label: copy.reorderSoon, count: metrics.reorderCount },
                    {
                      id: 'healthy',
                      label: copy.movingWell,
                      count: dailyActions.filter((a) => a.urgency === 'healthy').length,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="font-mono tabular-nums opacity-75">({tab.count})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Loading Skeleton */}
            {isLoadingData ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-32 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] animate-pulse"
                  />
                ))}
              </div>
            ) : items.length === 0 ? (
              /* Empty State for Fresh Signed-In Account */
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                <h2 className="mt-3 font-display text-xl font-semibold text-slate-950 dark:text-slate-50">
                  {language === 'hi'
                    ? 'आपकी दुकान तैयार है — पहला स्टॉक जोड़ें'
                    : 'Your shop is ready — add your first stock batch'}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                  {language === 'hi'
                    ? 'हिंदी में बोलकर सामान जोड़ें, सप्लायर बिल की फोटो स्कैन करें, या डेमो के लिए 8 किराना आइटम एक क्लिक में लोड करें।'
                    : 'Speak a delivery in Hindi, scan a wholesale bill photo, or load 8 sample kirana items to test the morning action engine right away.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={seedStarterStock}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <PackagePlus className="h-4 w-4" />
                    <span>{copy.loadSampleStock}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('chat')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Mic className="h-4 w-4" />
                    <span>{language === 'hi' ? 'वॉइस से जोड़ें' : 'Speak First Entry'}</span>
                  </button>
                </div>
              </div>
            ) : filteredActions.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                <p className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {language === 'hi'
                    ? 'इस श्रेणी में कोई बाकी काम नहीं है।'
                    : 'All clear in this view — shelves look healthy.'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {language === 'hi'
                    ? 'ऊपर +2d या +4d दबाकर आने वाले दिनों के अलर्ट देखें।'
                    : 'Try clicking +2d or +4d in the top toolbar to preview upcoming expiry & reorder alerts.'}
                </p>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                <div className="space-y-3.5">
                  {filteredActions.map((act, index) => {
                    const isBusy = busyActionId === act.id;
                    const urgencyStyles =
                      act.urgency === 'urgent'
                        ? {
                            labelColor: 'text-rose-600 dark:text-rose-400',
                            icon: <Clock className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />,
                            label: copy.urgentExpiry,
                          }
                        : act.urgency === 'reorder'
                          ? {
                              labelColor: 'text-amber-600 dark:text-amber-400',
                              icon: (
                                <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                              ),
                              label: copy.reorderSoon,
                            }
                          : {
                              labelColor: 'text-emerald-600 dark:text-emerald-400',
                              icon: (
                                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ),
                              label: copy.movingWell,
                            };

                    return (
                      <motion.article
                        key={act.id}
                        layout
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.22, delay: Math.min(index * 0.04, 0.2) }}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            {/* Unboxed status + clean inline metadata */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              <span className={`inline-flex items-center gap-1.5 font-semibold ${urgencyStyles.labelColor}`}>
                                {urgencyStyles.icon}
                                <span>{urgencyStyles.label}</span>
                              </span>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-500 dark:text-slate-400 capitalize">
                                {act.item.category}
                              </span>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                Exp {formatShortDate(act.item.expiryDateIso)}
                              </span>
                              {act.item.discountPercent > 0 && (
                                <>
                                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {act.item.discountPercent}% off active
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="mt-2 font-display text-base sm:text-lg font-semibold text-slate-950 dark:text-slate-50 leading-snug">
                              {language === 'hi' ? act.titleHi : act.titleEn}
                            </h3>

                            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                              {language === 'hi' ? act.recommendationHi : act.recommendationEn}
                            </p>
                          </div>

                          {/* Functional 1-Tap Action Buttons */}
                          <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0">
                            {act.suggestedActionType === 'apply_discount' && act.suggestedDiscount && (
                              <button
                                type="button"
                                disabled={isBusy || act.item.discountPercent >= act.suggestedDiscount}
                                onClick={() =>
                                  handleApplyDiscount(act.id, act.item.id, act.suggestedDiscount!)
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Tag className="h-3.5 w-3.5" />
                                <span>
                                  {act.item.discountPercent >= act.suggestedDiscount
                                    ? `${act.item.discountPercent}% Off Applied`
                                    : `${copy.applyDiscount} (${act.suggestedDiscount}%)`}
                                </span>
                              </button>
                            )}

                            {act.suggestedActionType === 'reorder' && act.suggestedReorderQty && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleQuickRestock(act.id, act.item, act.suggestedReorderQty!)
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <PackagePlus className="h-3.5 w-3.5" />
                                <span>
                                  {copy.logRestock} (+{act.suggestedReorderQty})
                                </span>
                              </button>
                            )}

                            {act.item.quantity > 0 && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleQuickSale(act.id, act.item.id, 1, act.item.name)
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <ShoppingBag className="h-3.5 w-3.5" />
                                <span>{copy.soldOne}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </AnimatePresence>
            )}
          </div>

          {/* Right Column: Evening Check-In + Today's Sales Hisaab */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Evening Quick Check-in */}
            {eveningCandidate && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-5">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {copy.eveningCheckTitle}
                </p>
                <h3 className="mt-1.5 font-display text-base font-semibold text-slate-950 dark:text-slate-50">
                  {language === 'hi'
                    ? `क्या आज सभी ${eveningCandidate.quantity} ${eveningCandidate.name} बिक गए?`
                    : `Did all ${eveningCandidate.quantity} ${eveningCandidate.unit} of ${eveningCandidate.name} sell today?`}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {language === 'hi'
                    ? 'अगर दिन में बिक्री लिखना भूल गए हों तो एक टैप में स्टॉक अपडेट करें।'
                    : 'One-tap catch-up so daily stock stays accurate even on busy evenings.'}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await recordSale(eveningCandidate.id, eveningCandidate.quantity, 'quick_action');
                      showToast(
                        language === 'hi'
                          ? `${eveningCandidate.name} की पूरी बिक्री दर्ज हुई।`
                          : `Marked all ${eveningCandidate.quantity} ${eveningCandidate.name} as sold.`
                      );
                    }}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    {copy.allSold}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const half = Math.max(1, Math.floor(eveningCandidate.quantity / 2));
                      await recordSale(eveningCandidate.id, half, 'quick_action');
                      showToast(
                        language === 'hi'
                          ? `${half} ${eveningCandidate.name} बिके दर्ज हुए।`
                          : `Logged ${half} ${eveningCandidate.name} sold.`
                      );
                    }}
                    className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {copy.soldHalf}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEveningDismissedId(eveningCandidate.id)}
                    className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {copy.noneSold}
                  </button>
                </div>
              </div>
            )}

            {/* Recent Daily Hisaab (Sales & Stock Feed) */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-display text-base font-semibold text-slate-950 dark:text-slate-50">
                  {language === 'hi' ? 'आज का हिसाब' : "Today's Ledger Activity"}
                </h3>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {transactions.length} logs
                </span>
              </div>

              {transactions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {language === 'hi'
                    ? 'अभी तक कोई बिक्री या खरीद दर्ज नहीं हुई।'
                    : 'No sales or purchases logged yet today.'}
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80">
                  {transactions.slice(0, 7).map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tx.itemName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {tx.type === 'sale'
                            ? language === 'hi'
                              ? 'बिक्री'
                              : 'Sale'
                            : tx.type === 'purchase'
                              ? language === 'hi'
                                ? 'खरीद'
                                : 'Stock In'
                              : language === 'hi'
                                ? 'छूट'
                                : 'Discount'}
                          {' · '}
                          <span className="font-mono tabular-nums">{tx.quantity} qty</span>
                          {tx.localTime ? ` · ${tx.localTime}` : ''}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          tx.type === 'sale'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tx.type === 'purchase'
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {tx.type === 'sale' ? '+' : tx.type === 'purchase' ? '₹' : '-'}
                        {tx.type === 'sale' ? `₹${tx.totalAmount}` : tx.totalAmount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
