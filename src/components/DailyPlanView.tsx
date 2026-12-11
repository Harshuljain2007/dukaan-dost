import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Hourglass,
  Mic,
  Minus,
  PackagePlus,
  Plus,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { diffDaysIso, formatShortDate, SHELF_LIFE_TABLE } from '../data/shelfLife';
import { ItemCategory } from '../types/shop';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { AnimatedTooltip, MagneticButton, TiltCard } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';

/* Compact circular progress ring matching the Promage "Project summary" right column */
const MiniProgressRing: React.FC<{ percent: number; color: string }> = ({ percent, color }) => {
  const clamped = Math.max(4, Math.min(100, Math.round(percent)));
  const r = 14;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  return (
    <div className="relative inline-flex h-9 w-9 items-center justify-center shrink-0">
      <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          className="stroke-[#E4D7CE] dark:stroke-[#2E2722]"
          strokeWidth="3"
        />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
        />
      </svg>
      <span className="absolute font-mono text-[9px] font-bold text-[#060606] dark:text-[#F5EFEA] tabular-nums">
        {clamped}%
      </span>
    </div>
  );
};

export const DailyPlanView: React.FC = () => {
  const {
    items,
    transactions,
    dailyActions,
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
  const [taskTab, setTaskTab] = useState<'all' | 'actions' | 'sales' | 'stock_in'>('all');
  const [hoveredBubbleId, setHoveredBubbleId] = useState<string | null>(null);
  const [eveningDismissedId, setEveningDismissedId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const activeItems = useMemo(() => items.filter((it) => it.status === 'active'), [items]);

  const metrics = useMemo(() => {
    const totalUnits = activeItems.reduce((sum, it) => sum + it.quantity, 0);
    const totalStockValue = activeItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
    const salesTx = transactions.filter((tx) => tx.type === 'sale');
    const purchaseTx = transactions.filter((tx) => tx.type === 'purchase');
    const revenue = salesTx.reduce((sum, tx) => sum + tx.totalAmount, 0);
    const stockInValue = purchaseTx.reduce((sum, tx) => sum + tx.totalAmount, 0);
    const urgentActions = dailyActions.filter((a) => a.urgency === 'urgent');
    const reorderActions = dailyActions.filter((a) => a.urgency === 'reorder');
    const healthyCount = Math.max(0, activeItems.length - urgentActions.length - reorderActions.length);
    const healthPct =
      activeItems.length > 0 ? Math.round((healthyCount / activeItems.length) * 100) : 100;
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
      healthyCount,
      healthPct,
    };
  }, [activeItems, transactions, dailyActions]);

  // Semi-circle 180-degree gauge segments (matching Promage "Overall Progress")
  const gaugeMetrics = useMemo(() => {
    const total = Math.max(1, activeItems.length);
    const r = 82;
    const semiCircumference = Math.PI * r;
    const healthyLen = (metrics.healthyCount / total) * semiCircumference;
    const reorderLen = (metrics.reorderCount / total) * semiCircumference;
    const urgentLen = (metrics.urgentCount / total) * semiCircumference;
    return {
      r,
      semiCircumference,
      healthyLen,
      reorderLen,
      urgentLen,
    };
  }, [activeItems.length, metrics.healthyCount, metrics.reorderCount, metrics.urgentCount]);

  // Stacked Bubble Workload Data (matching Promage "Projects Workload")
  const bubbleColumns = useMemo(() => {
    const sorted = [...activeItems]
      .sort((a, b) => b.avgDailySales - a.avgDailySales)
      .slice(0, 6);
    const maxSales = Math.max(4, ...sorted.map((it) => it.avgDailySales || 1));
    return sorted.map((it, idx) => {
      const bubbles = Math.max(2, Math.min(5, Math.round(((it.avgDailySales || 1) / maxSales) * 5)));
      return {
        id: it.id,
        shortName: it.name.split(' ')[0].slice(0, 8),
        fullName: it.name,
        category: it.category,
        dailySales: Math.round(it.avgDailySales || 1),
        qty: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        bubbles,
        isPeak: idx === 0,
      };
    });
  }, [activeItems]);

  // Inventory Summary Table Rows (Filtered by Global Search + Hinglish Aliases + Category + Status Focus)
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

  const salesTransactions = useMemo(
    () => transactions.filter((tx) => tx.type === 'sale'),
    [transactions]
  );

  const stockInTransactions = useMemo(
    () => transactions.filter((tx) => tx.type === 'purchase'),
    [transactions]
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

  return (
    <div className="pb-24 md:pb-12">
      <WorkspaceToolbar
        breadcrumb={language === 'hi' ? 'डैशबोर्ड' : 'Dashboard'}
        title={language === 'hi' ? 'डैशबोर्ड' : 'Dashboard'}
        subtitle={
          language === 'hi'
            ? 'किराना स्टॉक, एक्सपायरी अलर्ट और आज की ₹ बिक्री'
            : 'Real-time shelf health, expiry alerts & daily ₹ ledger'
        }
      />

      <div className="mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-8 space-y-5">
        {/* Section Bar: Overview + White Time-Horizon Pill (Exact Promage Top Strip) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#060606] dark:text-[#F5EFEA]">
            {language === 'hi' ? 'ओवरव्यू' : 'Overview'}
          </h2>

          <div className="flex items-center gap-2.5">
            <select
              aria-label="Simulate expiry horizon"
              value={dayOffset}
              onChange={(e) => setDayOffset(Number(e.target.value))}
              className="h-9 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#1E1A17] px-4 text-xs font-semibold text-[#060606] dark:text-[#F5EFEA] shadow-[0_2px_8px_rgba(6,6,6,0.03)] focus:outline-none focus:border-[#E65F2B] cursor-pointer"
            >
              <option value={0}>{language === 'hi' ? 'आज (Live)' : 'Today (Live)'}</option>
              <option value={2}>{language === 'hi' ? '+2 दिन बाद' : 'Simulate +2 days'}</option>
              <option value={4}>{language === 'hi' ? '+4 दिन बाद' : 'Simulate +4 days'}</option>
              <option value={7}>{language === 'hi' ? '+7 दिन बाद' : 'Simulate +7 days'}</option>
            </select>
          </div>
        </div>

        {/* ROW 1: 4 Pastel-Icon Warm-Ivory KPI Cards (Exact Promage Style) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Lavender Circle — Today's Revenue */}
          <TiltCard
            asButton
            maxTilt={4.5}
            glowColor="rgba(211, 152, 231, 0.25)"
            onClick={() => setTaskTab('sales')}
            className="text-left rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-5 hover:border-[#D398E7]/70 transition-all cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D398E7] text-white shadow-xs transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <p className="mt-4 text-xs font-medium text-[#796C64] dark:text-[#A3968D]">
              {language === 'hi' ? 'आज की कुल बिक्री' : 'Total revenue today'}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#060606] dark:text-[#F5EFEA] tabular-nums">
              ₹{metrics.revenue.toLocaleString('en-IN')}
            </p>
            <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium text-[#1A932E]">
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {metrics.salesCount} {language === 'hi' ? 'बिक्री दर्ज हुई' : 'sales logged today'}
              </span>
            </div>
          </TiltCard>

          {/* Card 2: Coral-Orange Circle — Stock Units */}
          <TiltCard
            asButton
            maxTilt={4.5}
            glowColor="rgba(232, 146, 113, 0.24)"
            onClick={() => {
              setStatusFocus('all');
              setActiveTab('stock');
            }}
            className="text-left rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-5 hover:border-[#E89271]/70 transition-all cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E89271] text-white shadow-xs transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
              <Briefcase className="h-4.5 w-4.5" />
            </div>
            <p className="mt-4 text-xs font-medium text-[#796C64] dark:text-[#A3968D]">
              {language === 'hi' ? 'कुल स्टॉक आइटम' : 'Stock inventory'}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tracking-tight text-[#060606] dark:text-[#F5EFEA] tabular-nums">
                {metrics.totalUnits.toLocaleString('en-IN')}
              </span>
              <span className="font-mono text-xs font-medium text-[#796C64] dark:text-[#9A8E85] tabular-nums">
                /{activeItems.length} SKUs
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium text-[#E65F2B]">
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono tabular-nums truncate">
                ₹{metrics.totalStockValue.toLocaleString('en-IN')} total value
              </span>
            </div>
          </TiltCard>

          {/* Card 3: Sky-Blue Circle — Restocking Alerts */}
          <TiltCard
            asButton
            maxTilt={4.5}
            glowColor="rgba(112, 161, 229, 0.24)"
            onClick={() => setStatusFocus((prev) => (prev === 'reorder' ? 'all' : 'reorder'))}
            className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
              statusFocus === 'reorder'
                ? 'border-[#70A1E5] bg-white dark:bg-[#231F1C] shadow-sm'
                : 'border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] hover:border-[#70A1E5]/70'
            }`}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#70A1E5] text-white shadow-xs transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
              <Clock className="h-4.5 w-4.5" />
            </div>
            <p className="mt-4 text-xs font-medium text-[#796C64] dark:text-[#A3968D]">
              {language === 'hi' ? 'रीस्टॉक अलर्ट' : 'Restock alerts'}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tracking-tight text-[#060606] dark:text-[#F5EFEA] tabular-nums">
                {metrics.reorderCount}
              </span>
              <span className="font-mono text-xs font-medium text-[#796C64] dark:text-[#9A8E85] tabular-nums">
                /{activeItems.length}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium text-[#1A932E]">
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {statusFocus === 'reorder' ? 'Filtered below' : 'Tap to filter low stock'}
              </span>
            </div>
          </TiltCard>

          {/* Card 4: Warm Gold Circle — Expiring Soon */}
          <TiltCard
            asButton
            maxTilt={4.5}
            glowColor="rgba(240, 194, 116, 0.28)"
            onClick={() => setStatusFocus((prev) => (prev === 'urgent' ? 'all' : 'urgent'))}
            className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
              statusFocus === 'urgent'
                ? 'border-[#E65F2B] bg-white dark:bg-[#231F1C] shadow-sm'
                : 'border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] hover:border-[#F0C274]/80'
            }`}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F0C274] text-white shadow-xs transition-transform duration-200 group-hover:scale-110 group-hover:rotate-12">
              <Hourglass className="h-4.5 w-4.5" />
            </div>
            <p className="mt-4 text-xs font-medium text-[#796C64] dark:text-[#A3968D]">
              {language === 'hi' ? 'जल्द एक्सपायरी' : 'Expiring soon'}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-bold tracking-tight text-[#060606] dark:text-[#F5EFEA] tabular-nums">
                {metrics.urgentCount}
              </span>
              <span className="font-mono text-xs font-medium text-[#796C64] dark:text-[#9A8E85] tabular-nums">
                /{activeItems.length}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium text-[#EE201C]">
              <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono tabular-nums truncate">
                ₹{metrics.atRisk.toLocaleString('en-IN')} at shelf risk
              </span>
            </div>
          </TiltCard>
        </section>

        {/* ROW 2: Inventory Summary Table (8 cols) + Overall Shelf Health Semi-Circle Gauge (4 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Inventory Summary Card (Exact Promage "Project summary" style) */}
          <div className="lg:col-span-8 rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-base font-bold text-[#060606] dark:text-[#F5EFEA]">
                  {language === 'hi' ? 'स्टॉक सारांश' : 'Inventory summary'}
                </h2>
                {statusFocus !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setStatusFocus('all')}
                    className="rounded-full bg-[#E65F2B]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#E65F2B] hover:bg-[#E65F2B]/20 cursor-pointer"
                  >
                    Clear filter
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'all' | ItemCategory)}
                  className="h-8 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#241F1C] px-3 text-xs font-medium text-[#060606] dark:text-[#F5EFEA] focus:outline-none focus:border-[#E65F2B] cursor-pointer"
                >
                  <option value="all">{language === 'hi' ? 'सभी कैटेगरी' : 'Category'}</option>
                  <option value="dairy">Dairy</option>
                  <option value="bakery">Bakery</option>
                  <option value="packaged">Packaged</option>
                  <option value="staples">Staples</option>
                  <option value="beverages">Beverages</option>
                  <option value="medical">Medical</option>
                </select>

                <select
                  aria-label="Filter by status"
                  value={statusFocus}
                  onChange={(e) => setStatusFocus(e.target.value as 'all' | 'urgent' | 'reorder')}
                  className="h-8 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#241F1C] px-3 text-xs font-medium text-[#060606] dark:text-[#F5EFEA] focus:outline-none focus:border-[#E65F2B] cursor-pointer"
                >
                  <option value="all">{language === 'hi' ? 'सभी स्थिति' : 'Status'}</option>
                  <option value="urgent">Expiring soon</option>
                  <option value="reorder">Low stock</option>
                </select>

                <MagneticButton
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="group inline-flex h-8 items-center gap-1.5 rounded-full bg-[#E65F2B] px-3.5 text-xs font-semibold text-white hover:bg-[#D55220] hover:shadow-[0_0_16px_rgba(230,95,43,0.35)] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>{language === 'hi' ? 'वॉइस एंट्री' : 'Voice / Bill'}</span>
                </MagneticButton>
              </div>
            </div>

            {isLoadingData ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-12 rounded-xl bg-white/60 dark:bg-[#241F1C] animate-pulse"
                  />
                ))}
              </div>
            ) : activeItems.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
                <p className="font-display text-base font-semibold text-[#060606] dark:text-white">
                  {language === 'hi'
                    ? 'स्टॉक खाली है — सैंपल किराना आइटम लोड करें'
                    : 'No stock items yet — load starter kirana inventory'}
                </p>
                <MagneticButton
                  type="button"
                  onClick={seedStarterStock}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#E65F2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D55220] cursor-pointer"
                >
                  <PackagePlus className="h-4 w-4" />
                  <span>{copy.loadSampleStock}</span>
                </MagneticButton>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2D4CB] dark:border-[#2C2621] text-xs font-semibold text-[#5C5048] dark:text-[#A3968D]">
                      <th className="py-2.5 pr-3">Name</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Expiry date</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-center">Stock</th>
                      <th className="py-2.5 pl-3 text-right">Quick</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DDD5]/70 dark:divide-[#27221E] text-sm">
                    {trackedItems.map((item) => {
                      const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                      const daysStock = item.quantity / Math.max(0.5, item.avgDailySales || 1);
                      const isCritical = item.quantity === 0 || daysLeft <= 1;
                      const isExpiring = !isCritical && daysLeft <= 3;
                      const isLow = !isCritical && !isExpiring && (item.quantity <= 4 || daysStock < 2.6);

                      const fillPct = Math.max(
                        8,
                        Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                      );

                      const ringColor = isCritical
                        ? '#EE201C'
                        : isExpiring
                          ? '#E5AE21'
                          : isLow
                            ? '#E65F2B'
                            : '#1A932E';

                      const statusBadge = isCritical
                        ? {
                            label: daysLeft < 0 ? 'Expired' : 'At risk',
                            cls: 'bg-[#EE201C]/14 text-[#C81B18] dark:text-[#FF7A78]',
                          }
                        : isExpiring
                          ? {
                              label: `Expiring ${daysLeft}d`,
                              cls: 'bg-[#E5AE21]/20 text-[#9B7204] dark:text-[#F5CE62]',
                            }
                          : isLow
                            ? {
                                label: 'Low stock',
                                cls: 'bg-[#E65F2B]/15 text-[#C6491A] dark:text-[#FF956B]',
                              }
                            : {
                                label: 'In stock',
                                cls: 'bg-[#1A932E]/14 text-[#167A26] dark:text-[#5BE073]',
                              };

                      return (
                        <tr
                          key={item.id}
                          className="group hover:bg-white/65 dark:hover:bg-[#241F1B] transition-colors"
                        >
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <ProductBadge name={item.name} category={item.category} size="sm" />
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#060606] dark:text-[#F5EFEA] truncate max-w-[170px]">
                                  {item.name}
                                </p>
                                <p className="text-[11px] font-mono text-[#796C64] dark:text-[#9A8E85] tabular-nums">
                                  {item.quantity} {item.unit} · ₹{item.unitPrice}
                                  {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#4D433C] dark:text-[#BFB5AD] capitalize whitespace-nowrap">
                            {item.category}
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-[#3C332D] dark:text-[#D5CCC5] tabular-nums whitespace-nowrap">
                            {formatShortDate(item.expiryDateIso)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <MiniProgressRing percent={fillPct} color={ringColor} />
                          </td>
                          <td className="py-3 pl-3">
                            <div className="flex items-center justify-end gap-1">
                              {daysLeft <= 3 && item.quantity > 0 && item.discountPercent < 10 && (
                                <AnimatedTooltip label="Apply front-counter discount" side="top">
                                  <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.94 }}
                                    disabled={busyActionId === item.id}
                                    onClick={() =>
                                      handleApplyDiscount(item.id, item.id, daysLeft <= 1 ? 20 : 10)
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-full bg-[#E65F2B]/15 px-2 text-[11px] font-semibold text-[#E65F2B] hover:bg-[#E65F2B] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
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
                                  className="inline-flex h-7 items-center gap-0.5 rounded-full border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#241F1C] px-2 text-[11px] font-semibold text-[#060606] dark:text-[#F5EFEA] hover:border-[#E65F2B] hover:text-[#E65F2B] disabled:opacity-40 transition-colors cursor-pointer"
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
                                  className="inline-flex h-7 items-center gap-0.5 rounded-full bg-[#060606] dark:bg-[#E65F2B] px-2 text-[11px] font-semibold text-white hover:bg-[#E65F2B] transition-colors cursor-pointer"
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
          </div>

          {/* Right: Overall Shelf Health Semi-Circle Gauge (Exact Promage "Overall Progress") */}
          <TiltCard
            maxTilt={3}
            glowColor="rgba(230, 95, 43, 0.14)"
            className="lg:col-span-4 rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-5"
          >
            <div className="flex flex-col justify-between h-full">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#060606] dark:text-[#F5EFEA]">
                  {language === 'hi' ? 'कुल शेल्फ स्वास्थ्य' : 'Overall Progress'}
                </h2>
                <button
                  type="button"
                  onClick={() => setStatusFocus('all')}
                  className="rounded-full bg-white dark:bg-[#241F1C] border border-white/80 dark:border-[#2E2722] px-3 py-1 text-xs font-medium text-[#060606] dark:text-[#F5EFEA] cursor-pointer"
                >
                  {language === 'hi' ? 'सभी' : 'All'}
                </button>
              </div>

              {/* 180° Multi-Segment Semi-Circle Arc Gauge */}
              <div className="my-3 flex flex-col items-center justify-center">
                <svg
                  viewBox="0 0 220 132"
                  className="w-full max-w-[260px] overflow-visible"
                  role="img"
                  aria-label={`Overall shelf health ${metrics.healthPct} percent`}
                >
                  {/* Subtle radial tick marks inside arc */}
                  {Array.from({ length: 19 }).map((_, idx) => {
                    const angle = Math.PI + (idx / 18) * Math.PI;
                    const x1 = 110 + Math.cos(angle) * 66;
                    const y1 = 110 + Math.sin(angle) * 66;
                    const x2 = 110 + Math.cos(angle) * 71;
                    const y2 = 110 + Math.sin(angle) * 71;
                    return (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        className="stroke-[#C9BAB0] dark:stroke-[#3D352E]"
                        strokeWidth={idx % 6 === 0 ? '1.6' : '1'}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Background 180-deg track */}
                  <path
                    d="M 28 110 A 82 82 0 0 1 192 110"
                    fill="none"
                    className="stroke-[#E3D5CC] dark:stroke-[#2D2621]"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />

                  {/* Segment 1: Healthy Green (#1A932E) */}
                  {gaugeMetrics.healthyLen > 0 && (
                    <path
                      d="M 28 110 A 82 82 0 0 1 192 110"
                      fill="none"
                      stroke="#1A932E"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${gaugeMetrics.healthyLen} ${gaugeMetrics.semiCircumference}`}
                      strokeDashoffset={0}
                    />
                  )}

                  {/* Segment 2: Reorder Amber (#E5AE21) */}
                  {gaugeMetrics.reorderLen > 0 && (
                    <path
                      d="M 28 110 A 82 82 0 0 1 192 110"
                      fill="none"
                      stroke="#E5AE21"
                      strokeWidth="12"
                      strokeLinecap="butt"
                      strokeDasharray={`${gaugeMetrics.reorderLen} ${gaugeMetrics.semiCircumference}`}
                      strokeDashoffset={-gaugeMetrics.healthyLen}
                    />
                  )}

                  {/* Segment 3: Expiring Coral-Orange (#E65F2B) */}
                  {gaugeMetrics.urgentLen > 0 && (
                    <path
                      d="M 28 110 A 82 82 0 0 1 192 110"
                      fill="none"
                      stroke="#E65F2B"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${gaugeMetrics.urgentLen} ${gaugeMetrics.semiCircumference}`}
                      strokeDashoffset={-(gaugeMetrics.healthyLen + gaugeMetrics.reorderLen)}
                    />
                  )}

                  <text
                    x="110"
                    y="92"
                    textAnchor="middle"
                    className="fill-[#060606] dark:fill-[#F5EFEA] font-display text-[30px] font-bold tabular-nums"
                  >
                    {metrics.healthPct}%
                  </text>
                  <text
                    x="110"
                    y="110"
                    textAnchor="middle"
                    className="fill-[#796C64] dark:fill-[#A3968D] text-[11px] font-medium"
                  >
                    {language === 'hi' ? 'स्वस्थ स्टॉक' : 'Healthy stock'}
                  </text>

                  <text
                    x="22"
                    y="126"
                    textAnchor="middle"
                    className="fill-[#8E8178] font-mono text-[10px]"
                  >
                    0
                  </text>
                  <text
                    x="198"
                    y="126"
                    textAnchor="middle"
                    className="fill-[#8E8178] font-mono text-[10px]"
                  >
                    100
                  </text>
                </svg>
              </div>

              {/* Bottom 4-Column Metric Row matching Promage Overall Progress */}
              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#E4D7CE] dark:border-[#2C2621]">
                <div>
                  <p className="font-mono text-lg font-bold text-[#060606] dark:text-[#F5EFEA] tabular-nums">
                    {activeItems.length}
                  </p>
                  <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85] truncate">
                    {language === 'hi' ? 'कुल आइटम' : 'Total SKUs'}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-[#1A932E] tabular-nums">
                    {metrics.healthyCount}
                  </p>
                  <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85] truncate">
                    {language === 'hi' ? 'स्वस्थ' : 'Healthy'}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-[#DFA510] tabular-nums">
                    {metrics.reorderCount}
                  </p>
                  <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85] truncate">
                    {language === 'hi' ? 'कम स्टॉक' : 'Low stock'}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-[#E65F2B] tabular-nums">
                    {metrics.urgentCount}
                  </p>
                  <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85] truncate">
                    {language === 'hi' ? 'एक्सपायरी' : 'Expiring'}
                  </p>
                </div>
              </div>
            </div>
          </TiltCard>
        </section>

        {/* ROW 3: Today's Tasks & Sales Log (7 cols) + Fast-Moving Stacked Bubble Workload (5 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Today's Tasks & Sales Log (Exact Promage "Today task" card with underlined tabs & orange checkmarks) */}
          <div className="lg:col-span-7 rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#060606] dark:text-[#F5EFEA]">
                {language === 'hi' ? 'आज के काम और बिक्री लॉग (₹)' : "Today's tasks & sales log"}
              </h3>
              <span className="font-mono text-xs text-[#6B5E55] dark:text-[#A3968D] tabular-nums">
                Sales <strong className="text-[#1A932E]">+₹{metrics.revenue.toLocaleString('en-IN')}</strong>
                {' · '}
                In <strong className="text-[#E65F2B]">₹{metrics.stockInValue.toLocaleString('en-IN')}</strong>
              </span>
            </div>

            {/* Underlined Tabs with Soft-Blue Counter Badges (Exact Promage "Today task" tabs) */}
            <div className="mt-3 flex items-center gap-5 border-b border-[#E2D4CB] dark:border-[#2C2621] overflow-x-auto">
              {(
                [
                  {
                    id: 'all',
                    label: language === 'hi' ? 'सभी' : 'All',
                    count: priorityActions.length + transactions.length,
                  },
                  {
                    id: 'actions',
                    label: language === 'hi' ? 'शेल्फ काम' : 'Shelf moves',
                    count: priorityActions.length,
                  },
                  {
                    id: 'sales',
                    label: language === 'hi' ? 'बिक्री लॉग' : 'Sales log',
                    count: salesTransactions.length,
                  },
                  {
                    id: 'stock_in',
                    label: language === 'hi' ? 'स्टॉक आया' : 'Stock in',
                    count: stockInTransactions.length,
                  },
                ] as const
              ).map((tab) => {
                const active = taskTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTaskTab(tab.id)}
                    className={`relative flex items-center gap-1.5 pb-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'text-[#060606] dark:text-white'
                        : 'text-[#796C64] dark:text-[#9A8E85] hover:text-[#060606] dark:hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#2B5CE6]/12 px-1.5 font-mono text-[10px] font-bold text-[#2B5CE6] dark:text-[#70A1E5] tabular-nums">
                      {tab.count}
                    </span>
                    {active && (
                      <motion.span
                        layoutId="promage-task-tab-underline"
                        className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-[#2B5CE6]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Unified Task + Transaction Rows */}
            <div className="mt-3 flex-1 space-y-1 max-h-[330px] overflow-y-auto pr-0.5">
              {/* Show Shelf Actions when tab is 'all' or 'actions' */}
              {(taskTab === 'all' || taskTab === 'actions') && (
                <AnimatePresence mode="popLayout">
                  {priorityActions.slice(0, taskTab === 'all' ? 3 : 8).map((act) => (
                    <motion.div
                      key={act.id}
                      layout
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-xl px-2 py-2.5 hover:bg-white/70 dark:hover:bg-[#241F1B] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            act.item.discountPercent > 0
                              ? 'bg-[#E65F2B] border-[#E65F2B] text-white'
                              : 'border-[#E65F2B] bg-white dark:bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                        <ProductBadge name={act.item.name} category={act.item.category} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#060606] dark:text-[#F5EFEA] truncate">
                            {language === 'hi' ? act.titleHi : act.titleEn}
                          </p>
                          <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85] truncate">
                            {language === 'hi' ? act.recommendationHi : act.recommendationEn}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {act.suggestedActionType === 'apply_discount' && act.suggestedDiscount && (
                          <button
                            type="button"
                            disabled={act.item.discountPercent >= act.suggestedDiscount}
                            onClick={() =>
                              handleApplyDiscount(act.id, act.item.id, act.suggestedDiscount!)
                            }
                            className="rounded-full bg-[#E65F2B]/14 px-2.5 py-1 text-[11px] font-semibold text-[#E65F2B] hover:bg-[#E65F2B] hover:text-white disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {act.item.discountPercent >= act.suggestedDiscount
                              ? `${act.item.discountPercent}% On`
                              : `Apply ${act.suggestedDiscount}%`}
                          </button>
                        )}
                        {act.suggestedActionType === 'reorder' && act.suggestedReorderQty && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickRestock(act.id, act.item, act.suggestedReorderQty!)
                            }
                            className="rounded-full bg-[#E5AE21]/22 px-2.5 py-1 text-[11px] font-semibold text-[#9B7204] dark:text-[#F5CE62] hover:bg-[#E5AE21] hover:text-[#060606] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Restock +{act.suggestedReorderQty}
                          </button>
                        )}
                        {act.item.quantity > 0 && (
                          <button
                            type="button"
                            onClick={() => handleQuickSale(act.id, act.item.id, 1, act.item.name)}
                            className="rounded-full border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#241F1C] px-2.5 py-1 text-[11px] font-semibold text-[#060606] dark:text-[#F5EFEA] hover:border-[#E65F2B] hover:text-[#E65F2B] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Sold 1
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {/* Show Sales & Stock-In Logs */}
              {(taskTab === 'all' || taskTab === 'sales' || taskTab === 'stock_in') &&
                (taskTab === 'sales'
                  ? salesTransactions
                  : taskTab === 'stock_in'
                    ? stockInTransactions
                    : transactions
                )
                  .slice(0, taskTab === 'all' ? 6 : 12)
                  .map((tx) => {
                    const matchedItem = activeItems.find((it) => it.id === tx.itemId);
                    const sourceTag =
                      tx.source === 'voice'
                        ? 'Voice'
                        : tx.source === 'bill_ocr'
                          ? 'Bill OCR'
                          : tx.source === 'manual'
                            ? 'Manual'
                            : 'Quick';
                    return (
                      <motion.div
                        key={tx.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between gap-2.5 rounded-xl px-2 py-2.5 hover:bg-white/70 dark:hover:bg-[#241F1B] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E65F2B] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                          <ProductBadge
                            name={tx.itemName}
                            category={matchedItem?.category}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#060606] dark:text-[#F5EFEA] truncate">
                              {tx.itemName}
                            </p>
                            <p className="text-[11px] font-mono text-[#796C64] dark:text-[#9A8E85] tabular-nums truncate">
                              {tx.type === 'sale'
                                ? 'Sold'
                                : tx.type === 'purchase'
                                  ? 'Stock in'
                                  : 'Waste'}{' '}
                              · {tx.quantity} qty · {sourceTag}
                              {tx.localTime ? ` · ${tx.localTime}` : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                            tx.type === 'sale'
                              ? 'bg-[#1A932E]/14 text-[#167A26] dark:text-[#5BE073]'
                              : tx.type === 'purchase'
                                ? 'bg-[#E65F2B]/14 text-[#C6491A] dark:text-[#FF956B]'
                                : 'bg-[#EE201C]/14 text-[#C81B18]'
                          }`}
                        >
                          {tx.type === 'sale' ? '+₹' : tx.type === 'purchase' ? '₹' : '-₹'}
                          {tx.totalAmount.toLocaleString('en-IN')}
                        </span>
                      </motion.div>
                    );
                  })}

              {/* Empty state for current tab */}
              {((taskTab === 'actions' && priorityActions.length === 0) ||
                (taskTab === 'sales' && salesTransactions.length === 0) ||
                (taskTab === 'stock_in' && stockInTransactions.length === 0) ||
                (taskTab === 'all' && priorityActions.length === 0 && transactions.length === 0)) && (
                <div className="py-8 text-center space-y-2.5">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-[#1A932E]" />
                  <p className="text-xs text-[#6B5E55] dark:text-[#9A8E85]">
                    {taskTab === 'actions'
                      ? language === 'hi'
                        ? 'आज कोई तत्काल अलर्ट नहीं है।'
                        : 'All shelves look healthy today.'
                      : language === 'hi'
                        ? 'इस टैब में अभी कोई लॉग नहीं है।'
                        : 'No entries logged in this tab yet.'}
                  </p>
                  {activeItems.length > 0 && taskTab !== 'actions' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickSale('log-first-sale', activeItems[0].id, 1, activeItems[0].name)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#E65F2B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D55220] cursor-pointer"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Log 1 {activeItems[0].name} sale</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Compact Evening Catch-Up Strip inside card footer when relevant */}
            {eveningCandidate && (
              <div className="mt-3 pt-3 border-t border-[#E2D4CB] dark:border-[#2C2621] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <ProductBadge
                    name={eveningCandidate.name}
                    category={eveningCandidate.category}
                    size="sm"
                  />
                  <p className="text-xs font-medium text-[#060606] dark:text-[#F5EFEA] truncate">
                    {language === 'hi'
                      ? `क्या आज सभी ${eveningCandidate.quantity} ${eveningCandidate.name} बिक गए?`
                      : `Evening check: Did all ${eveningCandidate.quantity} ${eveningCandidate.name} sell?`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await recordSale(eveningCandidate.id, eveningCandidate.quantity, 'quick_action');
                      showToast(`Marked all ${eveningCandidate.quantity} ${eveningCandidate.name} sold.`);
                    }}
                    className="rounded-full bg-[#E65F2B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#D55220] cursor-pointer"
                  >
                    {copy.allSold}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const half = Math.max(1, Math.floor(eveningCandidate.quantity / 2));
                      await recordSale(eveningCandidate.id, half, 'quick_action');
                      showToast(`Logged ${half} ${eveningCandidate.name} sold.`);
                    }}
                    className="rounded-full bg-white dark:bg-[#241F1C] border border-[#DFD1C8] dark:border-[#342D28] px-2.5 py-1 text-[11px] font-semibold text-[#060606] dark:text-[#F5EFEA] hover:border-[#E65F2B] cursor-pointer"
                  >
                    {copy.soldHalf}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEveningDismissedId(eveningCandidate.id)}
                    className="rounded-full px-2 py-1 text-[11px] font-medium text-[#796C64] hover:text-[#060606] dark:hover:text-white cursor-pointer"
                  >
                    {copy.noneSold}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Fast-Moving Velocity Stacked Bubble Chart (Exact Promage "Projects Workload") */}
          <TiltCard
            maxTilt={3}
            glowColor="rgba(230, 95, 43, 0.14)"
            className="lg:col-span-5 rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-5"
          >
            <div className="flex flex-col justify-between h-full">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#060606] dark:text-[#F5EFEA]">
                    {language === 'hi' ? 'तेज़ बिकने वाले आइटम' : 'Fast-Moving Workload'}
                  </h3>
                  <p className="text-[11px] text-[#796C64] dark:text-[#9A8E85]">
                    {hoveredBubbleId
                      ? (() => {
                          const found = bubbleColumns.find((b) => b.id === hoveredBubbleId);
                          return found
                            ? `${found.fullName} · ${found.dailySales}/day · ₹${found.unitPrice}`
                            : 'Daily units sold per SKU';
                        })()
                      : language === 'hi'
                        ? 'रोज़ाना औसत बिक्री (यूनिट/दिन)'
                        : 'Average daily units sold per top SKU'}
                  </p>
                </div>
                <span className="rounded-full bg-white dark:bg-[#241F1C] border border-white/80 dark:border-[#2E2722] px-3 py-1 text-[11px] font-semibold text-[#060606] dark:text-[#F5EFEA] whitespace-nowrap">
                  {language === 'hi' ? 'दैनिक गति' : 'Daily pace'}
                </span>
              </div>

              {bubbleColumns.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-12 text-xs text-[#796C64]">
                  Add items to view daily velocity bubbles
                </div>
              ) : (
                <div className="mt-6 flex items-end justify-between gap-2 sm:gap-3 pt-4 pb-1 px-1">
                  {bubbleColumns.map((col) => {
                    const isHovered = hoveredBubbleId === col.id;
                    return (
                      <div
                        key={col.id}
                        onMouseEnter={() => setHoveredBubbleId(col.id)}
                        onMouseLeave={() => setHoveredBubbleId(null)}
                        className="flex flex-1 flex-col items-center gap-2 cursor-pointer"
                      >
                        <div className="flex flex-col items-center gap-1.5">
                          {/* Top Solid Circle (Coral-Orange for Peak SKU, Jet-Black for others) */}
                          <motion.div
                            whileHover={{ scale: 1.14, y: -2 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                            className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full font-mono text-xs font-bold shadow-xs transition-colors tabular-nums ${
                              col.isPeak
                                ? 'bg-[#E65F2B] text-white shadow-[#E65F2B]/35'
                                : isHovered
                                  ? 'bg-[#E65F2B] text-white'
                                  : 'bg-[#060606] text-white dark:bg-[#F5EFEA] dark:text-[#060606]'
                            }`}
                          >
                            {String(col.dailySales).padStart(2, '0')}
                          </motion.div>

                          {/* Outlined Stacked Circles beneath matching Promage Workload */}
                          {Array.from({ length: Math.max(1, col.bubbles - 1) }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`h-8 w-8 sm:h-9 sm:w-9 rounded-full border transition-colors ${
                                col.isPeak || isHovered
                                  ? 'border-[#E65F2B]/65 bg-[#E65F2B]/6'
                                  : 'border-[#060606]/65 dark:border-[#9A8E85]/65 bg-transparent'
                              }`}
                            />
                          ))}
                        </div>

                        <div className="mt-1 flex flex-col items-center gap-1">
                          <span className="text-[11px] font-semibold text-[#4D433C] dark:text-[#BFB5AD] truncate max-w-[54px]">
                            {col.shortName}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TiltCard>
        </section>
      </div>
    </div>
  );
};
