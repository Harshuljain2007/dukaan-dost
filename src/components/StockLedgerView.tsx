import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Minus,
  PackagePlus,
  Plus,
  Trash2,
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
import { ItemCategory } from '../types/shop';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { AnimatedTooltip, MagneticButton } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';

const CATEGORY_OPTIONS: { id: 'all' | ItemCategory; labelEn: string; labelHi: string }[] = [
  { id: 'all', labelEn: 'All Categories', labelHi: 'सभी कैटेगरी' },
  { id: 'dairy', labelEn: 'Dairy', labelHi: 'डेयरी' },
  { id: 'bakery', labelEn: 'Bakery', labelHi: 'बेकरी' },
  { id: 'packaged', labelEn: 'Packaged', labelHi: 'पैक्ड' },
  { id: 'staples', labelEn: 'Staples', labelHi: 'किराना' },
  { id: 'beverages', labelEn: 'Beverages', labelHi: 'पेय' },
  { id: 'medical', labelEn: 'Medical', labelHi: 'मेडिकल' },
];

export const StockLedgerView: React.FC = () => {
  const {
    items,
    language,
    globalSearch,
    virtualTodayIso,
    isLoadingData,
    addOrRestockItem,
    recordSale,
    deleteInventoryItem,
    seedStarterStock,
    showToast,
  } = useShop();

  const copy = t(language);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'expiring' | 'low'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [formName, setFormName] = useState('');
  const [formQty, setFormQty] = useState('10');
  const [formUnit, setFormUnit] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formCategory, setFormCategory] = useState<ItemCategory>('dairy');
  const [formExpiryIso, setFormExpiryIso] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const autoShelfPreview = useMemo(() => {
    if (!formName.trim()) return null;
    const match = lookupShelfLife(formName, '', formCategory);
    const computedExpiry = addDaysIso(getTodayIso(0), match.shelfLifeDays);
    return { ...match, computedExpiry };
  }, [formName, formCategory]);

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
          if (!matchesName && !matchesLocal && !matchesCat && !matchesAlias) return false;
        }
        const daysLeft = diffDaysIso(it.expiryDateIso, virtualTodayIso);
        const daysStock = it.quantity / Math.max(0.5, it.avgDailySales || 1);
        if (statusFilter === 'expiring' && !(it.quantity > 0 && daysLeft <= 4)) return false;
        if (statusFilter === 'low' && !(daysStock < 2.6 || it.quantity <= 4)) return false;
        return true;
      })
      .sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso));
  }, [items, globalSearch, categoryFilter, statusFilter, virtualTodayIso]);

  const handleOpenAddModal = () => {
    setFormName('');
    setFormQty('10');
    setFormUnit('');
    setFormPrice('');
    setFormCategory('dairy');
    setFormExpiryIso('');
    setModalOpen(true);
  };

  const handleSubmitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || submitting) return;
    setSubmitting(true);
    try {
      const added = await addOrRestockItem({
        name: formName.trim(),
        category: autoShelfPreview?.category || formCategory,
        quantity: Math.max(1, Number(formQty) || 1),
        unit: formUnit.trim() || autoShelfPreview?.unit || 'pkts',
        unitPrice: Number(formPrice) > 0 ? Number(formPrice) : autoShelfPreview?.unitPrice,
        explicitExpiryIso: formExpiryIso.trim() || undefined,
        source: 'manual',
      });
      showToast(
        language === 'hi'
          ? `${added.name} स्टॉक में जुड़ा (एक्सपायरी ${formatShortDate(added.expiryDateIso)})।`
          : `Saved ${added.name} (Expires ${formatShortDate(added.expiryDateIso)}).`
      );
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
            : 'All active SKUs sorted by soonest expiry · Stock rings & ₹ pricing'
        }
      />

      <div className="mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-8 space-y-5">
        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ItemCategory)}
              className="h-9 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#1E1A17] px-4 text-xs font-semibold text-[#060606] dark:text-[#F5EFEA] shadow-[0_2px_8px_rgba(6,6,6,0.03)] focus:outline-none focus:border-[#E65F2B] cursor-pointer"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {language === 'hi' ? cat.labelHi : cat.labelEn}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#1E1A17] p-1 shadow-[0_2px_8px_rgba(6,6,6,0.03)]">
              {(
                [
                  { id: 'all', en: 'All', hi: 'सभी' },
                  { id: 'expiring', en: 'Expiring ≤4d', hi: 'जल्द एक्सपायरी' },
                  { id: 'low', en: 'Low Stock', hi: 'कम स्टॉक' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-[#E65F2B] text-white'
                      : 'text-[#6B5E55] dark:text-[#A3968D] hover:text-[#060606] dark:hover:text-white'
                  }`}
                >
                  {language === 'hi' ? st.hi : st.en}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {items.length === 0 && (
              <button
                type="button"
                onClick={seedStarterStock}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/80 dark:border-[#2E2722] bg-white dark:bg-[#1E1A17] px-4 text-xs font-semibold text-[#060606] dark:text-[#F5EFEA] hover:border-[#E65F2B] cursor-pointer whitespace-nowrap"
              >
                <PackagePlus className="h-4 w-4 text-[#E65F2B]" />
                <span>{copy.loadSampleStock}</span>
              </button>
            )}
            <MagneticButton
              type="button"
              onClick={handleOpenAddModal}
              className="group inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E65F2B] px-4 text-xs font-semibold text-white hover:bg-[#D55220] hover:shadow-[0_0_18px_rgba(230,95,43,0.38)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
              <span>{copy.addManual}</span>
            </MagneticButton>
          </div>
        </div>

        {/* High-Density Warm Ivory Table (Desktop) + Touch Cards (Mobile) */}
        {isLoadingData ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 rounded-2xl bg-[#F5EFEA]/80 dark:bg-[#1C1815] animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-10 text-center">
            <p className="text-base font-bold text-[#060606] dark:text-white">
              {items.length === 0
                ? language === 'hi'
                  ? 'अभी स्टॉक रजिस्टर खाली है'
                  : 'Your stock ledger is empty'
                : language === 'hi'
                  ? 'इस खोज से कोई आइटम नहीं मिला'
                  : 'No items match your current filter'}
            </p>
            <p className="mt-1.5 text-xs text-[#6B5E55] dark:text-[#9A8E85]">
              {items.length === 0
                ? 'Add an item manually, speak in Voice Chat, or load sample kirana stock.'
                : 'Try clearing the top search bar or switching category.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2D4CB] dark:border-[#2C2621] text-xs font-semibold text-[#5C5048] dark:text-[#A3968D]">
                    <th className="py-3.5 pl-4 pr-4">Name</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Price (₹)</th>
                    <th className="py-3.5 px-4">Expiry Date</th>
                    <th className="py-3.5 px-4">Stock Level</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 pl-4 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DDD5]/70 dark:divide-[#27221E] text-sm">
                  {filteredItems.map((item) => {
                    const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                    const daysStock = item.quantity / Math.max(0.5, item.avgDailySales || 1);
                    const isCritical = item.quantity === 0 || daysLeft <= 1;
                    const isExpiring = !isCritical && daysLeft <= 3;
                    const isLow =
                      !isCritical && !isExpiring && (item.quantity <= 4 || daysStock < 2.6);

                    const fillPct = Math.max(
                      8,
                      Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                    );
                    const barColor = isCritical
                      ? '#EE201C'
                      : isExpiring
                        ? '#E5AE21'
                        : isLow
                          ? '#E65F2B'
                          : '#1A932E';

                    const effectivePrice = Math.round(
                      item.unitPrice * (1 - (item.discountPercent || 0) / 100)
                    );

                    const statusBadge = isCritical
                      ? {
                          label: daysLeft < 0 ? 'Expired' : 'At risk',
                          cls: 'bg-[#EE201C]/14 text-[#C81B18] dark:text-[#FF7A78]',
                        }
                      : isExpiring
                        ? {
                            label: `Expiring (${daysLeft}d)`,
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
                        className="hover:bg-white/65 dark:hover:bg-[#241F1B] transition-colors"
                      >
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="flex items-center gap-3">
                            <ProductBadge name={item.name} category={item.category} size="md" />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#060606] dark:text-[#F5EFEA] truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-[#796C64] dark:text-[#9A8E85]">
                                {item.localName ? `${item.localName} · ` : ''}
                                <span className="font-mono tabular-nums">
                                  {item.quantity} {item.unit}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs sm:text-sm text-[#4D433C] dark:text-[#BFB5AD] capitalize">
                          {item.category}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-[#060606] dark:text-[#F5EFEA] font-semibold">
                            ₹{effectivePrice}
                          </span>
                          {item.discountPercent > 0 && (
                            <span className="ml-1.5 text-xs text-[#1A932E] font-semibold">
                              (-{item.discountPercent}%)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#3C332D] dark:text-[#D5CCC5] tabular-nums whitespace-nowrap">
                          {formatShortDate(item.expiryDateIso)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="h-2.5 w-28 overflow-hidden rounded-full bg-[#E3D5CC] dark:bg-[#2D2621]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                        </td>
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <AnimatedTooltip label="Record 1 unit sold" side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.06 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={item.quantity <= 0}
                                onClick={() => recordSale(item.id, 1, 'quick_action')}
                                className="inline-flex items-center gap-1 rounded-full border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#241F1C] px-2.5 py-1.5 text-xs font-semibold text-[#060606] dark:text-[#F5EFEA] hover:border-[#E65F2B] hover:text-[#E65F2B] disabled:opacity-40 transition-all cursor-pointer whitespace-nowrap"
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
                                className="inline-flex items-center gap-1 rounded-full bg-[#060606] dark:bg-[#E65F2B] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#E65F2B] transition-all cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>5</span>
                              </motion.button>
                            </AnimatedTooltip>
                            <AnimatedTooltip label={`Remove ${item.name}`} side="top">
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.1, rotate: -6 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => deleteInventoryItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="inline-flex items-center justify-center rounded-full p-1.5 text-[#796C64] hover:text-[#EE201C] hover:bg-[#EE201C]/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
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

            {/* Mobile Touch Cards */}
            <div className="md:hidden space-y-3">
              {filteredItems.map((item) => {
                const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                const isCritical = item.quantity === 0 || daysLeft <= 1;
                const isLow = !isCritical && (daysLeft <= 3 || item.quantity <= 4);
                const barColor = isCritical ? '#EE201C' : isLow ? '#E5AE21' : '#1A932E';
                const fillPct = Math.max(
                  8,
                  Math.min(100, Math.round((item.quantity / Math.max(12, item.avgDailySales * 4)) * 100))
                );

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/75 dark:border-[#2A2420] bg-[#F5EFEA]/90 dark:bg-[#1C1815] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductBadge name={item.name} category={item.category} size="md" />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#060606] dark:text-white truncate">{item.name}</p>
                          <p className="mt-0.5 text-xs text-[#796C64] dark:text-[#9A8E85] capitalize">
                            {item.category} · Exp{' '}
                            <span className="font-mono tabular-nums">{formatShortDate(item.expiryDateIso)}</span>
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-[#060606] dark:text-white tabular-nums">
                          {item.quantity} {item.unit}
                        </p>
                        <p className="font-mono text-xs text-[#796C64] tabular-nums">₹{item.unitPrice}</p>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E3D5CC] dark:bg-[#2D2621]">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                      />
                    </div>

                    <div className="mt-3 pt-3 border-t border-[#E4D7CE] dark:border-[#2A2420] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={item.quantity <= 0}
                          onClick={() => recordSale(item.id, 1, 'quick_action')}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#241F1C] px-3 py-1.5 text-xs font-semibold text-[#060606] dark:text-[#F5EFEA] disabled:opacity-40 cursor-pointer"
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
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#E65F2B] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Restock 5</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteInventoryItem(item.id)}
                        aria-label={`Delete ${item.name}`}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full text-[#796C64] hover:text-[#EE201C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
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
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-white/80 dark:border-[#2E2722] bg-[#F7F1EC] dark:bg-[#1B1714] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#E2D4CB] dark:border-[#2C2621]">
                <h2 className="font-display text-lg font-bold text-[#060606] dark:text-white">
                  {language === 'hi' ? 'नया स्टॉक आइटम जोड़ें' : 'Add Stock Item'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full bg-white dark:bg-[#241F1C] text-[#6B5E55] hover:text-[#060606] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitItem} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5C5048] dark:text-[#BFB5AD] mb-1.5">
                    {language === 'hi' ? 'सामान का नाम' : 'Item Name'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Amul Dahi, Harvest Bread, Maggi, Paneer"
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#14110F] px-3.5 py-2 text-sm text-[#060606] dark:text-white focus:outline-none focus:border-[#E65F2B]"
                  />
                  {autoShelfPreview && (
                    <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-[#1A932E]/25 bg-[#1A932E]/10 px-3 py-2">
                      <ProductBadge
                        name={formName}
                        category={autoShelfPreview.category}
                        size="sm"
                      />
                      <p className="text-xs font-semibold text-[#167A26] dark:text-[#5BE073]">
                        Auto shelf-life: {autoShelfPreview.shelfLifeDays} days · Exp{' '}
                        <span className="font-mono">{formatShortDate(autoShelfPreview.computedExpiry)}</span>
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C5048] dark:text-[#BFB5AD] mb-1.5">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      required
                      value={formQty}
                      onChange={(e) => setFormQty(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#14110F] px-3.5 py-2 font-mono text-sm text-[#060606] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C5048] dark:text-[#BFB5AD] mb-1.5">
                      Unit
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value)}
                      placeholder={autoShelfPreview?.unit || 'pkts / loaves'}
                      className="w-full min-h-[42px] rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#14110F] px-3.5 py-2 text-sm text-[#060606] dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#5C5048] dark:text-[#BFB5AD] mb-1.5">
                      Category
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ItemCategory)}
                      className="w-full min-h-[42px] rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#14110F] px-3 py-2 text-sm text-[#060606] dark:text-white"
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
                    <label className="block text-xs font-semibold text-[#5C5048] dark:text-[#BFB5AD] mb-1.5">
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder={String(autoShelfPreview?.unitPrice || 40)}
                      className="w-full min-h-[42px] rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#14110F] px-3.5 py-2 font-mono text-sm text-[#060606] dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5C5048] dark:text-[#BFB5AD] mb-1.5">
                    Expiry Date (Optional — leave blank for auto shelf-life)
                  </label>
                  <input
                    type="date"
                    value={formExpiryIso}
                    onChange={(e) => setFormExpiryIso(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#14110F] px-3.5 py-2 font-mono text-sm text-[#060606] dark:text-white"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="min-h-[40px] rounded-full border border-[#DFD1C8] dark:border-[#342D28] bg-white dark:bg-[#241F1C] px-4 py-2 text-sm font-medium text-[#6B5E55] dark:text-[#9A8E85] hover:text-[#060606] dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <MagneticButton
                    type="submit"
                    disabled={submitting}
                    className="min-h-[40px] rounded-full bg-[#E65F2B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#D55220] hover:shadow-[0_0_16px_rgba(230,95,43,0.35)] disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {submitting ? 'Saving…' : 'Save Item'}
                  </MagneticButton>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
