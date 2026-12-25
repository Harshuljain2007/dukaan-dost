import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Layers,
  MessageCircle,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  ScanBarcode,
  Tag,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import {
  addDaysIso,
  diffDaysIso,
  formatShortDate,
  getTodayIso,
  lookupShelfLife,
  SHELF_LIFE_TABLE,
} from '../data/shelfLife';
import {
  buildSupplierReorderWhatsAppMessage,
  buildWhatsAppUrl,
  effectiveCostPrice,
  findBestSupplierForItem,
  getNormalizedBatches,
} from '../lib/analytics';
import { InventoryItem, ItemCategory } from '../types/shop';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { AnimatedTooltip, MagneticButton } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';
import { ScanStockModal } from './ScanStockModal';

const CATEGORY_OPTIONS: { id: 'all' | ItemCategory; labelEn: string; labelHi: string }[] = [
  { id: 'all', labelEn: 'All Categories', labelHi: 'सभी कैटेगरी' },
  { id: 'dairy', labelEn: 'Dairy', labelHi: 'डेयरी' },
  { id: 'bakery', labelEn: 'Bakery', labelHi: 'बेकरी' },
  { id: 'packaged', labelEn: 'Packaged', labelHi: 'पैक्ड' },
  { id: 'staples', labelEn: 'General / Staples', labelHi: 'सामान्य / राशन' },
  { id: 'beverages', labelEn: 'Beverages', labelHi: 'पेय' },
  { id: 'medical', labelEn: 'Medical', labelHi: 'मेडिकल' },
];

