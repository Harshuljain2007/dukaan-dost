import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Hourglass,
  Mic,
  Minus,
  Package,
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

const DONUT_COLORS: Record<string, { color: string; labelEn: string; labelHi: string }> = {
  dairy: { color: '#2AD4A5', labelEn: 'Dairy', labelHi: 'डेयरी' },
  packaged: { color: '#4B6BF5', labelEn: 'Packaged', labelHi: 'पैक्ड' },
  bakery: { color: '#F5B731', labelEn: 'Bakery & Staples', labelHi: 'बेकरी व किराना' },
  other: { color: '#F46B96', labelEn: 'Medical & Drinks', labelHi: 'मेडिकल व पेय' },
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
  const [txFilter, setTxFilter] = useState<'all' | 'sale' | 'purchase'>('all');
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);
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
    const atRisk = urgentActions.reduce((sum, a) => sum + a.atRiskValueInr, 0);
    return {
      totalUnits,
      totalStockValue,
      revenue,
      stockInValue,
      atRisk,
      urgentCount: urgentActions.length,
      reorderCount: reorderActions.length,
    };
  }, [activeItems, transactions, dailyActions]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') return transactions;
    return transactions.filter((tx) => tx.type === txFilter);
  }, [transactions, txFilter]);

  // Chart 1: Top 5 Fast-Moving Items (Lime Vertical Bars)
  const topFiveBars = useMemo(() => {
    const sorted = [...activeItems]
      .sort((a, b) => b.avgDailySales - a.avgDailySales)
      .slice(0, 5);
    const maxVal = Math.max(12, ...sorted.map((it) => it.avgDailySales));
    return {
      maxVal: Math.ceil(maxVal / 4) * 4,
      rows: sorted.map((it) => ({
        id: it.id,
        shortName: it.name.split(' ')[0].slice(0, 9),
        fullName: it.name,
        dailySales: it.avgDailySales,
        qty: it.quantity,
      })),
    };
  }, [activeItems]);

  // Chart 2: 6-Month / 6-Period Inventory Value Trend (Golden Yellow Line)
  const trendSeries = useMemo(() => {
    const base = Math.max(1500, metrics.totalStockValue);
    const factors = [0.68, 0.92, 0.76, 1.18, 0.86, 1.0];
    const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Now'];
    const points = factors.map((f, idx) => ({
      label: labels[idx],
      value: Math.round((base * f) / 50) * 50,
    }));
    const maxVal = Math.max(2000, Math.ceil((Math.max(...points.map((p) => p.value)) * 1.15) / 1000) * 1000);
    return { points, maxVal };
  }, [metrics.totalStockValue]);

  // Chart 3: Stock Category Breakdown (4-Color Ring Donut matching reference)
  const donutSegments = useMemo(() => {
    const buckets: Record<string, number> = { dairy: 0, packaged: 0, bakery: 0, other: 0 };
    for (const it of activeItems) {
      if (it.category === 'dairy') buckets.dairy += Math.max(1, it.quantity);
      else if (it.category === 'packaged') buckets.packaged += Math.max(1, it.quantity);
      else if (it.category === 'bakery' || it.category === 'staples') buckets.bakery += Math.max(1, it.quantity);
      else buckets.other += Math.max(1, it.quantity);
    }
    const total = Object.values(buckets).reduce((s, v) => s + v, 0) || 1;
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return Object.entries(buckets).map(([key, count]) => {
      const fraction = count / total;
      const dash = fraction * circumference;
      const seg = {
        key,
        count,
        pct: Math.round(fraction * 100),
        color: DONUT_COLORS[key].color,
        label: language === 'hi' ? DONUT_COLORS[key].labelHi : DONUT_COLORS[key].labelEn,
        dash,
        offset,
        circumference,
      };
      offset += dash;
      return seg;
    });
  }, [activeItems, language]);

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
        breadcrumb={language === 'hi' ? 'स्टॉक ट्रैकिंग' : 'Inventory Tracking'}
        title={language === 'hi' ? 'किराना स्टॉक व एक्सपायरी ट्रैकिंग' : 'Inventory Tracking'}
        subtitle={
          language === 'hi'
            ? 'इन-स्टॉक, रीस्टॉक, जल्द एक्सपायर होने वाला सामान · सभी कीमतें ₹ में'
            : 'In-Stock, Restock, Expiring · Real-time shelf monitoring in ₹ INR'
        }
      />

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-6">
        {/* ROW 1: Top 3 Matte Charcoal KPI Cards with 3D Tilt & Radial Hover Glow */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-5 max-w-4xl">
          {/* KPI 1: Total Items in Stock */}
          <TiltCard
            asButton
            maxTilt={5}
            glowColor="rgba(0, 151, 178, 0.22)"
            onClick={() => {
              setStatusFocus('all');
              setActiveTab('stock');
            }}
            className="text-left rounded-2xl border border-[#E2E5EA] dark:border-[#2B2F36] bg-white dark:bg-gradient-to-br dark:from-[#22252A] dark:to-[#181A1D] p-5 shadow-xs hover:border-[#0097B2]/60 hover:shadow-[0_12px_28px_-12px_rgba(0,151,178,0.28)] transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0097B2]/15 text-[#0097B2] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
                <Package className="h-4 w-4" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#8E95A2] group-hover:text-[#0097B2] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tracking-tight text-[#14171A] dark:text-white tabular-nums">
                {metrics.totalUnits.toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                {language === 'hi' ? 'यूनिट्स' : 'Items'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              {language === 'hi' ? 'कुल स्टॉक मूल्य' : 'Total Stock Value'} ·{' '}
              <span className="font-mono text-[#14171A] dark:text-[#D1D5DB] tabular-nums">
                ₹{metrics.totalStockValue.toLocaleString('en-IN')}
              </span>
            </p>
          </TiltCard>

          {/* KPI 2: Restocking Items */}
          <TiltCard
            asButton
            maxTilt={5}
            glowColor="rgba(232, 201, 71, 0.2)"
            onClick={() => setStatusFocus((prev) => (prev === 'reorder' ? 'all' : 'reorder'))}
            className={`text-left rounded-2xl border p-5 shadow-xs transition-all cursor-pointer ${
              statusFocus === 'reorder'
                ? 'border-[#E8C947] bg-[#FFFBEB] dark:bg-[#242117] shadow-[0_0_20px_rgba(232,201,71,0.18)]'
                : 'border-[#E2E5EA] dark:border-[#2B2F36] bg-white dark:bg-gradient-to-br dark:from-[#22252A] dark:to-[#181A1D] hover:border-[#E8C947]/60 hover:shadow-[0_12px_28px_-12px_rgba(232,201,71,0.22)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8C947]/15 text-[#E8C947] transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#8E95A2] group-hover:text-[#E8C947] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tracking-tight text-[#14171A] dark:text-white tabular-nums">
                {metrics.reorderCount}
              </span>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                {language === 'hi' ? 'कम स्टॉक' : 'Restocking Items'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              {language === 'hi' ? 'तुरंत ऑर्डर अलर्ट' : 'Critical Reorder Alerts'}
            </p>
          </TiltCard>

          {/* KPI 3: Expiring Items */}
          <TiltCard
            asButton
            maxTilt={5}
            glowColor="rgba(56, 189, 248, 0.2)"
            onClick={() => setStatusFocus((prev) => (prev === 'urgent' ? 'all' : 'urgent'))}
            className={`text-left rounded-2xl border p-5 shadow-xs transition-all cursor-pointer ${
              statusFocus === 'urgent'
                ? 'border-[#EF4444] bg-[#FEF2F2] dark:bg-[#261618] shadow-[0_0_20px_rgba(239,68,68,0.18)]'
                : 'border-[#E2E5EA] dark:border-[#2B2F36] bg-white dark:bg-gradient-to-br dark:from-[#22252A] dark:to-[#181A1D] hover:border-[#38BDF8]/60 hover:shadow-[0_12px_28px_-12px_rgba(56,189,248,0.22)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-12">
                <Hourglass className="h-4 w-4" />
              </div>
              <ArrowRight className="h-4 w-4 text-[#8E95A2] group-hover:text-[#38BDF8] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tracking-tight text-[#14171A] dark:text-white tabular-nums">
                {metrics.urgentCount}
              </span>
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                {language === 'hi' ? 'जल्द एक्सपायरी' : 'Expiring Items'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              {language === 'hi' ? 'जोखिम मूल्य' : 'Nearing Expiration'} ·{' '}
              <span className="font-mono text-[#EF4444] dark:text-[#F87171] tabular-nums">
                ₹{metrics.atRisk.toLocaleString('en-IN')}
              </span>
            </p>
          </TiltCard>
        </section>

        {/* ROW 2: 3 Interactive Data Visualization Cards (Exact Reference Palette) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Chart 1: Top 5 Fast-Moving Items — Signature Chartreuse-Lime (#C8E051) Vertical Bars */}
          <TiltCard
            maxTilt={2.8}
            glowColor="rgba(200, 224, 81, 0.14)"
            className="lg:col-span-5 rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#C8E051]/45 transition-colors"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#14171A] dark:text-[#F3F4F6]">
                {language === 'hi' ? 'टॉप 5 तेज़ बिकने वाले आइटम' : 'Top 5 Fast-Moving Items'}
              </h2>
              <span className="font-mono text-[11px] text-[#6B7280] dark:text-[#8E95A2]">
                {hoveredBar || (language === 'hi' ? 'यूनिट/दिन' : 'units / day')}
              </span>
            </div>

            {topFiveBars.rows.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-[#8E95A2]">
                Add items to view sales velocity
              </div>
            ) : (
              <div className="w-full h-48">
                <svg viewBox="0 0 360 178" className="w-full h-full overflow-visible" role="img" aria-label="Top 5 fast moving items bar chart">
                  {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                    const y = 142 - tick * 124;
                    const labelVal = Math.round(topFiveBars.maxVal * tick);
                    return (
                      <g key={tick}>
                        <line
                          x1="30"
                          y1={y}
                          x2="352"
                          y2={y}
                          className="stroke-[#E5E7EB] dark:stroke-[#26292F]"
                          strokeWidth="1"
                        />
                        <text
                          x="22"
                          y={y + 4}
                          textAnchor="end"
                          className="fill-[#6B7280] dark:fill-[#7E8592] font-mono text-[10px]"
                        >
                          {labelVal}
                        </text>
                      </g>
                    );
                  })}

                  {topFiveBars.rows.map((bar, idx) => {
                    const slotW = (352 - 38) / topFiveBars.rows.length;
                    const barW = 24;
                    const x = 38 + idx * slotW + (slotW - barW) / 2;
                    const barH = Math.max(8, (bar.dailySales / topFiveBars.maxVal) * 124);
                    const y = 142 - barH;
                    return (
                      <g
                        key={bar.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredBar(`${bar.fullName}: ${bar.dailySales}/day`)}
                        onMouseLeave={() => setHoveredBar(null)}
                      >
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx="5"
                          fill="#C8E051"
                          className="transition-opacity hover:opacity-85"
                        />
                        <text
                          x={x + barW / 2}
                          y="164"
                          textAnchor="middle"
                          className="fill-[#4B5563] dark:fill-[#9CA3AF] text-[10px] font-medium"
                        >
                          {bar.shortName}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </TiltCard>

          {/* Chart 2: Monthly Inventory Levels — Signature Golden Yellow (#E8C947) Line Chart */}
          <TiltCard
            maxTilt={2.8}
            glowColor="rgba(232, 201, 71, 0.14)"
            className="lg:col-span-4 rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#E8C947]/45 transition-colors"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-sm sm:text-base font-semibold text-[#14171A] dark:text-[#F3F4F6]">
                {language === 'hi' ? 'स्टॉक मूल्य ट्रेंड (₹)' : 'Monthly Inventory Levels (₹)'}
              </h2>
              <span className="font-mono text-[11px] text-[#E8C947] tabular-nums">
                +₹{metrics.revenue.toLocaleString('en-IN')} today
              </span>
            </div>

            <div className="w-full h-48">
              <svg viewBox="0 0 340 178" className="w-full h-full overflow-visible" role="img" aria-label="Monthly inventory value trend chart">
                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                  const y = 142 - tick * 122;
                  const val = Math.round(trendSeries.maxVal * tick);
                  const formatted = val === 0 ? '0' : `₹${(val / 1000).toFixed(1)}k`;
                  return (
                    <g key={tick}>
                      <line
                        x1="44"
                        y1={y}
                        x2="332"
                        y2={y}
                        className="stroke-[#E5E7EB] dark:stroke-[#26292F]"
                        strokeWidth="1"
                      />
                      <text
                        x="38"
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[#6B7280] dark:fill-[#7E8592] font-mono text-[9.5px]"
                      >
                        {formatted}
                      </text>
                    </g>
                  );
                })}

                {(() => {
                  const coords = trendSeries.points.map((pt, i) => {
                    const x = 56 + i * ((324 - 56) / (trendSeries.points.length - 1));
                    const y = 142 - (pt.value / trendSeries.maxVal) * 122;
                    return { x, y, ...pt };
                  });
                  const polylinePts = coords.map((c) => `${c.x},${c.y}`).join(' ');
                  return (
                    <>
                      <polyline
                        fill="none"
                        stroke="#E8C947"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePts}
                      />
                      {coords.map((c) => (
                        <g key={c.label}>
                          <circle cx={c.x} cy={c.y} r="3.2" fill="#E8C947" />
                          <text
                            x={c.x}
                            y="164"
                            textAnchor="middle"
                            className="fill-[#6B7280] dark:fill-[#8E95A2] text-[10px]"
                          >
                            {c.label}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            </div>
          </TiltCard>

          {/* Chart 3: Category Mix — Exact 4-Color Ring Donut (Mint, Blue, Gold, Coral Pink) */}
          <TiltCard
            maxTilt={3.2}
            glowColor="rgba(42, 212, 165, 0.15)"
            className="lg:col-span-3 rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#2AD4A5]/45 transition-colors"
          >
            <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-center pt-1">
              <svg viewBox="0 0 148 148" className="h-36 w-36 -rotate-90" role="img" aria-label="Inventory category distribution donut chart">
                <circle
                  cx="74"
                  cy="74"
                  r="52"
                  fill="none"
                  className="stroke-[#F3F4F6] dark:stroke-[#23262B]"
                  strokeWidth="24"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.key}
                    cx="74"
                    cy="74"
                    r="52"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="24"
                    strokeDasharray={`${seg.dash} ${seg.circumference}`}
                    strokeDashoffset={-seg.offset}
                  />
                ))}
              </svg>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              {donutSegments.map((seg) => (
                <div key={seg.key} className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate text-[#4B5563] dark:text-[#C4C9D2]">
                    {seg.label}
                  </span>
                </div>
              ))}
            </div>
            </div>
          </TiltCard>
        </section>

        {/* ROW 3: Tracking Table with Green / Amber / Red Stock Progress Bars (Exact Reference Match) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-lg font-semibold text-[#14171A] dark:text-white">
                {language === 'hi' ? 'स्टॉक ट्रैकिंग' : 'Tracking'}
              </h2>
              {statusFocus !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFocus('all')}
                  className="text-xs font-medium text-[#0097B2] hover:underline cursor-pointer"
                >
                  {language === 'hi' ? 'सभी दिखाएं' : 'Clear filter'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Category Select (Matches Reference "All Categories v") */}
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | ItemCategory)}
                className="h-9 rounded-lg border border-[#D8DCE2] dark:border-[#2B2F36] bg-white dark:bg-[#191B1E] px-3 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] focus:outline-none focus:border-[#0097B2] cursor-pointer"
              >
                <option value="all">{language === 'hi' ? 'सभी कैटेगरी' : 'All Categories'}</option>
                <option value="dairy">Dairy</option>
                <option value="bakery">Bakery</option>
                <option value="packaged">Packaged</option>
                <option value="staples">Staples</option>
                <option value="beverages">Beverages</option>
                <option value="medical">Medical</option>
              </select>

              {/* Demo Time-Travel Date Select (Matches Reference "Last 7 days v") */}
              <select
                aria-label="Simulate expiry horizon"
                value={dayOffset}
                onChange={(e) => setDayOffset(Number(e.target.value))}
                className="h-9 rounded-lg border border-[#D8DCE2] dark:border-[#2B2F36] bg-white dark:bg-[#191B1E] px-3 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] focus:outline-none focus:border-[#0097B2] cursor-pointer"
              >
                <option value={0}>{language === 'hi' ? 'आज (Today)' : 'Today (Live)'}</option>
                <option value={2}>{language === 'hi' ? '+2 दिन बाद' : 'Simulate +2 days'}</option>
                <option value={4}>{language === 'hi' ? '+4 दिन बाद' : 'Simulate +4 days'}</option>
                <option value={7}>{language === 'hi' ? '+7 दिन बाद' : 'Simulate +7 days'}</option>
              </select>

              <MagneticButton
                type="button"
                onClick={() => setActiveTab('chat')}
                className="group inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0097B2] px-3.5 text-xs font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_16px_rgba(0,151,178,0.38)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Mic className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
                <span>{language === 'hi' ? 'वॉइस / बिल जोड़ें' : 'Voice / Bill Entry'}</span>
              </MagneticButton>
            </div>
          </div>

          {isLoadingData ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] animate-pulse"
                />
              ))}
            </div>
          ) : activeItems.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-8 text-center">
              <p className="font-display text-base font-semibold text-[#14171A] dark:text-white">
                {language === 'hi' ? 'स्टॉक खाली है — सैंपल किराना आइटम लोड करें' : 'No stock items yet — load starter kirana inventory'}
              </p>
              <button
                type="button"
                onClick={seedStarterStock}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#00829A] cursor-pointer"
              >
                <PackagePlus className="h-4 w-4" />
                <span>{copy.loadSampleStock}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E5EA] dark:border-[#23262C] bg-white dark:bg-[#121417]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8F9FA] dark:bg-[#1C1F22] border-b border-[#E5E7EB] dark:border-[#26292F] text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                    <th className="py-3.5 pl-5 pr-4">Name</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Expiration Date</th>
                    <th className="py-3.5 px-4">Stock Level</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 pl-4 pr-5 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F3] dark:divide-[#1F2227] text-sm">
                  {trackedItems.map((item) => {
                    const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                    const daysStock = item.quantity / Math.max(0.5, item.avgDailySales || 1);
                    const isCritical = item.quantity === 0 || daysLeft <= 1;
                    const isLowOrExpiring = !isCritical && (daysLeft <= 3 || item.quantity <= 4 || daysStock < 2.6);

                    const fillPct = Math.max(
                      8,
                      Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                    );

                    const barColor = isCritical
                      ? '#EF4444'
                      : isLowOrExpiring
                        ? '#EAB308'
                        : '#22C55E';

                    const statusLabel = isCritical
                      ? daysLeft < 0
                        ? 'Expired'
                        : 'Critical'
                      : isLowOrExpiring
                        ? daysLeft <= 3
                          ? `Expiring (${daysLeft}d)`
                          : 'Low'
                        : 'In Stock';

                    const statusTextClass = isCritical
                      ? 'text-[#EF4444]'
                      : isLowOrExpiring
                        ? 'text-[#EAB308]'
                        : 'text-[#22C55E] dark:text-[#D1D5DB]';

                    return (
                      <tr
                        key={item.id}
                        className="group/row hover:bg-[#F8F9FA] dark:hover:bg-[#191C20] transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-4">
                          <div className="flex items-center gap-3">
                            <ProductBadge name={item.name} category={item.category} size="md" />
                            <div className="min-w-0">
                              <p className="font-medium text-[#14171A] dark:text-[#F3F4F6] truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-[#6B7280] dark:text-[#7E8592] font-mono tabular-nums">
                                {item.quantity} {item.unit} · ₹{item.unitPrice}
                                {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs sm:text-sm text-[#4B5563] dark:text-[#B4BAC4] capitalize">
                          {item.category}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs sm:text-sm text-[#374151] dark:text-[#D1D5DB] tabular-nums whitespace-nowrap">
                          {formatShortDate(item.expiryDateIso)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="h-2.5 w-28 sm:w-36 overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-[#2C3036]">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className={`py-3.5 px-4 text-xs sm:text-sm font-medium whitespace-nowrap ${statusTextClass}`}>
                          {statusLabel}
                        </td>
                        <td className="py-3.5 pl-4 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {daysLeft <= 3 && item.quantity > 0 && item.discountPercent < 10 && (
                              <AnimatedTooltip label="Apply front-counter clearance discount" side="top">
                                <motion.button
                                  type="button"
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.94 }}
                                  disabled={busyActionId === item.id}
                                  onClick={() => handleApplyDiscount(item.id, item.id, daysLeft <= 1 ? 20 : 10)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-1.5 text-xs font-semibold text-[#F87171] hover:bg-[#EF4444]/20 hover:shadow-[0_0_12px_rgba(239,68,68,0.22)] transition-all cursor-pointer whitespace-nowrap"
                                >
                                  <Tag className="h-3 w-3" />
                                  <span>{daysLeft <= 1 ? '20% Off' : '10% Off'}</span>
                                </motion.button>
                              </AnimatedTooltip>
                            )}
                            <AnimatedTooltip label="Record 1 unit sold" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={item.quantity <= 0 || busyActionId === item.id}
                                onClick={() => handleQuickSale(item.id, item.id, 1, item.name)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#D8DCE2] dark:border-[#2C3036] bg-[#F8F9FA] dark:bg-[#1C1F22] px-2.5 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:border-[#0097B2] hover:text-[#0097B2] disabled:opacity-40 transition-all cursor-pointer whitespace-nowrap"
                              >
                                <Minus className="h-3 w-3" />
                                <span>1</span>
                              </motion.button>
                            </AnimatedTooltip>
                            <AnimatedTooltip label="Restock +5 units" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={busyActionId === item.id}
                                onClick={() => handleQuickRestock(item.id, item, 5)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#0097B2]/40 bg-[#0097B2]/15 px-2.5 py-1.5 text-xs font-semibold text-[#0097B2] dark:text-[#38BDF8] hover:bg-[#0097B2]/25 hover:shadow-[0_0_12px_rgba(0,151,178,0.24)] transition-all cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="h-3 w-3" />
                                <span>5</span>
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

        {/* ROW 4: Morning Action Recommendations + Evening Catch-Up & Today's Sales Ledger (₹) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Actionable Morning Alerts (8 cols) */}
          <div className="lg:col-span-8 rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] dark:border-[#26292F]">
              <h3 className="font-display text-base font-semibold text-[#14171A] dark:text-white">
                {language === 'hi' ? 'आज की प्राथमिकता कार्य-सूची' : "Today's Recommended Shelf Moves"}
              </h3>
              <span className="font-mono text-xs text-[#6B7280] dark:text-[#8E95A2] tabular-nums">
                {dailyActions.filter((a) => a.urgency !== 'healthy').length} priority tasks
              </span>
            </div>

            {dailyActions.filter((a) => a.urgency !== 'healthy').length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-[#2AD4A5]" />
                <p className="mt-2 text-sm font-medium text-[#14171A] dark:text-[#E5E7EB]">
                  {language === 'hi' ? 'आज कोई तत्काल अलर्ट नहीं है।' : 'All shelves look healthy today.'}
                </p>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                <div className="mt-3 divide-y divide-[#EEF0F3] dark:divide-[#24272D]">
                  {dailyActions
                    .filter((a) => a.urgency !== 'healthy')
                    .slice(0, 5)
                    .map((act) => (
                      <motion.div
                        key={act.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <ProductBadge
                            name={act.item.name}
                            category={act.item.category}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-semibold ${
                                act.urgency === 'urgent' ? 'text-[#EF4444]' : 'text-[#E8C947]'
                              }`}
                            >
                              {act.urgency === 'urgent' ? copy.urgentExpiry : copy.reorderSoon} · Exp{' '}
                              <span className="font-mono">{formatShortDate(act.item.expiryDateIso)}</span>
                            </p>
                            <p className="mt-0.5 text-sm font-medium text-[#14171A] dark:text-white">
                              {language === 'hi' ? act.titleHi : act.titleEn}
                            </p>
                            <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                              {language === 'hi' ? act.recommendationHi : act.recommendationEn}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {act.suggestedActionType === 'apply_discount' && act.suggestedDiscount && (
                            <MagneticButton
                              type="button"
                              disabled={act.item.discountPercent >= act.suggestedDiscount}
                              onClick={() => handleApplyDiscount(act.id, act.item.id, act.suggestedDiscount!)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0097B2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_14px_rgba(0,151,178,0.35)] disabled:opacity-45 transition-all cursor-pointer whitespace-nowrap"
                            >
                              <Tag className="h-3.5 w-3.5" />
                              <span>
                                {act.item.discountPercent >= act.suggestedDiscount
                                  ? `${act.item.discountPercent}% Active`
                                  : `Apply ${act.suggestedDiscount}%`}
                              </span>
                            </MagneticButton>
                          )}
                          {act.suggestedActionType === 'reorder' && act.suggestedReorderQty && (
                            <MagneticButton
                              type="button"
                              onClick={() => handleQuickRestock(act.id, act.item, act.suggestedReorderQty!)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8E051] px-3 py-1.5 text-xs font-semibold text-[#111315] hover:bg-[#b8d142] hover:shadow-[0_0_14px_rgba(200,224,81,0.35)] transition-all cursor-pointer whitespace-nowrap"
                            >
                              <PackagePlus className="h-3.5 w-3.5" />
                              <span>Restock +{act.suggestedReorderQty}</span>
                            </MagneticButton>
                          )}
                          {act.item.quantity > 0 && (
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.04 }}
                              whileTap={{ scale: 0.94 }}
                              onClick={() => handleQuickSale(act.id, act.item.id, 1, act.item.name)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D8DCE2] dark:border-[#2C3036] px-2.5 py-1.5 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:border-[#0097B2] hover:text-[#0097B2] transition-all cursor-pointer whitespace-nowrap"
                            >
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>Sold 1</span>
                            </motion.button>
                          )}
                        </div>
                      </motion.div>
                    ))}
                </div>
              </AnimatePresence>
            )}
          </div>

          {/* Right: Evening Catch-Up + Today's Sales & Stock Log (₹) (4 cols) */}
          <aside className="lg:col-span-4 space-y-5">
            {eveningCandidate && (
              <TiltCard
                maxTilt={3}
                glowColor="rgba(0, 151, 178, 0.14)"
                className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5"
              >
                <div className="flex items-start gap-3">
                  <ProductBadge
                    name={eveningCandidate.name}
                    category={eveningCandidate.category}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0097B2]">{copy.eveningCheckTitle}</p>
                    <p className="mt-1 text-sm font-semibold text-[#14171A] dark:text-white leading-snug">
                      {language === 'hi'
                        ? `क्या आज सभी ${eveningCandidate.quantity} ${eveningCandidate.name} बिक गए?`
                        : `Did all ${eveningCandidate.quantity} ${eveningCandidate.unit} of ${eveningCandidate.name} sell today?`}
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={async () => {
                      await recordSale(eveningCandidate.id, eveningCandidate.quantity, 'quick_action');
                      showToast(`Marked all ${eveningCandidate.quantity} ${eveningCandidate.name} sold.`);
                    }}
                    className="rounded-lg bg-[#0097B2] py-2 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
                  >
                    {copy.allSold}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={async () => {
                      const half = Math.max(1, Math.floor(eveningCandidate.quantity / 2));
                      await recordSale(eveningCandidate.id, half, 'quick_action');
                      showToast(`Logged ${half} ${eveningCandidate.name} sold.`);
                    }}
                    className="rounded-lg border border-[#D8DCE2] dark:border-[#2C3036] py-2 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:border-[#0097B2] cursor-pointer"
                  >
                    {copy.soldHalf}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setEveningDismissedId(eveningCandidate.id)}
                    className="rounded-lg border border-[#D8DCE2] dark:border-[#2C3036] py-2 text-xs font-medium text-[#6B7280] dark:text-[#8E95A2] hover:text-[#14171A] dark:hover:text-white cursor-pointer"
                  >
                    {copy.noneSold}
                  </motion.button>
                </div>
              </TiltCard>
            )}

            <div className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-[#26292F]">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#14171A] dark:text-white">
                    {language === 'hi' ? 'आज की बिक्री व स्टॉक लॉग (₹)' : "Today's Sales & Stock Log"}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-mono text-[#6B7280] dark:text-[#8E95A2] tabular-nums">
                    Sales <span className="text-[#2AD4A5] font-semibold">+₹{metrics.revenue.toLocaleString('en-IN')}</span>
                    {' · '}
                    Stock In <span className="text-[#0097B2] font-semibold">₹{metrics.stockInValue.toLocaleString('en-IN')}</span>
                  </p>
                </div>
                <span className="font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
                  {transactions.length} {language === 'hi' ? 'एंट्री' : 'logs'}
                </span>
              </div>

              {/* Filter tabs for All / Sales / Stock In */}
              <div className="mt-3 inline-flex w-full rounded-lg border border-[#E2E5EA] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#121417] p-0.5">
                {(
                  [
                    { id: 'all', en: 'All', hi: 'सभी' },
                    { id: 'sale', en: 'Sales', hi: 'बिक्री' },
                    { id: 'purchase', en: 'Stock In', hi: 'स्टॉक आया' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTxFilter(tab.id)}
                    className={`flex-1 rounded-md py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                      txFilter === tab.id
                        ? 'bg-[#0097B2] text-white shadow-xs'
                        : 'text-[#6B7280] dark:text-[#8E95A2] hover:text-[#14171A] dark:hover:text-white'
                    }`}
                  >
                    {language === 'hi' ? tab.hi : tab.en}
                  </button>
                ))}
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="py-6 text-center space-y-2.5">
                  <p className="text-xs text-[#6B7280] dark:text-[#8E95A2]">
                    {transactions.length === 0
                      ? language === 'hi'
                        ? 'अभी तक कोई बिक्री या स्टॉक लॉग नहीं है।'
                        : 'No sales or stock entries recorded yet today.'
                      : language === 'hi'
                        ? 'इस फ़िल्टर में कोई एंट्री नहीं मिली।'
                        : 'No entries in this filter yet.'}
                  </p>
                  {transactions.length === 0 && activeItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickSale(
                          'tx-quick-first',
                          activeItems[0].id,
                          1,
                          activeItems[0].name
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0097B2]/15 border border-[#0097B2]/40 px-3 py-1.5 text-xs font-semibold text-[#0097B2] hover:bg-[#0097B2]/25 transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Log 1 {activeItems[0].name} Sale</span>
                    </button>
                  )}
                </div>
              ) : (
                <ul className="mt-2.5 divide-y divide-[#EEF0F3] dark:divide-[#24272D] max-h-[340px] overflow-y-auto pr-0.5">
                  {filteredTransactions.slice(0, 10).map((tx) => {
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
                      <motion.li
                        key={tx.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between gap-2.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProductBadge
                            name={tx.itemName}
                            category={matchedItem?.category}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#14171A] dark:text-[#F3F4F6] truncate">
                              {tx.itemName}
                            </p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#8E95A2] font-mono tabular-nums truncate">
                              {tx.type === 'sale'
                                ? 'Sold'
                                : tx.type === 'purchase'
                                  ? 'Stock In'
                                  : 'Waste'}{' '}
                              · {tx.quantity} qty · {sourceTag}
                              {tx.localTime ? ` · ${tx.localTime}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                            tx.type === 'sale'
                              ? 'text-[#16A34A] dark:text-[#2AD4A5]'
                              : tx.type === 'purchase'
                                ? 'text-[#0097B2] dark:text-[#38BDF8]'
                                : 'text-[#E8C947]'
                          }`}
                        >
                          {tx.type === 'sale' ? '+₹' : tx.type === 'purchase' ? '₹' : '-₹'}
                          {tx.totalAmount.toLocaleString('en-IN')}
                        </span>
                      </motion.li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
};
