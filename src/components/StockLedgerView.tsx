import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Minus,
  PackagePlus,
  Plus,
  Search,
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
} from '../data/shelfLife';
import { ItemCategory } from '../types/shop';
import { WorkspaceToolbar } from './WorkspaceToolbar';

const CATEGORY_OPTIONS: { id: 'all' | ItemCategory; labelEn: string; labelHi: string }[] = [
  { id: 'all', labelEn: 'All', labelHi: 'सभी' },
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
    virtualTodayIso,
    isLoadingData,
    addOrRestockItem,
    recordSale,
    deleteInventoryItem,
    seedStarterStock,
    showToast,
  } = useShop();

  const copy = t(language);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'expiring' | 'low'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  // Add Item Modal State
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
    const q = searchTerm.trim().toLowerCase();
    return items
      .filter((it) => it.status === 'active')
      .filter((it) => {
        if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
        if (q) {
          const matchesName = it.name.toLowerCase().includes(q);
          const matchesLocal = it.localName.toLowerCase().includes(q);
          if (!matchesName && !matchesLocal) return false;
        }
        const daysLeft = diffDaysIso(it.expiryDateIso, virtualTodayIso);
        const daysStock = it.quantity / Math.max(0.5, it.avgDailySales || 1);
        if (statusFilter === 'expiring' && !(it.quantity > 0 && daysLeft <= 4)) return false;
        if (statusFilter === 'low' && !(daysStock < 2.6 || it.quantity <= 4)) return false;
        return true;
      })
      .sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso));
  }, [items, searchTerm, categoryFilter, statusFilter, virtualTodayIso]);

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
    <div className="pb-24 md:pb-16">
      <WorkspaceToolbar />

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
              {copy.navStock}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {language === 'hi'
                ? 'एक्सपायरी के क्रम में सभी आइटम — एक टैप में बिक्री या रीस्टॉक दर्ज करें।'
                : 'Sorted by soonest expiry. Track perishable batches and fast movers without typing dates.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {items.length === 0 && (
              <button
                type="button"
                onClick={seedStarterStock}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C2B] px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <PackagePlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>{copy.loadSampleStock}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{copy.addManual}</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1 overflow-x-auto max-w-full">
              {CATEGORY_OPTIONS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {language === 'hi' ? cat.labelHi : cat.labelEn}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1">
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
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {language === 'hi' ? st.hi : st.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* High-Density Table (Desktop) + Touch Cards (Mobile) */}
        <div className="mt-6">
          {isLoadingData ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] animate-pulse"
                />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-10 text-center">
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {items.length === 0
                  ? language === 'hi'
                    ? 'अभी स्टॉक रजिस्टर खाली है'
                    : 'Your stock ledger is empty'
                  : language === 'hi'
                    ? 'इस खोज से कोई आइटम नहीं मिला'
                    : 'No items match your current filter'}
              </p>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                {items.length === 0
                  ? language === 'hi'
                    ? 'नया आइटम जोड़ें या सैंपल किराना स्टॉक लोड करें।'
                    : 'Add your first item manually, speak in Voice Chat, or load sample kirana stock.'
                  : language === 'hi'
                    ? 'फ़िल्टर बदलकर दोबारा देखें।'
                    : 'Try clearing the search query or switching category.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Data Table */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 pl-5 pr-4">Item</th>
                      <th className="py-3.5 px-4 text-right">Stock</th>
                      <th className="py-3.5 px-4 text-right">Price</th>
                      <th className="py-3.5 px-4">Expiry</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 pl-4 pr-5 text-right">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                    {filteredItems.map((item) => {
                      const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                      const daysStock = item.quantity / Math.max(0.5, item.avgDailySales || 1);
                      const isExpiring = item.quantity > 0 && daysLeft <= 3;
                      const isLow = item.quantity <= 4 || daysStock < 2.6;
                      const effectivePrice = Math.round(
                        item.unitPrice * (1 - (item.discountPercent || 0) / 100)
                      );

                      const statusText =
                        item.quantity === 0
                          ? language === 'hi'
                            ? 'स्टॉक खत्म'
                            : 'Out of Stock'
                          : daysLeft < 0
                            ? language === 'hi'
                              ? 'एक्सपायर हो गया'
                              : 'Expired'
                            : isExpiring
                              ? language === 'hi'
                                ? `${daysLeft} दिन बाकी`
                                : `Expiring (${daysLeft}d)`
                              : isLow
                                ? language === 'hi'
                                  ? 'कम स्टॉक'
                                  : 'Reorder Soon'
                                : language === 'hi'
                                  ? 'ठीक है'
                                  : 'Healthy';

                      const statusColor =
                        item.quantity === 0 || isExpiring || daysLeft < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : isLow
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400';

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                        >
                          <td className="py-3.5 pl-5 pr-4">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              <span className="capitalize">{item.category}</span>
                              {item.localName ? ` · ${item.localName}` : ''}
                              {` · ~${item.avgDailySales}/day`}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {item.quantity} <span className="font-sans text-xs font-normal text-slate-500">{item.unit}</span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className="text-slate-900 dark:text-slate-100 font-medium">
                              ₹{effectivePrice}
                            </span>
                            {item.discountPercent > 0 && (
                              <span className="ml-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                                (-{item.discountPercent}%)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {formatShortDate(item.expiryDateIso)}
                          </td>
                          <td className={`py-3.5 px-4 text-xs font-semibold whitespace-nowrap ${statusColor}`}>
                            {statusText}
                          </td>
                          <td className="py-3.5 pl-4 pr-5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={item.quantity <= 0}
                                onClick={() => recordSale(item.id, 1, 'quick_action')}
                                title="Record 1 sold"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                              >
                                <Minus className="h-3.5 w-3.5" />
                                <span>1 Sale</span>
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
                                title="Add 5 units restock"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>5</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteInventoryItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Touch-Friendly List */}
              <div className="md:hidden space-y-3">
                {filteredItems.map((item) => {
                  const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
                  const isExpiring = item.quantity > 0 && daysLeft <= 3;
                  const isLow = item.quantity <= 4;
                  const statusColor =
                    item.quantity === 0 || isExpiring || daysLeft < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : isLow
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400';

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-950 dark:text-slate-50 truncate">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            <span className="capitalize">{item.category}</span>
                            {' · '}
                            <span className="font-mono tabular-nums">
                              Exp {formatShortDate(item.expiryDateIso)}
                            </span>
                            {' · '}
                            <span className={`font-semibold ${statusColor}`}>
                              {daysLeft < 0 ? 'Expired' : `${daysLeft}d left`}
                            </span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums">
                            {item.quantity} {item.unit}
                          </p>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            ₹{item.unitPrice}
                            {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={item.quantity <= 0}
                            onClick={() => recordSale(item.id, 1, 'quick_action')}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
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
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Restock 5</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteInventoryItem(item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer"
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
      </div>

      {/* Add Manual Stock Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-slate-50">
                  {language === 'hi' ? 'नया स्टॉक आइटम जोड़ें' : 'Add Stock Item'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitItem} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {language === 'hi' ? 'सामान का नाम' : 'Item Name'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Amul Dahi, Harvest Bread, Maggi, Paneer"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  {autoShelfPreview && (
                    <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                      Auto shelf-life detected: {autoShelfPreview.shelfLifeDays} days · Exp{' '}
                      <span className="font-mono">{formatShortDate(autoShelfPreview.computedExpiry)}</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {language === 'hi' ? 'मात्रा' : 'Quantity'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      required
                      value={formQty}
                      onChange={(e) => setFormQty(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {language === 'hi' ? 'इकाई (Unit)' : 'Unit'}
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value)}
                      placeholder={autoShelfPreview?.unit || 'pkts / loaves'}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {language === 'hi' ? 'श्रेणी' : 'Category'}
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as ItemCategory)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {language === 'hi' ? 'MRP (₹)' : 'Price (₹)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder={String(autoShelfPreview?.unitPrice || 40)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {language === 'hi'
                      ? 'एक्सपायरी तारीख (वैकल्पिक — खाली छोड़ें ऑटो के लिए)'
                      : 'Expiry Date (Optional — leave blank for auto shelf-life)'}
                  </label>
                  <input
                    type="date"
                    value={formExpiryIso}
                    onChange={(e) => setFormExpiryIso(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Saving…' : 'Save Item'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