export const StockLedgerView: React.FC = () => {
  const {
    items,
    suppliers,
    profile,
    expiryAlerts,
    priceHikeAlerts,
    language,
    globalSearch,
    virtualTodayIso,
    isLoadingData,
    addOrRestockItem,
    updateInventoryItem,
    recordSale,
    applyItemDiscount,
    deleteInventoryItem,
    seedStarterStock,
    showToast,
  } = useShop();

  const copy = t(language);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | '3d' | '7d' | '15d' | 'low'>('all');
  const [expandedBatchesId, setExpandedBatchesId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);

  const [formName, setFormName] = useState('');
  const [formQty, setFormQty] = useState('10');
  const [formUnit, setFormUnit] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formCostPrice, setFormCostPrice] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formGstRate, setFormGstRate] = useState('5');
  const [formCategory, setFormCategory] = useState<ItemCategory>('packaged');
  const [formExpiryIso, setFormExpiryIso] = useState('');
  const [formDiscount, setFormDiscount] = useState('0');
  const [submitting, setSubmitting] = useState(false);

  const tierCounts = useMemo(
    () => ({
      d3: expiryAlerts.filter((a) => a.tier === 'expired' || a.tier === '3d').length,
      d7: expiryAlerts.filter((a) => a.tier === '7d').length,
      d15: expiryAlerts.filter((a) => a.tier === '15d').length,
    }),
    [expiryAlerts]
  );

  const autoShelfPreview = useMemo(() => {
    if (!formName.trim()) return null;
    const match = lookupShelfLife(formName, '', formCategory);
    const computedExpiry = addDaysIso(getTodayIso(0), match.shelfLifeDays);
    return { ...match, computedExpiry };
  }, [formName, formCategory]);

  // Match existing SKU while typing in Add modal to detect purchase price hike in real time
  const matchedExistingForAdd = useMemo(() => {
    if (editingItem) return editingItem;
    const q = formName.trim().toLowerCase();
    const bc = formBarcode.trim().toLowerCase();
    if (!q && !bc) return null;
    return (
      items.find(
        (it) =>
          it.status === 'active' &&
          ((q && (it.name.toLowerCase() === q || it.localName.toLowerCase().includes(q))) ||
            (bc && it.barcode && it.barcode.toLowerCase() === bc))
      ) || null
    );
  }, [editingItem, formName, formBarcode, items]);

  const livePriceHikePreview = useMemo(() => {
    if (!matchedExistingForAdd) return null;
    const prevCost = effectiveCostPrice(matchedExistingForAdd);
    const enteredCost = Number(formCostPrice);
    if (!enteredCost || enteredCost <= prevCost) return null;
    const diffInr = +(enteredCost - prevCost).toFixed(2);
    const diffPct = Math.round((diffInr / prevCost) * 100);
    return { prevCost, enteredCost, diffInr, diffPct };
  }, [matchedExistingForAdd, formCostPrice]);

  const filteredItems = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return items
      .filter((it) => it.status === 'active')
      .filter((it) => {
        if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
        if (q) {
          const matchesName = it.name.toLowerCase().includes(q);
          const matchesLocal = it.localName.toLowerCase().includes(q);
          const matchesCat = it.category.toLowerCase().includes(q);
          const matchesBarcode = (it.barcode || '').toLowerCase().includes(q);
          const matchesAlias =
            !matchesName &&
            !matchesLocal &&
            !matchesCat &&
            SHELF_LIFE_TABLE.some(
              (entry) =>
                (entry.canonicalName.toLowerCase() === it.name.toLowerCase() ||
                  it.name.toLowerCase().includes(entry.canonicalName.toLowerCase().split(' ')[0])) &&
                entry.aliases.some((al) => al.includes(q) || q.includes(al))
            );
          if (!matchesName && !matchesLocal && !matchesCat && !matchesBarcode && !matchesAlias) return false;
        }
        const daysLeft = diffDaysIso(it.expiryDateIso, virtualTodayIso);
        const daysStock = it.quantity / Math.max(0.5, it.avgDailySales || 1);
        if (statusFilter === '3d' && !(it.quantity > 0 && daysLeft <= 3)) return false;
        if (statusFilter === '7d' && !(it.quantity > 0 && daysLeft > 3 && daysLeft <= 7)) return false;
        if (statusFilter === '15d' && !(it.quantity > 0 && daysLeft > 7 && daysLeft <= 15)) return false;
        if (statusFilter === 'low' && !(daysStock < 2.6 || it.quantity <= 4)) return false;
        return true;
      })
      .sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso));
  }, [items, globalSearch, categoryFilter, statusFilter, virtualTodayIso]);

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormName('');
    setFormQty('10');
    setFormUnit('');
    setFormPrice('');
    setFormCostPrice('');
    setFormBarcode('');
    setFormGstRate('5');
    setFormCategory('packaged');
    setFormExpiryIso('');
    setFormDiscount('0');
    setModalOpen(true);
  };

  const handleOpenEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormQty(String(item.quantity));
    setFormUnit(item.unit);
    setFormPrice(String(item.unitPrice));
    setFormCostPrice(String(item.costPrice || Math.max(1, Math.round(item.unitPrice * 0.84))));
    setFormBarcode(item.barcode || '');
    setFormGstRate(String(item.gstRate ?? 5));
    setFormCategory(item.category);
    setFormExpiryIso(item.expiryDateIso);
    setFormDiscount(String(item.discountPercent || 0));
    setModalOpen(true);
  };

  const handleExportCsv = () => {
    const csvCell = (val: string | number) => {
      const str = String(val ?? '');
      const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = [
      'Name',
      'Category',
      'Barcode',
      'Quantity',
      'Unit',
      'MRP (INR)',
      'Cost (INR)',
      'GST %',
      'Discount %',
      'Earliest FEFO Expiry',
      'FEFO Batches',
    ];
    const rows = filteredItems.map((it) => [
      it.name,
      it.category,
      it.barcode || '',
      it.quantity,
      it.unit,
      it.unitPrice,
      it.costPrice ?? Math.round(it.unitPrice * 0.84),
      it.gstRate ?? 0,
      it.discountPercent || 0,
      it.expiryDateIso,
      getNormalizedBatches(it).length,
    ]);
    const csvContent = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dukaan-dost-stock-${getTodayIso(0)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(
      language === 'hi'
        ? `${filteredItems.length} आइटम CSV में डाउनलोड हुए।`
        : `Exported ${filteredItems.length} stock items to CSV.`
    );
  };

  const handleSubmitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || submitting) return;
    setSubmitting(true);
    try {
      if (editingItem) {
        await updateInventoryItem(editingItem.id, {
          name: formName.trim(),
          category: formCategory,
          quantity: Math.max(0, Number(formQty) || 0),
          unit: formUnit.trim() || editingItem.unit,
          unitPrice: Number(formPrice) > 0 ? Number(formPrice) : editingItem.unitPrice,
          costPrice: Number(formCostPrice) > 0 ? Number(formCostPrice) : undefined,
          barcode: formBarcode.trim(),
          gstRate: Number(formGstRate) || 0,
          expiryDateIso: formExpiryIso.trim() || editingItem.expiryDateIso,
          discountPercent: Math.max(0, Math.min(70, Number(formDiscount) || 0)),
        });
      } else {
        const prevCostForHike = matchedExistingForAdd ? effectiveCostPrice(matchedExistingForAdd) : 0;
        const enteredCost = Number(formCostPrice) > 0 ? Number(formCostPrice) : undefined;
        const willTriggerHikeToast =
          Boolean(matchedExistingForAdd && enteredCost && enteredCost > prevCostForHike);

        const added = await addOrRestockItem({
          name: formName.trim(),
          category: autoShelfPreview?.category || formCategory,
          quantity: Math.max(1, Number(formQty) || 1),
          unit: formUnit.trim() || autoShelfPreview?.unit || 'pkts',
          unitPrice: Number(formPrice) > 0 ? Number(formPrice) : autoShelfPreview?.unitPrice,
          costPrice: enteredCost,
          barcode: formBarcode.trim() || undefined,
          gstRate: Number(formGstRate) || 0,
          explicitExpiryIso: formExpiryIso.trim() || undefined,
          source: 'manual',
        });
        if (!willTriggerHikeToast) {
          showToast(
            language === 'hi'
              ? `${added.name} स्टॉक में जुड़ा (FEFO एक्सपायरी ${formatShortDate(added.expiryDateIso)})।`
              : `Saved ${added.name} (FEFO Exp ${formatShortDate(added.expiryDateIso)}).`
          );
        }
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-24 md:pb-12">
      <WorkspaceToolbar
        breadcrumb={language === 'hi' ? 'स्टॉक रजिस्टर' : 'Stock Ledger'}
        title={copy.navStock}
        subtitle={
          language === 'hi'
            ? 'एक्सपायरी के क्रम में सभी आइटम · ₹ INR मूल्य व स्टॉक लेवल'
            : 'All active SKUs sorted by soonest expiry · Stock bars & ₹ pricing'
        }
      />

      <div className="mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-8 space-y-5">
        {/* Smart Expiry 3 / 7 / 15-Day FEFO Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: '3d' as const,
              count: tierCounts.d3,
              labelEn: 'Critical (≤ 3 Days)',
              labelHi: 'अति ज़रूरी (≤ 3 दिन)',
              accent: 'border-[#F04452]/40 bg-[#F04452]/10 text-[#F04452]',
              hintEn: 'Apply 20–30% FEFO clearance discount',
            },
            {
              id: '7d' as const,
              count: tierCounts.d7,
              labelEn: 'Warning (4–7 Days)',
              labelHi: 'चेतावनी (4–7 दिन)',
              accent: 'border-[#E9C846]/40 bg-[#E9C846]/10 text-[#B59214] dark:text-[#E9C846]',
              hintEn: 'Promote front shelf · 15% offer',
            },
            {
              id: '15d' as const,
              count: tierCounts.d15,
              labelEn: 'Watchlist (8–15 Days)',
              labelHi: 'निगरानी (8–15 दिन)',
              accent: 'border-[#0097B2]/40 bg-[#0097B2]/10 text-[#0097B2] dark:text-[#1DD3B0]',
              hintEn: 'Plan bundle & FEFO rotation',
            },
          ].map((tier) => (
            <button
              key={tier.id}
              type="button"
              onClick={() => setStatusFilter(statusFilter === tier.id ? 'all' : tier.id)}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                statusFilter === tier.id
                  ? `${tier.accent} ring-2 ring-[#0097B2]`
                  : 'border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] hover:border-[#0097B2]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111418] dark:text-white">
                  {language === 'hi' ? tier.labelHi : tier.labelEn}
                </span>
                <span className="font-mono text-base font-extrabold tabular-nums">{tier.count}</span>
              </div>
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#8E96A4]">{tier.hintEn}</p>
            </button>
          ))}
        </div>

        {/* Purchase Price Hike Alert Strip */}
        {priceHikeAlerts.length > 0 && (
          <div className="rounded-xl border border-[#F04452]/35 bg-[#F04452]/8 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F04452]">
                <TrendingUp className="h-4 w-4 shrink-0" />
                <span>
                  {language === 'hi'
                    ? `खरीद कीमत बढ़ी अलर्ट (${priceHikeAlerts.length} आइटम)`
                    : `Purchase Price Hike Detected (${priceHikeAlerts.length} SKU${priceHikeAlerts.length > 1 ? 's' : ''})`}
                </span>
              </div>
              <span className="text-[11px] text-[#64748B] dark:text-[#9AA3B2]">
                {language === 'hi' ? 'मार्जिन बचाने के लिए MRP जांचें' : 'Review selling MRP to protect margin'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {priceHikeAlerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-center gap-2.5 rounded-lg border border-[#F04452]/25 bg-white dark:bg-[#15181C] px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-[#111418] dark:text-white">
                    {alert.item.name}
                  </span>
                  <span className="font-mono tabular-nums text-[#F04452] font-bold">
                    ₹{alert.previousCost} → ₹{alert.latestCost} (+{alert.diffPct}%)
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                    Margin {alert.marginAfterHikePct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(alert.item)}
                    className="rounded-md bg-[#0097B2]/15 px-2 py-0.5 text-[11px] font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:bg-[#0097B2] hover:text-white transition-colors cursor-pointer"
                  >
                    {language === 'hi' ? 'MRP बदलें' : 'Update MRP'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ItemCategory)}
              className="h-9 rounded-lg border border-[#CBD5E1] dark:border-[#282E38] bg-white dark:bg-[#191D22] px-3.5 text-xs font-medium text-[#111418] dark:text-[#E2E8F0] focus:outline-none focus:border-[#0097B2] cursor-pointer"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {language === 'hi' ? cat.labelHi : cat.labelEn}
                </option>
              ))}
            </select>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#262B33] bg-white dark:bg-[#191D22] p-1">
              {(
                [
                  { id: 'all', en: 'All', hi: 'सभी' },
                  { id: '3d', en: '≤3d', hi: '≤3 दिन' },
                  { id: '7d', en: '4–7d', hi: '4–7 दिन' },
                  { id: '15d', en: '8–15d', hi: '8–15 दिन' },
                  { id: 'low', en: 'Low Stock', hi: 'कम स्टॉक' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white'
                  }`}
                >
                  {language === 'hi' ? st.hi : st.en}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length === 0 && (
              <button
                type="button"
                onClick={seedStarterStock}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#282E38] bg-white dark:bg-[#191D22] px-3.5 text-xs font-semibold text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] cursor-pointer whitespace-nowrap"
              >
                <PackagePlus className="h-4 w-4 text-[#0097B2]" />
                <span>{copy.loadSampleStock}</span>
              </button>
            )}
            {filteredItems.length > 0 && (
              <AnimatedTooltip label="Download Stock Ledger CSV" side="top">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#282E38] bg-white dark:bg-[#191D22] px-3 text-xs font-semibold text-[#475569] dark:text-[#C4CBD6] hover:border-[#0097B2] hover:text-[#0097B2] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
              </AnimatedTooltip>
            )}
            <MagneticButton
              type="button"
              onClick={() => setScanModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1DD3B0] px-3.5 text-xs font-bold text-[#0D0F10] hover:bg-[#17BE9E] hover:shadow-[0_0_18px_rgba(29,211,176,0.35)] transition-all cursor-pointer whitespace-nowrap"
            >
              <ScanBarcode className="h-4 w-4" />
              <span>{language === 'hi' ? 'स्कैन से जोड़ें' : 'Scan Stock'}</span>
            </MagneticButton>
            <MagneticButton
              type="button"
              onClick={handleOpenAddModal}
              className="group inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0097B2] px-4 text-xs font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_18px_rgba(0,151,178,0.4)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
              <span>{copy.addManual}</span>
            </MagneticButton>
          </div>
        </div>

        {/* High-Density Dark MediServe Table (Desktop) + Touch Cards (Mobile) */}
        {isLoadingData ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-white dark:bg-[#15181C] animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-10 text-center">
            <p className="text-base font-bold text-[#111418] dark:text-white">
              {items.length === 0
                ? language === 'hi'
                  ? 'अभी स्टॉक रजिस्टर खाली है'
                  : 'Your stock ledger is empty'
                : language === 'hi'
                  ? 'इस खोज से कोई आइटम नहीं मिला'
                  : 'No items match your current filter'}
            </p>
            <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#8E96A4]">
              {items.length === 0
                ? 'Scan a product barcode, add an item manually, speak in Voice Chat, or load sample stock.'
                : 'Try clearing the top search bar or switching category.'}
            </p>
            {items.length === 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScanModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1DD3B0] px-4 text-xs font-bold text-[#0D0F10] hover:bg-[#17BE9E] cursor-pointer"
                >
                  <ScanBarcode className="h-4 w-4" />
                  <span>{language === 'hi' ? 'बारकोड / पैकेट स्कैन करें' : 'Scan First Product'}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-[#23272E] bg-[#F8FAFC] dark:bg-[#1B1F25] text-xs font-medium text-[#64748B] dark:text-[#8E96A4]">
                    <th className="py-3.5 pl-4 pr-4">Name</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Price (₹)</th>
                    <th className="py-3.5 px-4">Expiration Date</th>
                    <th className="py-3.5 px-4">Stock Level</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 pl-4 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#20242B] text-sm">
                  {filteredItems.map((item) => {
                    const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                    const daysStock = item.quantity / Math.max(0.5, item.avgDailySales || 1);
                    const isCritical = item.quantity === 0 || daysLeft <= 1;
                    const isLow =
                      !isCritical && (daysLeft <= 3 || item.quantity <= 4 || daysStock < 2.6);

                    const fillPct = Math.max(
                      10,
                      Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                    );
                    const barColor = isCritical
                      ? '#F04452'
                      : isLow
                        ? '#F5B72F'
                        : '#2ED47A';

                    const effectivePrice = Math.round(
                      item.unitPrice * (1 - (item.discountPercent || 0) / 100)
                    );

                    const statusLabel = isCritical
                      ? daysLeft < 0
                        ? 'Expired'
                        : 'Critical'
                      : isLow
                        ? daysLeft <= 3
                          ? `Expiring (${daysLeft}d)`
                          : 'Low'
                        : 'In Stock';

                    const statusColor = isCritical
                      ? 'text-[#F04452]'
                      : isLow
                        ? 'text-[#D99B0E] dark:text-[#F5B72F]'
                        : 'text-[#16A34A] dark:text-[#2ED47A]';

                    const batches = getNormalizedBatches(item);
                    const isExpanded = expandedBatchesId === item.id;
                    const recDiscount = daysLeft <= 3 ? 20 : daysLeft <= 7 ? 15 : 0;

                    return (
                      <React.Fragment key={item.id}>
                      <tr className="hover:bg-[#F8FAFC] dark:hover:bg-[#1B1F26] transition-colors">
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="flex items-center gap-3">
                            <ProductBadge name={item.name} category={item.category} size="md" />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#111418] dark:text-white truncate">
                                {item.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B] dark:text-[#8E96A4]">
                                <span>
                                  {item.localName ? `${item.localName} · ` : ''}
                                  <span className="font-mono tabular-nums">
                                    {item.quantity} {item.unit}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setExpandedBatchesId(isExpanded ? null : item.id)}
                                  className="inline-flex items-center gap-0.5 rounded bg-[#0097B2]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#0097B2] dark:text-[#1DD3B0] cursor-pointer"
                                >
                                  <Layers className="h-2.5 w-2.5" />
                                  <span>{batches.length} FEFO</span>
                                  {isExpanded ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs sm:text-sm text-[#475569] dark:text-[#B6C0CE] capitalize">
                          {item.category}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-[#111418] dark:text-white font-semibold">
                            ₹{effectivePrice}
                          </span>
                          {item.discountPercent > 0 && (
                            <span className="ml-1.5 text-xs text-[#2ED47A] font-semibold">
                              (-{item.discountPercent}%)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#334155] dark:text-[#D1D8E3] tabular-nums whitespace-nowrap">
                          {formatShortDate(item.expiryDateIso)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-2.5 w-32 overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#252A33]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                            />
                          </div>
                        </td>
                        <td className={`py-3.5 px-4 text-xs font-semibold whitespace-nowrap ${statusColor}`}>
                          {statusLabel}
                        </td>
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {recDiscount > 0 && item.discountPercent < recDiscount && (
                              <AnimatedTooltip label={`Apply ${recDiscount}% expiry discount`} side="top">
                                <button
                                  type="button"
                                  onClick={() => applyItemDiscount(item.id, recDiscount)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#E9C846]/40 bg-[#E9C846]/12 px-2 py-1.5 text-[11px] font-bold text-[#B59214] dark:text-[#E9C846] hover:bg-[#E9C846]/25 cursor-pointer"
                                >
                                  <Tag className="h-3 w-3" />
                                  <span>-{recDiscount}%</span>
                                </button>
                              </AnimatedTooltip>
                            )}
                            <AnimatedTooltip label="Record 1 unit sold (FEFO)" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={item.quantity <= 0}
                                onClick={() => recordSale(item.id, 1, 'quick_action')}
                                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] dark:border-[#2D333E] bg-white dark:bg-[#1E222A] px-2.5 py-1.5 text-xs font-semibold text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] hover:text-[#0097B2] disabled:opacity-40 transition-all cursor-pointer whitespace-nowrap"
                              >
                                <Minus className="h-3.5 w-3.5" />
                                <span>1</span>
                              </motion.button>
                            </AnimatedTooltip>
                            <AnimatedTooltip label="Restock +5 units" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={() =>
                                  addOrRestockItem({
                                    name: item.name,
                                    localName: item.localName,
                                    category: item.category,
                                    quantity: 5,
                                    unit: item.unit,
                                    unitPrice: item.unitPrice,
                                    source: 'quick_action',
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md bg-[#0097B2] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#00829A] transition-all cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>5</span>
                              </motion.button>
                            </AnimatedTooltip>
                            {(item.quantity <= 4 || daysStock < 2.6) && (() => {
                              const sup = findBestSupplierForItem(item, suppliers);
                              const orderQty = Math.max(10, Math.ceil((item.avgDailySales || 3) * 5));
                              const waMsg = buildSupplierReorderWhatsAppMessage({
                                supplierName: sup?.name || 'Supplier',
                                shopName: profile?.shopName || 'Dukaan Dost Store',
                                language,
                                lines: [
                                  {
                                    name: item.name,
                                    currentQty: item.quantity,
                                    orderQty,
                                    unit: item.unit,
                                    lastCost: effectiveCostPrice(item),
                                  },
                                ],
                              });
                              return (
                                <AnimatedTooltip
                                  label={`WhatsApp Order to ${sup?.name || 'Supplier'} (+${orderQty} ${item.unit})`}
                                  side="top"
                                >
                                  <a
                                    href={buildWhatsAppUrl(sup?.phone, waMsg)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-md border border-[#1DD3B0]/45 bg-[#1DD3B0]/12 px-2 py-1.5 text-[11px] font-bold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0] hover:text-[#0D0F10] transition-colors whitespace-nowrap"
                                  >
                                    <MessageCircle className="h-3 w-3" />
                                    <span>Order</span>
                                  </a>
                                </AnimatedTooltip>
                              );
                            })()}
                            <AnimatedTooltip label={`Edit ${item.name}`} side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={() => handleOpenEditModal(item)}
                                aria-label={`Edit ${item.name}`}
                                className="inline-flex items-center justify-center rounded-md p-1.5 text-[#64748B] dark:text-[#8E96A4] hover:text-[#0097B2] hover:bg-[#0097B2]/10 transition-colors cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </motion.button>
                            </AnimatedTooltip>
                            <AnimatedTooltip label={`Remove ${item.name}`} side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.1, rotate: -6 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => deleteInventoryItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="inline-flex items-center justify-center rounded-md p-1.5 text-[#64748B] dark:text-[#8E96A4] hover:text-[#F04452] hover:bg-[#F04452]/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </motion.button>
                            </AnimatedTooltip>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#F8FAFC] dark:bg-[#101317]">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-[#0097B2] dark:text-[#1DD3B0]">
                                FEFO Batch Queue (Earliest Sold First):
                              </span>
                              {batches.map((b, idx) => (
                                <span
                                  key={b.batchId}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C34] bg-white dark:bg-[#171B21] px-2.5 py-1 font-mono text-[11px]"
                                >
                                  <span className="font-bold text-[#0097B2]">#{idx + 1}</span>
                                  <span>{b.quantity} {item.unit}</span>
                                  <span className="text-[#64748B]">Exp {formatShortDate(b.expiryDateIso)}</span>
                                </span>
                              ))}
                              {item.barcode && (
                                <span className="ml-auto font-mono text-[11px] text-[#64748B]">
                                  EAN: {item.barcode}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Cards */}
            <div className="md:hidden space-y-3">
              {filteredItems.map((item) => {
                const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                const isCritical = item.quantity === 0 || daysLeft <= 1;
                const isLow = !isCritical && (daysLeft <= 3 || item.quantity <= 4);
                const barColor = isCritical ? '#F04452' : isLow ? '#F5B72F' : '#2ED47A';
                const fillPct = Math.max(
                  10,
                  Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                );

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductBadge name={item.name} category={item.category} size="md" />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#111418] dark:text-white truncate">{item.name}</p>
                          <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8E96A4] capitalize">
                            {item.category} · Exp{' '}
                            <span className="font-mono tabular-nums">{formatShortDate(item.expiryDateIso)}</span>
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-[#111418] dark:text-white tabular-nums">
                          {item.quantity} {item.unit}
                        </p>
                        <p className="font-mono text-xs text-[#64748B] dark:text-[#8E96A4] tabular-nums">₹{item.unitPrice}</p>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#252A33]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                      />
                    </div>

                    <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-[#23272E] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={item.quantity <= 0}
                          onClick={() => recordSale(item.id, 1, 'quick_action')}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#CBD5E1] dark:border-[#2D333E] bg-white dark:bg-[#1E222A] px-3 py-1.5 text-xs font-semibold text-[#111418] dark:text-[#E2E8F0] disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                          <span>Sold 1</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            addOrRestockItem({
                              name: item.name,
                              localName: item.localName,
                              category: item.category,
                              quantity: 5,
                              unit: item.unit,
                              unitPrice: item.unitPrice,
                              source: 'quick_action',
                            })
                          }
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#0097B2] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Restock 5</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          aria-label={`Edit ${item.name}`}
                          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#64748B] hover:text-[#0097B2] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteInventoryItem(item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#64748B] hover:text-[#F04452] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add Stock Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] dark:border-[#262B33] bg-white dark:bg-[#15181C] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] dark:border-[#23272E]">
                <h2 className="font-display text-lg font-bold text-[#111418] dark:text-white">
                  {editingItem
                    ? language === 'hi'
                      ? 'स्टॉक आइटम एडिट करें'
                      : 'Edit Stock Item'
                    : language === 'hi'
                      ? 'नया स्टॉक आइटम जोड़ें'
                      : 'Add Stock Item'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-[#F1F5F9] dark:bg-[#1E222A] text-[#64748B] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitItem} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                    {language === 'hi' ? 'सामान का नाम' : 'Item Name'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Amul Dahi, Harvest Bread, Maggi, Paneer"
                    className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 text-sm text-[#111418] dark:text-white focus:outline-none focus:border-[#0097B2]"
                  />
                  {autoShelfPreview && (
                    <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-[#2ED47A]/25 bg-[#2ED47A]/10 px-3 py-2">
                      <ProductBadge
                        name={formName}
                        category={autoShelfPreview.category}
                        size="sm"
                      />
                      <p className="text-xs font-semibold text-[#16A34A] dark:text-[#2ED47A]">
                        Auto shelf-life: {autoShelfPreview.shelfLifeDays} days · Exp{' '}
                        <span className="font-mono">{formatShortDate(autoShelfPreview.computedExpiry)}</span>
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      required
                      value={formQty}
                      onChange={(e) => setFormQty(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      Unit
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value)}
                      placeholder={autoShelfPreview?.unit || 'pkts / loaves'}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 text-sm text-[#111418] dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      {language === 'hi' ? 'खरीद मूल्य (Purchase Price ₹)' : 'Purchase Price (Cost ₹)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      step="0.5"
                      value={formCostPrice}
                      onChange={(e) => setFormCostPrice(e.target.value)}
                      placeholder={String(
                        matchedExistingForAdd
                          ? effectiveCostPrice(matchedExistingForAdd)
                          : Math.round((Number(formPrice) || autoShelfPreview?.unitPrice || 40) * 0.84)
                      )}
                      className={`w-full min-h-[42px] rounded-lg border bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white focus:outline-none ${
                        livePriceHikePreview
                          ? 'border-[#F04452] focus:border-[#F04452]'
                          : 'border-[#CBD5E1] dark:border-[#2A303B] focus:border-[#0097B2]'
                      }`}
                    />
                    {matchedExistingForAdd && (
                      <p className="mt-1 font-mono text-[10px] text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                        {language === 'hi' ? 'पिछला खरीद रेट:' : 'Last purchase:'} ₹
                        {effectiveCostPrice(matchedExistingForAdd)}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      {language === 'hi' ? 'बिक्री MRP (₹)' : 'Selling MRP (₹)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder={String(
                        matchedExistingForAdd?.unitPrice || autoShelfPreview?.unitPrice || 40
                      )}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white focus:outline-none focus:border-[#0097B2]"
                    />
                  </div>
                </div>

                {livePriceHikePreview && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F04452]/40 bg-[#F04452]/10 px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 text-[#F04452] font-semibold">
                      <TrendingUp className="h-4 w-4 shrink-0" />
                      <span>
                        {language === 'hi'
                          ? `कीमत बढ़ी! ₹${livePriceHikePreview.prevCost} → ₹${livePriceHikePreview.enteredCost} (+₹${livePriceHikePreview.diffInr} / +${livePriceHikePreview.diffPct}%)`
                          : `Price Hike! ₹${livePriceHikePreview.prevCost} → ₹${livePriceHikePreview.enteredCost} (+₹${livePriceHikePreview.diffInr} / +${livePriceHikePreview.diffPct}%)`}
                      </span>
                    </div>
                    {matchedExistingForAdd && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormPrice(
                            String(
                              Math.ceil(matchedExistingForAdd.unitPrice + livePriceHikePreview.diffInr)
                            )
                          )
                        }
                        className="rounded-md bg-[#F04452] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90 cursor-pointer whitespace-nowrap"
                      >
                        {language === 'hi'
                          ? `MRP +₹${livePriceHikePreview.diffInr} करें`
                          : `Match MRP +₹${livePriceHikePreview.diffInr}`}
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      Category
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ItemCategory)}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3 py-2 text-sm text-[#111418] dark:text-white"
                    >
                      <option value="dairy">Dairy</option>
                      <option value="bakery">Bakery</option>
                      <option value="packaged">Packaged</option>
                      <option value="staples">Staples</option>
                      <option value="beverages">Beverages</option>
                      <option value="medical">Medical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      GST Slab (%)
                    </label>
                    <select
                      value={formGstRate}
                      onChange={(e) => setFormGstRate(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3 py-2 text-sm text-[#111418] dark:text-white"
                    >
                      <option value="0">0% (Exempt)</option>
                      <option value="5">5% GST</option>
                      <option value="12">12% GST</option>
                      <option value="18">18% GST</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      Barcode / EAN (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={formBarcode}
                      onChange={(e) => setFormBarcode(e.target.value)}
                      placeholder="8901262010012"
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-xs text-[#111418] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      {editingItem ? 'Discount (%)' : 'Expiry Date (Auto if blank)'}
                    </label>
                    {editingItem ? (
                      <input
                        type="number"
                        min={0}
                        max={70}
                        value={formDiscount}
                        onChange={(e) => setFormDiscount(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white"
                      />
                    ) : (
                      <input
                        type="date"
                        value={formExpiryIso}
                        onChange={(e) => setFormExpiryIso(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-xs text-[#111418] dark:text-white"
                      />
                    )}
                  </div>
                </div>

                {editingItem && (
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                      Expiry Date (FEFO)
                    </label>
                    <input
                      type="date"
                      value={formExpiryIso}
                      onChange={(e) => setFormExpiryIso(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white"
                    />
                  </div>
                )}

                <div className="pt-2 flex items-center justify-between gap-2.5">
                  {!editingItem ? (
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpen(false);
                        setScanModalOpen(true);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1DD3B0]/50 bg-[#1DD3B0]/10 px-3 py-2 text-xs font-semibold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0]/20 cursor-pointer"
                    >
                      <ScanBarcode className="h-3.5 w-3.5" />
                      <span>Use Scanner</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#1E222A] px-4 py-2 text-sm font-medium text-[#64748B] dark:text-[#8E96A4] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <MagneticButton
                      type="submit"
                      disabled={submitting}
                      className="min-h-[40px] rounded-lg bg-[#0097B2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_16px_rgba(0,151,178,0.4)] disabled:opacity-50 transition-all cursor-pointer"
                    >
                      {submitting ? 'Saving…' : editingItem ? 'Update Item' : 'Save Item'}
                    </MagneticButton>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dedicated Live Barcode & AI Pack Scanner Modal */}
      <ScanStockModal open={scanModalOpen} onClose={() => setScanModalOpen(false)} />
    </div>
  );
};
