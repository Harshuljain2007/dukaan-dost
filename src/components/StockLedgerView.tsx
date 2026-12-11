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
            : 'All active SKUs sorted by soonest expiry · Stock bars & ₹ pricing'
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
              className="h-9 rounded-lg border border-[#CBD5E1] dark:border-[#282E38] bg-white dark:bg-[#191D22] px-3.5 text-xs font-medium text-[#111418] dark:text-[#E2E8F0] focus:outline-none focus:border-[#0097B2] cursor-pointer"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {language === 'hi' ? cat.labelHi : cat.labelEn}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#262B33] bg-white dark:bg-[#191D22] p-1">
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
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

          <div className="flex items-center gap-2.5">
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
                ? 'Add an item manually, speak in Voice Chat, or load sample kirana stock.'
                : 'Try clearing the top search bar or switching category.'}
            </p>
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

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#F8FAFC] dark:hover:bg-[#1B1F26] transition-colors"
                      >
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="flex items-center gap-3">
                            <ProductBadge name={item.name} category={item.category} size="md" />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#111418] dark:text-white truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-[#64748B] dark:text-[#8E96A4]">
                                {item.localName ? `${item.localName} · ` : ''}
                                <span className="font-mono tabular-nums">
                                  {item.quantity} {item.unit}
                                </span>
                              </p>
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
                            <AnimatedTooltip label="Record 1 unit sold" side="top">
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
                  {language === 'hi' ? 'नया स्टॉक आइटम जोड़ें' : 'Add Stock Item'}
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
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder={String(autoShelfPreview?.unitPrice || 40)}
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1.5">
                    Expiry Date (Optional — leave blank for auto shelf-life)
                  </label>
                  <input
                    type="date"
                    value={formExpiryIso}
                    onChange={(e) => setFormExpiryIso(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 py-2 font-mono text-sm text-[#111418] dark:text-white"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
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
