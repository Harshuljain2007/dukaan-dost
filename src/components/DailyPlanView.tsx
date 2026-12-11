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
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1F2430] dark:text-[#F8F7FC]">
              {copy.todayPlanTitle}
            </h1>
            <p className="mt-1 text-sm text-[#5B6070] dark:text-[#A3A7BC]">
              {copy.todayPlanSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2D7A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#24664F] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Mic className="h-4 w-4" />
            <span>{language === 'hi' ? 'वॉइस / बिल से अपडेट करें' : 'Log by Voice or Bill'}</span>
          </button>
        </div>

        {/* 4-Column Pastel KPI Strip */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-[#CBEAD9] dark:border-[#294A3E] bg-[#EBF7F1] dark:bg-[#172823] p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#2F5E4D] dark:text-[#9FD6BE]">
              {copy.todaySales}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#14533C] dark:text-[#8CE0BD] tabular-nums">
              ₹{metrics.revenue.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl border border-[#D0E4F7] dark:border-[#2C3E57] bg-[#EDF5FC] dark:bg-[#182230] p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#395575] dark:text-[#A9C7E8]">
              {copy.unitsSold}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#1E4B7A] dark:text-[#93C5FD] tabular-nums">
              {metrics.units}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F7D1C9] dark:border-[#4D2E35] bg-[#FDEEEB] dark:bg-[#27191F] p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#7A353E] dark:text-[#E5A9B2]">
              {copy.atRiskValue}
            </p>
            <p
              className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                metrics.atRisk > 0
                  ? 'text-[#9F2D3A] dark:text-[#F9A8B4]'
                  : 'text-[#14533C] dark:text-[#8CE0BD]'
              }`}
            >
              ₹{metrics.atRisk.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F7E0B5] dark:border-[#4A3C26] bg-[#FEF6E4] dark:bg-[#2A2319] p-4 sm:p-5">
            <p className="text-xs font-semibold text-[#7C5B2C] dark:text-[#DFC493]">
              {copy.urgentTasks}
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold text-[#8A4F08] dark:text-[#FCD48B] tabular-nums">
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
              <div className="inline-flex items-center gap-1 rounded-2xl bg-[#F2EFFB] dark:bg-[#1E1C2E] border border-[#DFD8F7] dark:border-[#302C4A] p-1 overflow-x-auto max-w-full">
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
                    className={`px-3 py-1.5 text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white dark:bg-[#11131C] text-[#1F2430] dark:text-[#F8F7FC] shadow-xs'
                        : 'text-[#544A7A] dark:text-[#A8A1C7] hover:text-[#1F2430] dark:hover:text-white'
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
                    className="h-32 rounded-3xl border border-[#E6E2EE] dark:border-[#292E42] bg-white dark:bg-[#181B27] animate-pulse"
                  />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-3xl border border-[#DFD8F7] dark:border-[#343252] bg-[#FAF8FE] dark:bg-[#1C1A2B] p-8 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-[#2D7A5F] dark:text-[#8CE0BD]" />
                <h2 className="mt-3 font-display text-xl font-semibold text-[#1F2430] dark:text-[#F8F7FC]">
                  {language === 'hi'
                    ? 'आपकी दुकान तैयार है — पहला स्टॉक जोड़ें'
                    : 'Your shop is ready — add your first stock batch'}
                </h2>
                <p className="mt-2 text-sm text-[#5B6070] dark:text-[#B5B9CC] max-w-md mx-auto">
                  {language === 'hi'
                    ? 'हिंदी में बोलकर सामान जोड़ें, सप्लायर बिल की फोटो स्कैन करें, या डेमो के लिए 8 किराना आइटम एक क्लिक में लोड करें।'
                    : 'Speak a delivery in Hindi, scan a wholesale bill photo, or load 8 sample kirana items to test the morning action engine right away.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={seedStarterStock}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#2D7A5F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#24664F] transition-colors cursor-pointer"
                  >
                    <PackagePlus className="h-4 w-4" />
                    <span>{copy.loadSampleStock}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('chat')}
                    className="inline-flex items-center gap-2 rounded-2xl border border-[#DFD8F7] dark:border-[#343252] bg-white dark:bg-[#181B27] px-5 py-2.5 text-sm font-semibold text-[#372B66] dark:text-[#DDD6FE] hover:bg-[#F2EFFB] dark:hover:bg-[#242038] transition-colors cursor-pointer"
                  >
                    <Mic className="h-4 w-4" />
                    <span>{language === 'hi' ? 'वॉइस से जोड़ें' : 'Speak First Entry'}</span>
                  </button>
                </div>
              </div>
            ) : filteredActions.length === 0 ? (
              <div className="rounded-3xl border border-[#CBEAD9] dark:border-[#294A3E] bg-[#F5FBF8] dark:bg-[#162320] p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#2D7A5F] dark:text-[#8CE0BD]" />
                <p className="mt-3 text-base font-semibold text-[#1F2430] dark:text-[#F2F1F7]">
                  {language === 'hi'
                    ? 'इस श्रेणी में कोई बाकी काम नहीं है।'
                    : 'All clear in this view — shelves look healthy.'}
                </p>
                <p className="mt-1 text-xs text-[#5B6070] dark:text-[#A3A7BC]">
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
                            card: 'border-[#F7D1C9] dark:border-[#4D2E35] bg-[#FFF8F6] dark:bg-[#23171D]',
                            labelColor: 'text-[#9F2D3A] dark:text-[#F9A8B4]',
                            icon: <Clock className="h-4 w-4 text-[#9F2D3A] dark:text-[#F9A8B4] shrink-0" />,
                            label: copy.urgentExpiry,
                          }
                        : act.urgency === 'reorder'
                          ? {
                              card: 'border-[#F7E0B5] dark:border-[#4A3C26] bg-[#FFFDF6] dark:bg-[#241E17]',
                              labelColor: 'text-[#8A4F08] dark:text-[#FCD48B]',
                              icon: (
                                <AlertCircle className="h-4 w-4 text-[#8A4F08] dark:text-[#FCD48B] shrink-0" />
                              ),
                              label: copy.reorderSoon,
                            }
                          : {
                              card: 'border-[#CBEAD9] dark:border-[#294A3E] bg-[#F8FDFB] dark:bg-[#162320]',
                              labelColor: 'text-[#14533C] dark:text-[#8CE0BD]',
                              icon: (
                                <TrendingUp className="h-4 w-4 text-[#14533C] dark:text-[#8CE0BD] shrink-0" />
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
                        className={`rounded-3xl border p-5 transition-colors ${urgencyStyles.card}`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              <span className={`inline-flex items-center gap-1.5 font-semibold ${urgencyStyles.labelColor}`}>
                                {urgencyStyles.icon}
                                <span>{urgencyStyles.label}</span>
                              </span>
                              <span className="text-[#C2BCD4] dark:text-[#444963]" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-[#5B6070] dark:text-[#A3A7BC] capitalize">
                                {act.item.category}
                              </span>
                              <span className="text-[#C2BCD4] dark:text-[#444963]" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono text-[#5B6070] dark:text-[#A3A7BC] tabular-nums">
                                Exp {formatShortDate(act.item.expiryDateIso)}
                              </span>
                              {act.item.discountPercent > 0 && (
                                <>
                                  <span className="text-[#C2BCD4] dark:text-[#444963]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono font-semibold text-[#14533C] dark:text-[#8CE0BD] tabular-nums">
                                    {act.item.discountPercent}% off active
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="mt-2 font-display text-base sm:text-lg font-semibold text-[#1F2430] dark:text-[#F8F7FC] leading-snug">
                              {language === 'hi' ? act.titleHi : act.titleEn}
                            </h3>

                            <p className="mt-1.5 text-sm text-[#5B6070] dark:text-[#C5C8D9] leading-relaxed">
                              {language === 'hi' ? act.recommendationHi : act.recommendationEn}
                            </p>
                          </div>

                          {/* Functional 1-Tap Pastel Action Buttons */}
                          <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0">
                            {act.suggestedActionType === 'apply_discount' && act.suggestedDiscount && (
                              <button
                                type="button"
                                disabled={isBusy || act.item.discountPercent >= act.suggestedDiscount}
                                onClick={() =>
                                  handleApplyDiscount(act.id, act.item.id, act.suggestedDiscount!)
                                }
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F3B8AE] dark:border-[#6E3642] bg-[#FBDAD3] dark:bg-[#47222B] px-3.5 py-2 text-xs font-semibold text-[#8F2836] dark:text-[#FBC4CC] hover:bg-[#F7C7BC] dark:hover:bg-[#592A35] disabled:opacity-55 transition-colors whitespace-nowrap cursor-pointer"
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
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F1CF8E] dark:border-[#69522B] bg-[#FCECC8] dark:bg-[#42341C] px-3.5 py-2 text-xs font-semibold text-[#7A4406] dark:text-[#FDE0A6] hover:bg-[#F9E1AB] dark:hover:bg-[#524022] disabled:opacity-55 transition-colors whitespace-nowrap cursor-pointer"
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
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2EE] dark:border-[#32374E] bg-white dark:bg-[#181B27] px-3.5 py-2 text-xs font-semibold text-[#3F4454] dark:text-[#E5E6F0] hover:bg-[#F2EFFB] dark:hover:bg-[#23273A] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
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

          {/* Right Column: Lavender Evening Check-In + Today's Sales Hisaab */}
          <aside className="lg:col-span-4 space-y-6">
            {eveningCandidate && (
              <div className="rounded-3xl border border-[#DFD8F7] dark:border-[#393357] bg-[#F5F2FC] dark:bg-[#1F1C30] p-5">
                <p className="text-xs font-semibold text-[#433378] dark:text-[#C4B5FD]">
                  {copy.eveningCheckTitle}
                </p>
                <h3 className="mt-1.5 font-display text-base font-semibold text-[#1F2430] dark:text-[#F8F7FC]">
                  {language === 'hi'
                    ? `क्या आज सभी ${eveningCandidate.quantity} ${eveningCandidate.name} बिक गए?`
                    : `Did all ${eveningCandidate.quantity} ${eveningCandidate.unit} of ${eveningCandidate.name} sell today?`}
                </h3>
                <p className="mt-1 text-xs text-[#544A7A] dark:text-[#B9B2D9]">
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
                    className="min-h-[42px] rounded-xl bg-[#2D7A5F] px-2.5 py-2 text-xs font-semibold text-white hover:bg-[#24664F] transition-colors cursor-pointer"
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
                    className="min-h-[42px] rounded-xl border border-[#DFD8F7] dark:border-[#3E3861] bg-white dark:bg-[#181B27] px-2.5 py-2 text-xs font-semibold text-[#372B66] dark:text-[#DDD6FE] hover:bg-[#EFEBF9] dark:hover:bg-[#26223A] transition-colors cursor-pointer"
                  >
                    {copy.soldHalf}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEveningDismissedId(eveningCandidate.id)}
                    className="min-h-[42px] rounded-xl border border-[#DFD8F7] dark:border-[#3E3861] bg-white/60 dark:bg-[#181B27]/60 px-2.5 py-2 text-xs font-medium text-[#544A7A] dark:text-[#B9B2D9] hover:bg-white dark:hover:bg-[#26223A] transition-colors cursor-pointer"
                  >
                    {copy.noneSold}
                  </button>
                </div>
              </div>
            )}

            {/* Recent Daily Hisaab */}
            <div className="rounded-3xl border border-[#E6E2EE] dark:border-[#292E42] bg-white dark:bg-[#181B27] p-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#EFEBF5] dark:border-[#252A3D]">
                <h3 className="font-display text-base font-semibold text-[#1F2430] dark:text-[#F8F7FC]">
                  {language === 'hi' ? 'आज का हिसाब' : "Today's Ledger Activity"}
                </h3>
                <span className="font-mono text-xs text-[#5B6070] dark:text-[#A3A7BC] tabular-nums">
                  {transactions.length} logs
                </span>
              </div>

              {transactions.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#5B6070] dark:text-[#A3A7BC]">
                  {language === 'hi'
                    ? 'अभी तक कोई बिक्री या खरीद दर्ज नहीं हुई।'
                    : 'No sales or purchases logged yet today.'}
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[#F2EEF8] dark:divide-[#252A3D]">
                  {transactions.slice(0, 7).map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1F2430] dark:text-[#F2F1F7] truncate">
                          {tx.itemName}
                        </p>
                        <p className="text-xs text-[#6A6F82] dark:text-[#A3A7BC]">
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
                            ? 'text-[#14533C] dark:text-[#8CE0BD]'
                            : tx.type === 'purchase'
                              ? 'text-[#3F4454] dark:text-[#D9DAE6]'
                              : 'text-[#8A4F08] dark:text-[#FCD48B]'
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
