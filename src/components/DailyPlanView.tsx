import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Mic,
  Minus,
  PackagePlus,
  PiggyBank,
  Plus,
  Receipt,
  ScanBarcode,
  ShoppingBag,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { diffDaysIso, formatShortDate, SHELF_LIFE_TABLE } from '../data/shelfLife';
import { ItemCategory } from '../types/shop';
import {
  buildSupplierReorderWhatsAppMessage,
  buildWhatsAppUrl,
  findBestSupplierForItem,
} from '../lib/analytics';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { AnimatedTooltip, MagneticButton, TiltCard } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';
import { ScanStockModal } from './ScanStockModal';

const DONUT_COLORS = ['#1DD3B0', '#5372FF', '#FFB830', '#FF5C8D'];

export const DailyPlanView: React.FC = () => {
  const {
    items,
    transactions,
    dailyActions,
    suppliers,
    profile,
    priceHikeAlerts,
    weeklySavings,
    language,
    isLoadingData,
    globalSearch,
    dayOffset,
    setDayOffset,
    virtualTodayIso,
    setActiveTab,
    applyItemDiscount,
    recordSale,
    addOrRestockItem,
    seedStarterStock,
    showToast,
  } = useShop();

  const copy = t(language);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [statusFocus, setStatusFocus] = useState<'all' | 'urgent' | 'reorder'>('all');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [hoveredLineIdx, setHoveredLineIdx] = useState<number | null>(null);
  const [hoveredSliceIdx, setHoveredSliceIdx] = useState<number | null>(null);
  const [eveningDismissedId, setEveningDismissedId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'sale' | 'purchase'>('all');
  const [showDetails, setShowDetails] = useState(false);
  const [showSavingsDetails, setShowSavingsDetails] = useState(false);

  const activeItems = useMemo(() => items.filter((it) => it.status === 'active'), [items]);
  const detailsExpanded = showDetails || globalSearch.trim().length > 0 || statusFocus !== 'all';

  const filteredTransactions = useMemo(() => {
    if (logFilter === 'all') return transactions;
    return transactions.filter((tx) => tx.type === logFilter);
  }, [transactions, logFilter]);

  const metrics = useMemo(() => {
    const totalUnits = activeItems.reduce((sum, it) => sum + it.quantity, 0);
    const totalStockValue = activeItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
    const salesTx = transactions.filter((tx) => tx.type === 'sale');
    const purchaseTx = transactions.filter((tx) => tx.type === 'purchase');
    const revenue = salesTx.reduce((sum, tx) => sum + tx.totalAmount, 0);
    const stockInValue = purchaseTx.reduce((sum, tx) => sum + tx.totalAmount, 0);
    const urgentActions = dailyActions.filter((a) => a.urgency === 'urgent');
    const reorderActions = dailyActions.filter((a) => a.urgency === 'reorder');
    const atRisk = urgentActions.reduce((sum, a) => sum + a.atRiskValueInr, 0);
    return {
      totalUnits,
      totalStockValue,
      revenue,
      stockInValue,
      salesCount: salesTx.length,
      purchaseCount: purchaseTx.length,
      atRisk,
      urgentCount: urgentActions.length,
      reorderCount: reorderActions.length,
    };
  }, [activeItems, transactions, dailyActions]);

  // Chart 1: Top 5 fast-moving items (Lime-Green vertical bars matching MediServe)
  const topFiveBars = useMemo(() => {
    const sorted = [...activeItems]
      .sort((a, b) => b.avgDailySales - a.avgDailySales)
      .slice(0, 5);
    const maxVal = Math.max(10, ...sorted.map((it) => Math.round(it.avgDailySales * 7)));
    const yCeiling = Math.ceil(maxVal / 20) * 20;
    return {
      yCeiling,
      bars: sorted.map((it) => {
        const weeklyUnits = Math.max(2, Math.round(it.avgDailySales * 7));
        return {
          id: it.id,
          label: it.name.split(' ')[0].slice(0, 9),
          fullName: it.name,
          value: weeklyUnits,
          pct: Math.max(14, Math.min(100, Math.round((weeklyUnits / yCeiling) * 100))),
          revenueEst: weeklyUnits * it.unitPrice,
        };
      }),
    };
  }, [activeItems]);

  // Chart 2: Monthly inventory levels (Golden-Yellow line chart matching MediServe)
  const monthlySeries = useMemo(() => {
    const base = Math.max(4500, metrics.totalStockValue + metrics.revenue);
    const factors = [0.58, 0.84, 0.72, 1.18, 0.86, 1.0];
    const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const points = labels.map((label, idx) => ({
      label,
      value: Math.round((base * factors[idx]) / 50) * 50,
    }));
    const maxVal = Math.max(...points.map((p) => p.value), 10000);
    const yMax = Math.ceil(maxVal / 5000) * 5000;
    return { points, yMax };
  }, [metrics.totalStockValue, metrics.revenue]);

  // Chart 3: Category breakdown donut (4 MediServe vibrant colors)
  const categoryDonut = useMemo(() => {
    const buckets: Record<string, number> = {
      Dairy: 0,
      Bakery: 0,
      Packaged: 0,
      'Staples & Other': 0,
    };
    activeItems.forEach((it) => {
      const qty = Math.max(1, it.quantity);
      if (it.category === 'dairy') buckets.Dairy += qty;
      else if (it.category === 'bakery') buckets.Bakery += qty;
      else if (it.category === 'packaged') buckets.Packaged += qty;
      else buckets['Staples & Other'] += qty;
    });

    const entries = Object.entries(buckets).map(([label, value], i) => ({
      label,
      value,
      color: DONUT_COLORS[i % DONUT_COLORS.length],
    }));
    const total = Math.max(1, entries.reduce((sum, e) => sum + e.value, 0));
    const r = 42;
    const circumference = 2 * Math.PI * r;
    let cumulative = 0;

    return entries.map((entry) => {
      const fraction = entry.value / total;
      const length = fraction * circumference;
      const offset = -cumulative;
      cumulative += length;
      return {
        ...entry,
        pct: Math.round(fraction * 100),
        length,
        offset,
        circumference,
        r,
      };
    });
  }, [activeItems]);

  // Tracking Table Rows (Filtered by Global Search + Hinglish Aliases + Category + Status Focus)
  const trackedItems = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return activeItems
      .filter((it) => {
        if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
        if (q) {
          const directHit =
            it.name.toLowerCase().includes(q) ||
            it.localName.toLowerCase().includes(q) ||
            it.category.toLowerCase().includes(q);
          const aliasHit =
            !directHit &&
            SHELF_LIFE_TABLE.some(
              (entry) =>
                (entry.canonicalName.toLowerCase() === it.name.toLowerCase() ||
                  it.name.toLowerCase().includes(entry.canonicalName.toLowerCase().split(' ')[0])) &&
                entry.aliases.some((al) => al.includes(q) || q.includes(al))
            );
          if (!directHit && !aliasHit) return false;
        }
        const daysLeft = diffDaysIso(it.expiryDateIso, virtualTodayIso);
        const daysStock = it.quantity / Math.max(0.5, it.avgDailySales || 1);
        if (statusFocus === 'urgent') return it.quantity > 0 && daysLeft <= 3;
        if (statusFocus === 'reorder') return it.quantity <= 4 || daysStock < 2.6;
        return true;
      })
      .sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso));
  }, [activeItems, categoryFilter, globalSearch, statusFocus, virtualTodayIso]);

  const priorityActions = useMemo(
    () => dailyActions.filter((a) => a.urgency !== 'healthy'),
    [dailyActions]
  );

  const eveningCandidate = useMemo(() => {
    return (
      activeItems.find(
        (it) =>
          it.quantity > 0 &&
          it.id !== eveningDismissedId &&
          (it.category === 'dairy' || it.category === 'bakery')
      ) || null
    );
  }, [activeItems, eveningDismissedId]);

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
    item: (typeof activeItems)[number],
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
          : `Restocked +${qty} ${item.unit} of ${item.name}.`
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

  const attentionCount = metrics.urgentCount + metrics.reorderCount + priceHikeAlerts.length;

  return (
    <div className="pb-24 md:pb-12">
      <WorkspaceToolbar
        breadcrumb={language === 'hi' ? 'आपकी दुकान' : 'Your Shop'}
        title={language === 'hi' ? 'आपकी दुकान' : 'Your Shop'}
        subtitle={
          language === 'hi'
            ? 'आज की बिक्री, कम स्टॉक और एक्सपायरी एक नज़र में'
            : 'Daily sales, low stock & expiry at a glance'
        }
      />

      <div className="mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-8 space-y-5">
        {/* BLOCK 1: 3 Big Friendly Action Buttons */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <MagneticButton
            type="button"
            strength={0.08}
            onClick={() => setActiveTab('billing')}
            className="flex items-center gap-4 rounded-2xl bg-[#0097B2] px-5 py-4 text-left text-white shadow-sm hover:bg-[#00829A] transition-colors cursor-pointer"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/18">
              <Receipt className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold leading-tight">
                {language === 'hi' ? 'बिल बनाएं' : 'Make a Bill'}
              </p>
              <p className="mt-0.5 text-xs text-white/80 truncate">
                {language === 'hi' ? 'स्कैन करें या सामान चुनें' : 'Scan or tap items to sell'}
              </p>
            </div>
          </MagneticButton>

          <MagneticButton
            type="button"
            strength={0.08}
            onClick={() => setScanModalOpen(true)}
            className="flex items-center gap-4 rounded-2xl bg-[#1DD3B0] px-5 py-4 text-left text-[#0D0F10] shadow-sm hover:bg-[#17BE9E] transition-colors cursor-pointer"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0D0F10]/12">
              <ScanBarcode className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold leading-tight">
                {language === 'hi' ? 'स्टॉक जोड़ें / स्कैन' : 'Add / Scan Stock'}
              </p>
              <p className="mt-0.5 text-xs text-[#0D0F10]/75 truncate">
                {language === 'hi' ? 'नया माल और खरीद रेट लिखें' : 'Add items & expiry date'}
              </p>
            </div>
          </MagneticButton>

          <MagneticButton
            type="button"
            strength={0.08}
            onClick={() => setActiveTab('chat')}
            className="flex items-center gap-4 rounded-2xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#171A1F] px-5 py-4 text-left text-[#111418] dark:text-white shadow-sm hover:border-[#0097B2]/60 transition-colors cursor-pointer"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0097B2]/12 text-[#0097B2] dark:text-[#1DD3B0]">
              <Mic className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold leading-tight">
                {language === 'hi' ? 'बोलकर जोड़ें' : 'Speak to Add'}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8E96A4] truncate">
                {language === 'hi' ? 'हिंदी या इंग्लिश में बोलें' : 'Add stock or sales by voice'}
              </p>
            </div>
          </MagneticButton>
        </section>

        {/* BLOCK 2: 3 Simple Today Numbers */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Number 1: Today's Sales */}
          <TiltCard
            asButton
            maxTilt={3}
            glowColor="rgba(46, 212, 122, 0.16)"
            onClick={() => setActiveTab('billing')}
            className="text-left rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#171A1F] p-5 hover:border-[#2ED47A]/60 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2ED47A]/14 text-[#16A34A] dark:text-[#2ED47A]">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium text-[#64748B] dark:text-[#8E96A4]">
                {metrics.salesCount} {language === 'hi' ? 'बिल' : metrics.salesCount === 1 ? 'sale' : 'sales'}
              </span>
            </div>
            <p className="mt-3.5 font-mono text-3xl font-bold tracking-tight text-[#111418] dark:text-white tabular-nums">
              ₹{metrics.revenue.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs font-medium text-[#64748B] dark:text-[#8E96A4]">
              {language === 'hi' ? 'आज की बिक्री' : "Today's Sales"}
            </p>
          </TiltCard>

          {/* Number 2: Saved This Week (tap to see breakdown) */}
          <TiltCard
            asButton
            maxTilt={3}
            glowColor="rgba(29, 211, 176, 0.18)"
            onClick={() => setShowSavingsDetails((prev) => !prev)}
            className={`text-left rounded-xl border p-5 transition-all cursor-pointer ${
              showSavingsDetails
                ? 'border-[#1DD3B0] bg-[#F0FDFA] dark:bg-[#11211E]'
                : 'border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#171A1F] hover:border-[#1DD3B0]/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1DD3B0]/14 text-[#0B8770] dark:text-[#1DD3B0]">
                <PiggyBank className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B8770] dark:text-[#1DD3B0]">
                {showSavingsDetails
                  ? language === 'hi' ? 'छुपाएं' : 'Hide'
                  : language === 'hi' ? 'हिसाब देखें' : 'Details'}
                {showSavingsDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </span>
            </div>
            <p className="mt-3.5 font-mono text-3xl font-bold tracking-tight text-[#0B8770] dark:text-[#1DD3B0] tabular-nums">
              ₹{weeklySavings.totalSavedInr.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs font-medium text-[#64748B] dark:text-[#8E96A4]">
              {language === 'hi' ? 'इस हफ्ते की बचत' : 'Saved This Week'}
            </p>
          </TiltCard>

          {/* Number 3: Needs Attention */}
          <TiltCard
            asButton
            maxTilt={3}
            glowColor="rgba(245, 183, 47, 0.18)"
            onClick={() => {
              if (attentionCount > 0) {
                setActiveTab('stock');
              } else {
                setShowDetails(true);
              }
            }}
            className="text-left rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#171A1F] p-5 hover:border-[#F5B72F]/60 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  attentionCount > 0
                    ? 'bg-[#F5B72F]/16 text-[#D99B0E] dark:text-[#F5B72F]'
                    : 'bg-[#2ED47A]/14 text-[#16A34A] dark:text-[#2ED47A]'
                }`}
              >
                {attentionCount > 0 ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8] dark:text-[#6E7785]" />
            </div>
            <p className="mt-3.5 font-mono text-3xl font-bold tracking-tight text-[#111418] dark:text-white tabular-nums">
              {attentionCount}
            </p>
            <p className="mt-1 text-xs font-medium text-[#64748B] dark:text-[#8E96A4]">
              {attentionCount === 0
                ? language === 'hi' ? 'सब कुछ ठीक है' : 'Everything looks good'
                : language === 'hi'
                  ? 'ध्यान देने वाले आइटम'
                  : 'Needs Attention'}
            </p>
          </TiltCard>
        </section>

        {/* Expandable Weekly Savings Breakdown */}
        <AnimatePresence>
          {showSavingsDetails && (
            <motion.section
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-[#1DD3B0]/35 bg-white dark:bg-[#15181C] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#23272E]">
                  <p className="text-sm font-bold text-[#111418] dark:text-white">
                    {language === 'hi'
                      ? `इस हफ्ते ${weeklySavings.unitsSavedFromWaste} आइटम खराब होने से बचाए`
                      : `Rescued ${weeklySavings.unitsSavedFromWaste} items from waste in the last 7 days`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowSavingsDetails(false)}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                  >
                    {language === 'hi' ? 'बंद करें' : 'Close'}
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {weeklySavings.breakdown.map((line) => (
                    <div
                      key={line.id}
                      className="rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#111417] px-3 py-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#334155] dark:text-[#D5DBE3] truncate">
                          {language === 'hi' ? line.labelHi : line.labelEn}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#0B8770] dark:text-[#1DD3B0] tabular-nums shrink-0">
                          ₹{line.amountInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-[#64748B] dark:text-[#8E96A4]">
                        {language === 'hi' ? line.detailHi : line.detailEn}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Compact Price Hike Warning Banner (only shown when detected) */}
        {priceHikeAlerts.length > 0 && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F04452]/40 bg-[#FEF2F2]/80 dark:bg-[#211316] px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <TrendingUp className="h-4 w-4 text-[#F04452] shrink-0" />
              <p className="text-[#111418] dark:text-white truncate">
                <strong className="font-semibold">
                  {language === 'hi'
                    ? `${priceHikeAlerts[0].item.name} का खरीद रेट बढ़ा:`
                    : `Price went up on ${priceHikeAlerts[0].item.name}:`}
                </strong>{' '}
                <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#D1C1C4]">
                  ₹{priceHikeAlerts[0].previousCost} →{' '}
                  <strong className="text-[#F04452]">₹{priceHikeAlerts[0].latestCost}</strong>{' '}
                  (+{priceHikeAlerts[0].diffPct}%)
                  {priceHikeAlerts.length > 1
                    ? language === 'hi'
                      ? ` · +${priceHikeAlerts.length - 1} और`
                      : ` · +${priceHikeAlerts.length - 1} more`
                    : ''}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className="rounded-lg bg-[#F04452] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D92D3A] transition-colors cursor-pointer whitespace-nowrap"
            >
              {language === 'hi' ? 'दाम अपडेट करें' : 'Update Price'}
            </button>
          </section>
        )}

        {/* Empty Starter Banner if shop has no items */}
        {!isLoadingData && activeItems.length === 0 && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#0097B2]/35 bg-white dark:bg-[#15181C] p-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#111418] dark:text-white">
                {language === 'hi'
                  ? 'शुरू करने के लिए सामान जोड़ें'
                  : 'Add items to start using your shop'}
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8E96A4]">
                {language === 'hi'
                  ? 'आप 1-क्लिक में सैंपल सामान भी लोड कर सकते हैं।'
                  : 'Or load a ready-made starter list of common shop items.'}
              </p>
            </div>
            <MagneticButton
              type="button"
              onClick={seedStarterStock}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0097B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer whitespace-nowrap"
            >
              <PackagePlus className="h-4 w-4" />
              <span>{copy.loadSampleStock}</span>
            </MagneticButton>
          </section>
        )}

        {/* BLOCK 3: Main 2-Column Daily Workspace (What to Do Today + Today's Sales Log) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: What to Do Today */}
          <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#23272E]">
                <h3 className="font-display text-base font-bold text-[#111418] dark:text-white">
                  {language === 'hi' ? 'आज क्या करना है' : 'What to Do Today'}
                </h3>
                <span className="font-mono text-xs text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                  {priorityActions.length} {language === 'hi' ? 'काम' : priorityActions.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>

              {priorityActions.length === 0 ? (
                <div className="flex items-center gap-2.5 py-8 text-sm text-[#16A34A] dark:text-[#2ED47A]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>
                    {language === 'hi'
                      ? 'आज सब ठीक है! कोई सामान खत्म या एक्सपायर नहीं हो रहा।'
                      : 'All good today! Nothing is running low or expiring soon.'}
                  </span>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {priorityActions.slice(0, 6).map((act) => (
                    <div
                      key={act.id}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#1A1E24] p-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProductBadge name={act.item.name} category={act.item.category} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#111418] dark:text-white truncate">
                            {language === 'hi' ? act.titleHi : act.titleEn}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#8E96A4] truncate">
                            {language === 'hi' ? act.recommendationHi : act.recommendationEn}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {act.suggestedActionType === 'apply_discount' && act.suggestedDiscount ? (
                          <button
                            type="button"
                            disabled={act.item.discountPercent >= act.suggestedDiscount}
                            onClick={() =>
                              handleApplyDiscount(act.id, act.item.id, act.suggestedDiscount!)
                            }
                            className="rounded-lg bg-[#F5B72F]/16 px-3 py-1.5 text-xs font-semibold text-[#D99B0E] dark:text-[#F5B72F] hover:bg-[#F5B72F] hover:text-[#111418] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {act.item.discountPercent >= act.suggestedDiscount
                              ? `${act.item.discountPercent}% On`
                              : language === 'hi'
                                ? `${act.suggestedDiscount}% छूट दें`
                                : `Give ${act.suggestedDiscount}% Off`}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            {(() => {
                              const sup = findBestSupplierForItem(act.item, suppliers);
                              const orderQty = act.suggestedReorderQty || 10;
                              const msg = buildSupplierReorderWhatsAppMessage({
                                supplierName: sup?.name || 'Supplier',
                                shopName: profile?.shopName || 'Dukaan Dost Store',
                                language,
                                lines: [
                                  {
                                    name: act.item.name,
                                    currentQty: act.item.quantity,
                                    orderQty,
                                    unit: act.item.unit,
                                  },
                                ],
                              });
                              return (
                                <a
                                  href={buildWhatsAppUrl(sup?.phone, msg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={
                                    language === 'hi'
                                      ? 'WhatsApp पर ऑर्डर भेजें'
                                      : 'Send order on WhatsApp'
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#1DD3B0]/50 bg-[#1DD3B0]/12 px-2.5 py-1.5 text-xs font-semibold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0] hover:text-[#0D0F10] transition-colors whitespace-nowrap"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span>{language === 'hi' ? 'WhatsApp ऑर्डर' : 'Order'}</span>
                                </a>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickRestock(act.id, act.item, act.suggestedReorderQty || 10)
                              }
                              className="rounded-lg bg-[#0097B2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00829A] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              +{act.suggestedReorderQty || 10}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {eveningCandidate && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#111417] px-3.5 py-2 text-xs">
                <span className="text-[#475569] dark:text-[#A9B2C0]">
                  {language === 'hi'
                    ? `क्या आज 2 ${eveningCandidate.name} बिके?`
                    : `Did 2 ${eveningCandidate.name} sell today?`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleQuickSale(
                        `eve_${eveningCandidate.id}`,
                        eveningCandidate.id,
                        Math.min(2, eveningCandidate.quantity),
                        eveningCandidate.name
                      );
                      setEveningDismissedId(eveningCandidate.id);
                    }}
                    className="rounded-md bg-[#0097B2] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#00829A] cursor-pointer"
                  >
                    {language === 'hi' ? 'हां, लिखें' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEveningDismissedId(eveningCandidate.id)}
                    className="text-[11px] font-medium text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                  >
                    {language === 'hi' ? 'नहीं' : 'Skip'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Today's Sales & Stock Log (₹) */}
          <div className="lg:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#23272E]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#0097B2]" />
                <h3 className="font-display text-base font-bold text-[#111418] dark:text-white">
                  {language === 'hi' ? 'आज की बिक्री और स्टॉक लॉग' : "Today's Sales & Stock Log"}
                </h3>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#111417] p-0.5 text-[11px]">
                {(
                  [
                    { id: 'all', labelEn: 'All', labelHi: 'सभी' },
                    { id: 'sale', labelEn: 'Sales', labelHi: 'बिक्री' },
                    { id: 'purchase', labelEn: 'Stock In', labelHi: 'स्टॉक' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLogFilter(tab.id)}
                    className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                      logFilter === tab.id
                        ? 'bg-white dark:bg-[#1E242C] text-[#111418] dark:text-white shadow-xs'
                        : 'text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white'
                    }`}
                  >
                    {language === 'hi' ? tab.labelHi : tab.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Sales vs Stock-In Mini Strip */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#111417] px-3 py-2">
                <p className="text-[10px] font-medium text-[#64748B] dark:text-[#8E96A4]">
                  {language === 'hi' ? 'आज की बिक्री' : "Today's Sales"}
                </p>
                <p className="font-mono text-sm font-bold text-[#16A34A] dark:text-[#2ED47A] tabular-nums">
                  +₹{metrics.revenue.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#111417] px-3 py-2">
                <p className="text-[10px] font-medium text-[#64748B] dark:text-[#8E96A4]">
                  {language === 'hi' ? 'स्टॉक खरीदा' : 'Stock Added'}
                </p>
                <p className="font-mono text-sm font-bold text-[#0097B2] dark:text-[#1DD3B0] tabular-nums">
                  ₹{metrics.stockInValue.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#111417] px-3 py-2">
                <p className="text-[10px] font-medium text-[#64748B] dark:text-[#8E96A4]">
                  {language === 'hi' ? 'कुल एंट्री' : 'Entries'}
                </p>
                <p className="font-mono text-sm font-bold text-[#111418] dark:text-white tabular-nums">
                  {metrics.salesCount} {language === 'hi' ? 'बिक्री' : 'sales'} · {metrics.purchaseCount} {language === 'hi' ? 'इन' : 'in'}
                </p>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-6 text-center space-y-3">
                <p className="text-xs text-[#64748B] dark:text-[#8E96A4]">
                  {transactions.length === 0
                    ? language === 'hi'
                      ? 'अभी तक आज कोई बिक्री दर्ज नहीं हुई — 1-टैप से लिखें:'
                      : 'No sales recorded yet today — tap an item to log a quick sale:'
                    : language === 'hi'
                      ? 'इस फ़िल्टर में अभी कोई एंट्री नहीं है।'
                      : 'No entries match this filter yet.'}
                </p>

                {activeItems.filter((it) => it.quantity > 0).length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {activeItems
                      .filter((it) => it.quantity > 0)
                      .slice(0, 3)
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={busyActionId === `qsale_${item.id}`}
                          onClick={() => handleQuickSale(`qsale_${item.id}`, item.id, 1, item.name)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1DD3B0]/45 bg-[#1DD3B0]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0] hover:text-[#0D0F10] transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="h-3 w-3" />
                          <span>
                            {language === 'hi' ? `1 बिका · ${item.name.split(' ')[0]}` : `Sold 1 ${item.name.split(' ')[0]}`} (₹{item.unitPrice})
                          </span>
                        </button>
                      ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('billing')}
                    className="rounded-lg bg-[#0097B2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00829A] transition-colors cursor-pointer"
                  >
                    {language === 'hi' ? 'बिल बनाएं' : 'Make a Bill'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('chat')}
                    className="rounded-lg border border-[#CBD5E1] dark:border-[#2B3138] px-3 py-1.5 text-xs font-semibold text-[#334155] dark:text-[#D5DBE3] hover:border-[#0097B2] transition-colors cursor-pointer"
                  >
                    {language === 'hi' ? 'बोलकर लिखें' : 'Use Voice'}
                  </button>
                </div>
              </div>
            ) : (
              <ul className="mt-3 flex-1 divide-y divide-[#E2E8F0] dark:divide-[#20242B]">
                {filteredTransactions.slice(0, 10).map((tx) => {
                  const isSale = tx.type === 'sale';
                  const isDiscount = tx.type === 'discount';
                  const matchedItem = items.find((i) => i.id === tx.itemId);
                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProductBadge
                          name={tx.itemName}
                          category={matchedItem?.category || 'packaged'}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111418] dark:text-[#F3F5F7] truncate">
                            {isSale
                              ? language === 'hi'
                                ? 'बिका'
                                : 'Sold'
                              : isDiscount
                                ? language === 'hi'
                                  ? 'ऑफ़र छूट'
                                  : 'Offer'
                                : language === 'hi'
                                  ? 'स्टॉक जुड़ा'
                                  : 'Added'}{' '}
                            {tx.quantity} {matchedItem?.unit || 'units'} · {tx.itemName}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#8E96A4]">
                            {tx.source === 'voice'
                              ? 'Voice'
                              : tx.source === 'bill_ocr'
                                ? 'Scan / Photo'
                                : tx.source === 'pos_billing'
                                  ? 'Quick Bill'
                                  : tx.source === 'offline_sync'
                                    ? 'Offline Sync'
                                    : tx.source === 'manual'
                                      ? 'Manual Entry'
                                      : 'Quick Tap'}
                            {tx.localTime ? ` · ${tx.localTime}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          isSale
                            ? 'text-[#16A34A] dark:text-[#2ED47A]'
                            : isDiscount
                              ? 'text-[#D99B0E] dark:text-[#F5B72F]'
                              : 'text-[#0097B2] dark:text-[#1DD3B0]'
                        }`}
                      >
                        {isSale ? '+' : ''}₹{tx.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* BLOCK 4: Collapsed-by-Default Toggle for Charts & Full Stock List */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#2E343E] bg-white/70 dark:bg-[#15181C] px-4 py-3 text-sm font-semibold text-[#334155] dark:text-[#D1D8E3] hover:border-[#0097B2] hover:text-[#0097B2] dark:hover:text-[#1DD3B0] transition-colors cursor-pointer"
          >
            {detailsExpanded ? (
              <>
                <ChevronUp className="h-4 w-4" />
                <span>
                  {language === 'hi' ? 'चार्ट और पूरी स्टॉक लिस्ट छुपाएं' : 'Hide Charts & All Items'}
                </span>
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" />
                <span>
                  {language === 'hi'
                    ? `चार्ट और पूरी स्टॉक लिस्ट देखें (${activeItems.length} आइटम)`
                    : `Show Charts & All Items (${activeItems.length} items)`}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Collapsible Charts + Full Stock Table */}
        <AnimatePresence>
          {detailsExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden space-y-5"
            >
              {/* Analytics Charts */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Chart 1: Top 5 Fast-Moving Items (Lime-Green Rounded Bars #C8EA60) */}
          <TiltCard
            maxTilt={2.5}
            glowColor="rgba(200, 234, 96, 0.14)"
            className="lg:col-span-4 rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5"
          >
            <div className="flex flex-col justify-between h-full">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#111418] dark:text-white">
                  {language === 'hi' ? 'टॉप 5 तेज़ बिकने वाले आइटम' : 'Top 5 fast-moving items'}
                </h2>
                <span className="font-mono text-[11px] text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                  7d units
                </span>
              </div>

              <div className="mt-5 flex items-end gap-3 h-[175px]">
                {/* Y-Axis Scale */}
                <div className="flex flex-col justify-between h-[148px] pb-1 font-mono text-[10px] text-[#94A3B8] dark:text-[#6E7785] tabular-nums select-none">
                  <span>{topFiveBars.yCeiling}</span>
                  <span>{Math.round(topFiveBars.yCeiling * 0.75)}</span>
                  <span>{Math.round(topFiveBars.yCeiling * 0.5)}</span>
                  <span>{Math.round(topFiveBars.yCeiling * 0.25)}</span>
                  <span>0</span>
                </div>

                {/* Vertical Lime-Green Bars */}
                <div className="flex-1 grid grid-cols-5 gap-2.5 items-end h-full">
                  {topFiveBars.bars.map((bar, idx) => {
                    const isHovered = hoveredBarIdx === idx;
                    return (
                      <div
                        key={bar.id}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        onMouseLeave={() => setHoveredBarIdx(null)}
                        className="relative flex flex-col items-center justify-end h-full cursor-pointer"
                      >
                        <AnimatePresence>
                          {isHovered && (
                            <motion.div
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 4 }}
                              className="absolute -top-7 z-20 whitespace-nowrap rounded-md border border-[#2E343E] bg-[#0D0F10] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C8EA60] shadow-lg"
                            >
                              {bar.value} u · ₹{bar.revenueEst.toLocaleString('en-IN')}
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className="flex w-full items-end justify-center h-[142px]">
                          <motion.div
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                            style={{ height: `${bar.pct}%` }}
                            className={`w-5 sm:w-6 origin-bottom rounded-t-md transition-all duration-150 ${
                              isHovered
                                ? 'bg-[#D9F97A] shadow-[0_0_16px_rgba(200,234,96,0.45)]'
                                : 'bg-[#C8EA60]'
                            }`}
                          />
                        </div>
                        <span className="mt-2 w-full truncate text-center text-[10px] font-medium text-[#64748B] dark:text-[#8E96A4]">
                          {bar.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </TiltCard>

          {/* Chart 2: Monthly Inventory Levels (Golden-Yellow Polyline #E9C846) */}
          <TiltCard
            maxTilt={2.5}
            glowColor="rgba(233, 200, 70, 0.14)"
            className="lg:col-span-5 rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5"
          >
            <div className="flex flex-col justify-between h-full">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#111418] dark:text-white">
                  {language === 'hi' ? 'मासिक स्टॉक मूल्य (₹)' : 'Monthly inventory levels'}
                </h2>
                <span className="font-mono text-[11px] font-semibold text-[#E9C846] tabular-nums">
                  {hoveredLineIdx !== null
                    ? `${monthlySeries.points[hoveredLineIdx].label}: ₹${monthlySeries.points[hoveredLineIdx].value.toLocaleString('en-IN')}`
                    : `₹${metrics.totalStockValue.toLocaleString('en-IN')}`}
                </span>
              </div>

              <div className="mt-4 h-[175px] w-full">
                <svg
                  viewBox="0 0 360 165"
                  className="h-full w-full overflow-visible"
                  role="img"
                  aria-label="Monthly inventory levels chart in Indian Rupees"
                >
                  <defs>
                    <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E9C846" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#E9C846" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Grid Lines + Y Labels */}
                  {[0, 0.25, 0.5, 0.75, 1].map((step, i) => {
                    const y = 132 - step * 114;
                    const labelVal = Math.round(monthlySeries.yMax * step);
                    return (
                      <g key={i}>
                        <line
                          x1="46"
                          y1={y}
                          x2="348"
                          y2={y}
                          className="stroke-[#E2E8F0] dark:stroke-[#23272E]"
                          strokeWidth="1"
                        />
                        <text
                          x="40"
                          y={y + 3}
                          textAnchor="end"
                          className="fill-[#94A3B8] dark:fill-[#6E7785] font-mono text-[9px] tabular-nums"
                        >
                          {labelVal === 0 ? '0' : `${Math.round(labelVal / 1000)}k`}
                        </text>
                      </g>
                    );
                  })}

                  {/* Computed Polyline + Subtle Area Fill */}
                  {(() => {
                    const coords = monthlySeries.points.map((pt, idx) => {
                      const x = 56 + (idx / (monthlySeries.points.length - 1)) * 284;
                      const y = 132 - (pt.value / monthlySeries.yMax) * 114;
                      return { ...pt, x, y };
                    });
                    const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
                    const areaPath = `M ${coords[0].x},132 L ${coords
                      .map((c) => `${c.x},${c.y}`)
                      .join(' L ')} L ${coords[coords.length - 1].x},132 Z`;

                    return (
                      <>
                        <path d={areaPath} fill="url(#goldAreaGrad)" />
                        <polyline
                          fill="none"
                          stroke="#E9C846"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polylinePoints}
                        />
                        {coords.map((c, idx) => {
                          const active = hoveredLineIdx === idx;
                          return (
                            <g
                              key={c.label}
                              onMouseEnter={() => setHoveredLineIdx(idx)}
                              onMouseLeave={() => setHoveredLineIdx(null)}
                              className="cursor-pointer"
                            >
                              <circle cx={c.x} cy={c.y} r="12" fill="transparent" />
                              <circle
                                cx={c.x}
                                cy={c.y}
                                r={active ? 4.5 : 2.6}
                                fill={active ? '#FFFFFF' : '#E9C846'}
                                stroke="#E9C846"
                                strokeWidth="2"
                              />
                              <text
                                x={c.x}
                                y="152"
                                textAnchor="middle"
                                className={`text-[10px] ${
                                  active
                                    ? 'fill-[#E9C846] font-semibold'
                                    : 'fill-[#64748B] dark:fill-[#8E96A4]'
                                }`}
                              >
                                {c.label}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              </div>
            </div>
          </TiltCard>

          {/* Chart 3: Category Breakdown Thick Donut (Exact MediServe 4 Colors) */}
          <TiltCard
            maxTilt={2.5}
            glowColor="rgba(29, 211, 176, 0.16)"
            className="lg:col-span-3 rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5"
          >
            <div className="flex flex-col items-center justify-between h-full">
              <div className="relative flex items-center justify-center my-1">
                <svg
                  viewBox="0 0 120 120"
                  className="h-[132px] w-[132px] -rotate-90 overflow-visible"
                  role="img"
                  aria-label="Category stock distribution donut chart"
                >
                  {categoryDonut.map((slice, idx) => {
                    const isHovered = hoveredSliceIdx === idx;
                    return (
                      <circle
                        key={slice.label}
                        cx="60"
                        cy="60"
                        r={slice.r}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 24 : 21}
                        strokeDasharray={`${slice.length} ${slice.circumference}`}
                        strokeDashoffset={slice.offset}
                        onMouseEnter={() => setHoveredSliceIdx(idx)}
                        onMouseLeave={() => setHoveredSliceIdx(null)}
                        className="transition-all duration-150 cursor-pointer"
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-sm font-bold text-[#111418] dark:text-white tabular-nums">
                    {hoveredSliceIdx !== null
                      ? `${categoryDonut[hoveredSliceIdx].pct}%`
                      : `${activeItems.length}`}
                  </span>
                  <span className="text-[9px] font-medium text-[#64748B] dark:text-[#8E96A4]">
                    {hoveredSliceIdx !== null
                      ? categoryDonut[hoveredSliceIdx].label.split(' ')[0]
                      : language === 'hi' ? 'आइटम' : 'Items'}
                  </span>
                </div>
              </div>

              {/* 2-Column Color Legend matching MediServe */}
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 w-full">
                {categoryDonut.map((slice, idx) => (
                  <div
                    key={slice.label}
                    onMouseEnter={() => setHoveredSliceIdx(idx)}
                    onMouseLeave={() => setHoveredSliceIdx(null)}
                    className="flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#A9B2C0] cursor-pointer truncate"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate">{slice.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </TiltCard>
        </section>

        {/* ROW 3: MediServe "Tracking" Table with Horizontal Stock Level Bars */}
        <section className="rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg font-bold text-[#111418] dark:text-white">
                {language === 'hi' ? 'सभी सामान' : 'All Items'}
              </h2>
              {statusFocus !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFocus('all')}
                  className="rounded-md bg-[#0097B2]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:bg-[#0097B2]/25 cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | ItemCategory)}
                className="h-9 rounded-lg border border-[#CBD5E1] dark:border-[#282E38] bg-[#F8FAFC] dark:bg-[#1B1F26] px-3 text-xs font-medium text-[#111418] dark:text-[#E2E8F0] focus:outline-none focus:border-[#0097B2] cursor-pointer"
              >
                <option value="all">{language === 'hi' ? 'सभी कैटेगरी' : 'All Categories'}</option>
                <option value="dairy">Dairy</option>
                <option value="bakery">Bakery</option>
                <option value="packaged">Packaged</option>
                <option value="staples">Staples</option>
                <option value="beverages">Beverages</option>
                <option value="medical">Medical</option>
              </select>

              <select
                aria-label="Simulate expiry horizon"
                value={dayOffset}
                onChange={(e) => setDayOffset(Number(e.target.value))}
                className="h-9 rounded-lg border border-[#CBD5E1] dark:border-[#282E38] bg-[#F8FAFC] dark:bg-[#1B1F26] px-3 text-xs font-medium text-[#111418] dark:text-[#E2E8F0] focus:outline-none focus:border-[#0097B2] cursor-pointer"
              >
                <option value={0}>{language === 'hi' ? 'आज (Live)' : 'Today (Live)'}</option>
                <option value={2}>{language === 'hi' ? '+2 दिन बाद' : 'Simulate +2 days'}</option>
                <option value={4}>{language === 'hi' ? '+4 दिन बाद' : 'Simulate +4 days'}</option>
                <option value={7}>{language === 'hi' ? '+7 दिन बाद' : 'Simulate +7 days'}</option>
              </select>

              <MagneticButton
                type="button"
                onClick={() => setScanModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1DD3B0] px-3.5 text-xs font-bold text-[#0D0F10] hover:bg-[#17BE9E] hover:shadow-[0_0_16px_rgba(29,211,176,0.35)] transition-all cursor-pointer whitespace-nowrap"
              >
                <ScanBarcode className="h-3.5 w-3.5" />
                <span>{language === 'hi' ? 'स्कैन स्टॉक' : 'Scan Stock'}</span>
              </MagneticButton>

              <MagneticButton
                type="button"
                onClick={() => setActiveTab('chat')}
                className="group inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0097B2] px-3.5 text-xs font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_18px_rgba(0,151,178,0.4)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>{language === 'hi' ? 'वॉइस / बिल' : 'Voice / Bill'}</span>
              </MagneticButton>
            </div>
          </div>

          {isLoadingData ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-lg bg-[#F1F5F9] dark:bg-[#1C2027] animate-pulse"
                />
              ))}
            </div>
          ) : activeItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="font-display text-base font-semibold text-[#111418] dark:text-white">
                {language === 'hi'
                  ? 'स्टॉक खाली है — सैंपल आइटम लोड करें'
                  : 'No stock items yet — load starter inventory'}
              </p>
              <MagneticButton
                type="button"
                onClick={seedStarterStock}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0097B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
              >
                <PackagePlus className="h-4 w-4" />
                <span>{copy.loadSampleStock}</span>
              </MagneticButton>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-y border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#1B1F25] text-xs font-medium text-[#64748B] dark:text-[#8E96A4]">
                    <th className="py-3 pl-3 pr-3">Name</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Expiration Date</th>
                    <th className="py-3 px-3">Stock Level</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-3 text-right">Quick</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#20242B] text-sm">
                  {trackedItems.map((item) => {
                    const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                    const daysStock = item.quantity / Math.max(0.5, item.avgDailySales || 1);
                    const isCritical = item.quantity === 0 || daysLeft <= 1;
                    const isLow = !isCritical && (daysLeft <= 3 || item.quantity <= 4 || daysStock < 2.6);

                    const fillPct = Math.max(
                      10,
                      Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                    );

                    const barColor = isCritical
                      ? '#F04452'
                      : isLow
                        ? '#F5B72F'
                        : '#2ED47A';

                    const statusLabel = isCritical
                      ? daysLeft < 0
                        ? 'Expired'
                        : 'Critical'
                      : isLow
                        ? daysLeft <= 3
                          ? `Expiring (${daysLeft}d)`
                          : 'Low'
                        : 'In Stock';

                    const statusTextColor = isCritical
                      ? 'text-[#F04452]'
                      : isLow
                        ? 'text-[#D99B0E] dark:text-[#F5B72F]'
                        : 'text-[#16A34A] dark:text-[#2ED47A]';

                    return (
                      <tr
                        key={item.id}
                        className="group hover:bg-[#F8FAFC] dark:hover:bg-[#1B1F26] transition-colors"
                      >
                        <td className="py-3.5 pl-3 pr-3">
                          <div className="flex items-center gap-3">
                            <ProductBadge name={item.name} category={item.category} size="sm" />
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-[#111418] dark:text-[#F3F5F7] truncate max-w-[190px]">
                                {item.name}
                              </p>
                              <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                                {item.quantity} {item.unit} · ₹{item.unitPrice}
                                {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[#475569] dark:text-[#B6C0CE] capitalize whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-xs text-[#334155] dark:text-[#D1D8E3] tabular-nums whitespace-nowrap">
                          {formatShortDate(item.expiryDateIso)}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="h-2.5 w-32 sm:w-40 overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#252A33]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                            />
                          </div>
                        </td>
                        <td className={`py-3.5 px-3 text-xs font-semibold whitespace-nowrap ${statusTextColor}`}>
                          {statusLabel}
                        </td>
                        <td className="py-3.5 pl-3 pr-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {daysLeft <= 3 && item.quantity > 0 && item.discountPercent < 10 && (
                              <AnimatedTooltip label="Apply front-counter discount" side="top">
                                <motion.button
                                  type="button"
                                  whileHover={{ scale: 1.06 }}
                                  whileTap={{ scale: 0.94 }}
                                  disabled={busyActionId === item.id}
                                  onClick={() =>
                                    handleApplyDiscount(item.id, item.id, daysLeft <= 1 ? 20 : 10)
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#F5B72F]/16 px-2 text-[11px] font-semibold text-[#D99B0E] dark:text-[#F5B72F] hover:bg-[#F5B72F] hover:text-[#111418] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Tag className="h-3 w-3" />
                                  <span>{daysLeft <= 1 ? '20%' : '10%'}</span>
                                </motion.button>
                              </AnimatedTooltip>
                            )}
                            <AnimatedTooltip label="Record 1 unit sold" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={item.quantity <= 0 || busyActionId === item.id}
                                onClick={() => handleQuickSale(item.id, item.id, 1, item.name)}
                                className="inline-flex h-7 items-center gap-0.5 rounded-md border border-[#CBD5E1] dark:border-[#2D333E] bg-white dark:bg-[#1E222A] px-2 text-[11px] font-semibold text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] hover:text-[#0097B2] disabled:opacity-40 transition-colors cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />1
                              </motion.button>
                            </AnimatedTooltip>
                            <AnimatedTooltip label="Restock +5 units" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={busyActionId === item.id}
                                onClick={() => handleQuickRestock(item.id, item, 5)}
                                className="inline-flex h-7 items-center gap-0.5 rounded-md bg-[#0097B2] px-2 text-[11px] font-semibold text-white hover:bg-[#00829A] transition-colors cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />5
                              </motion.button>
                            </AnimatedTooltip>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ScanStockModal open={scanModalOpen} onClose={() => setScanModalOpen(false)} />
    </div>
  );
};
