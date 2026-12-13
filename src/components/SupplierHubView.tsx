import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  PackageCheck,
  Phone,
  Plus,
  Sparkles,
  Star,
  TrendingDown,
  Truck,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ItemCategory, PurchaseOrderItem, VALID_CATEGORIES } from '../types/shop';
import {
  buildSupplierReorderWhatsAppMessage,
  buildWhatsAppUrl,
  effectiveCostPrice,
  findBestSupplierForItem,
} from '../lib/analytics';
import { AnimatedCounter, MagneticButton, TiltCard } from './MotionPrimitives';

export const SupplierHubView: React.FC = () => {
  const {
    suppliers,
    purchaseOrders,
    forecasts,
    items,
    profile,
    language,
    addSupplier,
    createPurchaseOrder,
    receivePurchaseOrder,
  } = useShop();

  const shopName = profile?.shopName || 'Dukaan Dost Kirana';

  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [leadTime, setLeadTime] = useState('1');
  const [selectedCategory, setSelectedCategory] = useState<ItemCategory>('packaged');
  const [notes, setNotes] = useState('');

  // Suggested Reorder List grouped from Predictive Inventory engine
  const suggestedReorders = useMemo(
    () => forecasts.filter((f) => f.recommendedReorderQty > 0),
    [forecasts]
  );

  // Purchase Price History aggregated from POs
  const priceHistory = useMemo(() => {
    const rows: Array<{
      itemName: string;
      supplierName: string;
      unitCost: number;
      mrp: number;
      marginPct: number;
      dateIso: string;
    }> = [];
    for (const po of purchaseOrders) {
      for (const li of po.items) {
        const matched = items.find((i) => i.id === li.itemId || i.name === li.itemName);
        const mrp = matched?.unitPrice || Math.round(li.unitCost * 1.18);
        const marginPct = mrp > 0 ? Math.round(((mrp - li.unitCost) / mrp) * 100) : 0;
        rows.push({
          itemName: li.itemName,
          supplierName: po.supplierName,
          unitCost: li.unitCost,
          mrp,
          marginPct,
          dateIso: po.orderDateIso,
        });
      }
    }
    return rows.slice(0, 12);
  }, [purchaseOrders, items]);

  const handleQuickCreatePO = async (supplierId: string) => {
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!sup) return;
    const matchedForecasts = suggestedReorders.filter(
      (f) => f.item.supplierId === sup.id || sup.categories.includes(f.item.category)
    );
    const sourceList = matchedForecasts.length > 0 ? matchedForecasts : suggestedReorders.slice(0, 3);
    if (sourceList.length === 0) return;

    const poItems: PurchaseOrderItem[] = sourceList.slice(0, 6).map((f) => ({
      itemId: f.item.id,
      itemName: f.item.name,
      quantity: Math.max(5, f.recommendedReorderQty),
      unit: f.item.unit,
      unitCost: effectiveCostPrice(f.item),
    }));

    await createPurchaseOrder({ supplierId: sup.id, items: poItems });
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addSupplier({
      name,
      phone,
      city: city || 'Local Mandi',
      categories: [selectedCategory],
      leadTimeDays: Number(leadTime) || 1,
      notes,
    });
    setName('');
    setPhone('');
    setCity('');
    setNotes('');
    setShowAddSupplier(false);
  };

  const openOrdersCount = purchaseOrders.filter((p) => p.status !== 'received').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'hi' ? 'सप्लायर इंटेलिजेंस और परचेज़ ऑर्डर' : 'Supplier Intelligence & Purchase Orders'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#8E98A4]">
            {language === 'hi'
              ? 'थोक सप्लायर, स्मार्ट रीऑर्डर लिस्ट, PO ट्रैकिंग और खरीद कीमत इतिहास एक साथ देखें।'
              : 'Manage wholesale vendors, AI-suggested reorder lists, POs with 1-click FEFO restock, and purchase price history.'}
          </p>
        </div>
        <MagneticButton
          onClick={() => setShowAddSupplier(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#0097B2]/25 hover:bg-[#00829A] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{language === 'hi' ? 'नया सप्लायर' : 'Add Supplier'}</span>
        </MagneticButton>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E98A4]">
            <span>{language === 'hi' ? 'पंजीकृत सप्लायर' : 'Verified Suppliers'}</span>
            <Truck className="h-4 w-4 text-[#0097B2]" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={suppliers.length} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">Avg lead time 1–2 days</p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E98A4]">
            <span>{language === 'hi' ? 'सुझाए गए रीऑर्डर आइटम' : 'Suggested Reorder SKUs'}</span>
            <Sparkles className="h-4 w-4 text-[#E9C846]" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={suggestedReorders.length} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">
            Est. ₹{suggestedReorders.reduce((s, r) => s + r.estimatedReorderCost, 0).toLocaleString('en-IN')} wholesale value
          </p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E98A4]">
            <span>{language === 'hi' ? 'लंबित परचेज़ ऑर्डर' : 'Pending Purchase Orders'}</span>
            <ClipboardList className="h-4 w-4 text-[#1DD3B0]" />
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={openOrdersCount} />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#7E8792]">
            {purchaseOrders.length} total POs logged
          </p>
        </TiltCard>
      </div>

      {/* Suggested Reorder List */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === 'hi' ? 'AI सुझाई गई रीऑर्डर लिस्ट' : 'Smart Suggested Reorder List'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E98A4]">
              Computed from daily sales velocity + seasonal demand multipliers
            </p>
          </div>
          {suppliers.length > 0 && suggestedReorders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildWhatsAppUrl(
                  suppliers[0].phone,
                  buildSupplierReorderWhatsAppMessage({
                    supplierName: suppliers[0].name,
                    shopName,
                    language,
                    lines: suggestedReorders.slice(0, 8).map((f) => ({
                      name: f.item.name,
                      currentQty: f.item.quantity,
                      orderQty: Math.max(5, f.recommendedReorderQty),
                      unit: f.item.unit,
                    })),
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1DD3B0] px-3.5 py-2 text-xs font-bold text-[#0D0F10] hover:bg-[#17BE9E] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>
                  {language === 'hi' ? 'WhatsApp पर पूरी लिस्ट भेजें' : 'WhatsApp Full Order List'}
                </span>
              </a>
              <MagneticButton
                onClick={() => handleQuickCreatePO(suppliers[0].id)}
                className="rounded-xl bg-[#0097B2]/15 border border-[#0097B2]/35 px-3.5 py-2 text-xs font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:bg-[#0097B2]/25 cursor-pointer"
              >
                + Generate Reorder PO
              </MagneticButton>
            </div>
          )}
        </div>

        {suggestedReorders.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">All items have healthy stock cover!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {suggestedReorders.slice(0, 6).map((f) => {
              const matchedSupplier = findBestSupplierForItem(f.item, suppliers);
              const orderQty = Math.max(5, f.recommendedReorderQty);
              const waMsg = buildSupplierReorderWhatsAppMessage({
                supplierName: matchedSupplier?.name || 'Supplier',
                shopName,
                language,
                lines: [
                  {
                    name: f.item.name,
                    currentQty: f.item.quantity,
                    orderQty,
                    unit: f.item.unit,
                  },
                ],
              });
              return (
                <div
                  key={f.item.id}
                  className="rounded-xl border border-slate-100 dark:border-[#22272E] bg-slate-50/80 dark:bg-[#111417] p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{f.item.name}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                          f.priority === 'critical'
                            ? 'bg-[#F04452]/15 text-[#F04452]'
                            : 'bg-[#E9C846]/15 text-[#B59214] dark:text-[#E9C846]'
                        }`}
                      >
                        {f.daysUntilStockOut}d left
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E98A4]">
                      {language === 'hi' ? 'बचा:' : 'Left:'}{' '}
                      <strong className="font-mono text-slate-800 dark:text-[#D5DBE3]">
                        {f.item.quantity} {f.item.unit}
                      </strong>
                      {' · '}
                      {language === 'hi' ? 'चाहिए:' : 'Need:'}{' '}
                      <strong className="font-mono text-slate-900 dark:text-white">
                        {orderQty} {f.item.unit}
                      </strong>{' '}
                      (₹{f.estimatedReorderCost.toLocaleString('en-IN')})
                    </p>
                    <p className="text-[10px] text-[#0097B2] dark:text-[#1DD3B0]">
                      {language === 'hi' ? f.seasonalLabelHi : f.seasonalLabelEn}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-[#1E232A]">
                    <span className="text-[10px] text-slate-500 dark:text-[#7E8792] truncate">
                      {matchedSupplier?.name || (language === 'hi' ? 'सप्लायर चुनें' : 'Any supplier')}
                    </span>
                    <a
                      href={buildWhatsAppUrl(matchedSupplier?.phone, waMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1DD3B0]/15 border border-[#1DD3B0]/40 px-2.5 py-1 text-[11px] font-bold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0] hover:text-[#0D0F10] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="h-3 w-3" />
                      <span>{language === 'hi' ? 'WhatsApp ऑर्डर' : 'WhatsApp Order'}</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Suppliers Directory & Purchase Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Suppliers */}
        <div className="lg:col-span-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {language === 'hi' ? 'सप्लायर डायरेक्टरी' : 'Supplier Database'}
          </h2>
          {suppliers.map((sup) => {
            const supReorders = suggestedReorders.filter(
              (f) => f.item.supplierId === sup.id || sup.categories.includes(f.item.category)
            );
            const fallbackReorders = supReorders.length > 0 ? supReorders : suggestedReorders.slice(0, 4);
            const waOrderText =
              fallbackReorders.length > 0
                ? buildSupplierReorderWhatsAppMessage({
                    supplierName: sup.name,
                    shopName,
                    language,
                    lines: fallbackReorders.slice(0, 6).map((f) => ({
                      name: f.item.name,
                      currentQty: f.item.quantity,
                      orderQty: Math.max(5, f.recommendedReorderQty),
                      unit: f.item.unit,
                    })),
                  })
                : `Namaste ${sup.name}, please share today's wholesale rate & delivery slot for ${shopName}.`;

            return (
              <div
                key={sup.id}
                className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{sup.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E98A4]">
                      {sup.city} · Lead time {sup.leadTimeDays}d
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#E9C846]/15 px-2 py-0.5 text-[11px] font-bold text-[#B59214] dark:text-[#E9C846]">
                    <Star className="h-3 w-3 fill-current" />
                    {sup.rating}
                  </span>
                </div>
                {sup.notes && <p className="text-xs text-slate-500 dark:text-[#7E8792]">{sup.notes}</p>}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleQuickCreatePO(sup.id)}
                    className="rounded-lg bg-[#0097B2] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#00829A] cursor-pointer"
                  >
                    Create Reorder PO
                  </button>
                  <a
                    href={buildWhatsAppUrl(sup.phone, waOrderText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1DD3B0]/50 bg-[#1DD3B0]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0] hover:text-[#0D0F10] transition-colors"
                  >
                    <MessageCircle className="h-3 w-3" />
                    <span>
                      {fallbackReorders.length > 0
                        ? language === 'hi'
                          ? `WhatsApp ऑर्डर (${fallbackReorders.length})`
                          : `WhatsApp Order (${fallbackReorders.length})`
                        : 'WhatsApp'}
                    </span>
                  </a>
                  {sup.phone && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Phone className="h-3 w-3" /> {sup.phone}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Purchase Orders + Price History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === 'hi' ? 'परचेज़ ऑर्डर (PO)' : 'Purchase Orders'}
            </h2>
            <div className="space-y-3">
              {purchaseOrders.map((po) => {
                const poSupplier = suppliers.find((s) => s.id === po.supplierId);
                const poWaMessage = buildSupplierReorderWhatsAppMessage({
                  supplierName: po.supplierName,
                  shopName,
                  language,
                  lines: po.items.map((li) => {
                    const matched = items.find((i) => i.id === li.itemId || i.name === li.itemName);
                    return {
                      name: li.itemName,
                      currentQty: matched?.quantity ?? 0,
                      orderQty: li.quantity,
                      unit: li.unit,
                    };
                  }),
                });
                return (
                <div
                  key={po.id}
                  className="rounded-xl border border-slate-100 dark:border-[#22272E] bg-slate-50/70 dark:bg-[#111417] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{po.supplierName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#7E8792]">
                        Ordered {po.orderDateIso} · {po.items.length} line item(s) · ₹{po.totalCost.toLocaleString('en-IN')}
                      </p>
                    </div>
                    {po.status === 'received' ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#1DD3B0]/15 px-2.5 py-1 text-[11px] font-bold text-[#0B8770] dark:text-[#1DD3B0]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Received {po.receivedDateIso || ''}
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={buildWhatsAppUrl(poSupplier?.phone, poWaMessage)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1DD3B0]/50 bg-[#1DD3B0]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#0B8770] dark:text-[#1DD3B0] hover:bg-[#1DD3B0] hover:text-[#0D0F10] transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>{language === 'hi' ? 'WhatsApp भेजें' : 'Send on WhatsApp'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => receivePurchaseOrder(po.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1DD3B0] px-3 py-1.5 text-[11px] font-bold text-[#0D0F10] hover:opacity-90 cursor-pointer"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Mark Received & Restock
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {po.items.map((li) => (
                      <span
                        key={`${po.id}_${li.itemId}`}
                        className="rounded-md bg-white dark:bg-[#191D23] border border-slate-200 dark:border-[#262C33] px-2 py-0.5 text-[11px] text-slate-700 dark:text-[#D5DBE3]"
                      >
                        {li.itemName}: {li.quantity} {li.unit} @ ₹{li.unitCost}
                      </span>
                    ))}
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* Purchase Price History */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingDown className="h-4 w-4 text-[#C8EA60]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'खरीद मूल्य और मार्जिन इतिहास' : 'Purchase Price History & Margin'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-[#22272E] text-slate-500 dark:text-[#8E98A4]">
                  <tr>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Supplier</th>
                    <th className="py-2 pr-3">Buy Cost</th>
                    <th className="py-2 pr-3">MRP</th>
                    <th className="py-2 text-right">Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F242B]">
                  {priceHistory.map((row, idx) => (
                    <tr key={`${row.itemName}_${idx}`}>
                      <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{row.itemName}</td>
                      <td className="py-2 pr-3 text-slate-500 dark:text-[#8E98A4]">{row.supplierName}</td>
                      <td className="py-2 pr-3 tabular-nums text-slate-700 dark:text-[#D5DBE3]">₹{row.unitCost}</td>
                      <td className="py-2 pr-3 tabular-nums text-slate-500 dark:text-[#8E98A4]">₹{row.mrp}</td>
                      <td className="py-2 text-right font-bold text-[#1DD3B0]">{row.marginPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Add Supplier Modal */}
      {showAddSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveSupplier}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Add Wholesale Supplier</h3>
              <button type="button" onClick={() => setShowAddSupplier(false)} className="text-slate-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Distributor / Agency Name *"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone / WhatsApp"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                />
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Market / City"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as ItemCategory)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white capitalize"
                >
                  {VALID_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={leadTime}
                  onChange={(e) => setLeadTime(e.target.value)}
                  placeholder="Lead Time (days)"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
                />
              </div>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery timing / payment terms"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2.5 text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0097B2] py-2.5 text-xs font-bold text-white hover:bg-[#00829A] cursor-pointer"
            >
              Save Supplier
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
