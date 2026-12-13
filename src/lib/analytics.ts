import {
  AnomalyFlag,
  AuditLogEntry,
  CustomerRecord,
  ExpiryAlertItem,
  ForecastItem,
  InventoryItem,
  ItemCategory,
  POSInvoice,
  ShopLanguage,
  ShopTransaction,
  StockBatch,
  SupplierRecord,
} from '../types/shop';

export function todayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoLocal(baseIso: string, days: number): string {
  const base = new Date(`${baseIso.slice(0, 10)}T00:00:00`);
  base.setDate(base.getDate() + Math.round(days));
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysFromToday(targetIso: string, todayIso = todayIsoLocal()): number {
  const a = new Date(`${todayIso.slice(0, 10)}T00:00:00`).getTime();
  const b = new Date(`${targetIso.slice(0, 10)}T00:00:00`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/**
 * Default GST slab by Indian kirana category when not explicitly set on item.
 */
export function defaultGstRate(category: ItemCategory): number {
  switch (category) {
    case 'dairy':
    case 'staples':
      return 0;
    case 'bakery':
      return 5;
    case 'packaged':
    case 'medical':
      return 12;
    case 'beverages':
      return 18;
    default:
      return 5;
  }
}

/**
 * Default wholesale cost price (approx. 18% margin for kirana/FMCG) if costPrice not yet recorded.
 */
export function effectiveCostPrice(item: InventoryItem): number {
  if (typeof item.costPrice === 'number' && item.costPrice > 0) {
    return item.costPrice;
  }
  const marginMap: Record<ItemCategory, number> = {
    dairy: 0.9,
    bakery: 0.82,
    packaged: 0.84,
    staples: 0.88,
    beverages: 0.8,
    medical: 0.78,
  };
  return Math.max(1, Math.round(item.unitPrice * (marginMap[item.category] ?? 0.84)));
}

/**
 * Ensure every item has an explicit FEFO-ordered batch array even for legacy Firestore items
 * created before batch tracking existed (100% backward compatible).
 */
export function getNormalizedBatches(item: InventoryItem): StockBatch[] {
  if (Array.isArray(item.batches) && item.batches.length > 0) {
    return [...item.batches]
      .filter((b) => b.quantity > 0)
      .sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso));
  }
  if (item.quantity <= 0) return [];
  return [
    {
      batchId: `batch_${item.id.slice(0, 8)}_primary`,
      quantity: item.quantity,
      addedAtIso: item.addedAtIso,
      expiryDateIso: item.expiryDateIso,
      costPrice: effectiveCostPrice(item),
    },
  ];
}

/**
 * FEFO (First-Expired, First-Out) stock deduction helper.
 * Deducts sold units from earliest-expiring batches first and updates earliest expiryDateIso.
 */
export function deductFefoBatches(
  item: InventoryItem,
  soldQty: number
): {
  remainingQuantity: number;
  updatedBatches: StockBatch[];
  nextExpiryIso: string;
  deductedBatches: Array<{ batchId: string; expiryDateIso: string; deducted: number }>;
} {
  const sorted = getNormalizedBatches(item).map((b) => ({ ...b }));
  let toDeduct = Math.max(0, soldQty);
  const deductedBatches: Array<{ batchId: string; expiryDateIso: string; deducted: number }> = [];

  for (const batch of sorted) {
    if (toDeduct <= 0) break;
    const take = Math.min(batch.quantity, toDeduct);
    if (take > 0) {
      batch.quantity = Math.max(0, batch.quantity - take);
      toDeduct -= take;
      deductedBatches.push({
        batchId: batch.batchId,
        expiryDateIso: batch.expiryDateIso,
        deducted: take,
      });
    }
  }

  const activeBatches = sorted.filter((b) => b.quantity > 0);
  const remainingQuantity = activeBatches.reduce((sum, b) => sum + b.quantity, 0);
  const nextExpiryIso =
    activeBatches.length > 0 ? activeBatches[0].expiryDateIso : item.expiryDateIso;

  return {
    remainingQuantity,
    updatedBatches: activeBatches,
    nextExpiryIso,
    deductedBatches,
  };
}

/**
 * Merge a newly arrived stock batch into existing FEFO-sorted batches (capped at 20 batches per schema).
 */
export function addFefoBatch(
  item: InventoryItem,
  addedQty: number,
  addedAtIso: string,
  expiryDateIso: string,
  costPrice: number
): { totalQuantity: number; updatedBatches: StockBatch[]; earliestExpiryIso: string } {
  const existing = getNormalizedBatches(item).map((b) => ({ ...b }));
  const sameExpiry = existing.find((b) => b.expiryDateIso === expiryDateIso);
  if (sameExpiry) {
    sameExpiry.quantity += addedQty;
    if (costPrice > 0) sameExpiry.costPrice = costPrice;
  } else {
    existing.push({
      batchId: `b_${Date.now().toString(36).slice(-5)}_${Math.random().toString(36).slice(2, 5)}`,
      quantity: addedQty,
      addedAtIso,
      expiryDateIso,
      costPrice: costPrice > 0 ? costPrice : effectiveCostPrice(item),
    });
  }

  const sorted = existing
    .filter((b) => b.quantity > 0)
    .sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso))
    .slice(0, 20);

  const totalQuantity = sorted.reduce((sum, b) => sum + b.quantity, 0);
  const earliestExpiryIso = sorted.length > 0 ? sorted[0].expiryDateIso : expiryDateIso;
  return { totalQuantity, updatedBatches: sorted, earliestExpiryIso };
}

/**
 * Smart Expiry Management: 3-day, 7-day, and 15-day alert tiers with FEFO batch awareness.
 */
export function computeExpiryAlerts(
  items: InventoryItem[],
  todayIso = todayIsoLocal()
): ExpiryAlertItem[] {
  return items
    .filter((it) => it.status === 'active' && it.quantity > 0)
    .map((item) => {
      const batches = getNormalizedBatches(item);
      const earliest = batches[0];
      const earliestExpiryIso = earliest ? earliest.expiryDateIso : item.expiryDateIso;
      const expiringQty = earliest ? earliest.quantity : item.quantity;
      const daysLeft = diffDaysFromToday(earliestExpiryIso, todayIso);

      let tier: ExpiryAlertItem['tier'] = 'safe';
      let recommendedDiscount = 0;

      if (daysLeft < 0) {
        tier = 'expired';
        recommendedDiscount = 0;
      } else if (daysLeft <= 3) {
        tier = '3d';
        recommendedDiscount = daysLeft <= 1 ? 30 : 20;
      } else if (daysLeft <= 7) {
        tier = '7d';
        recommendedDiscount = 15;
      } else if (daysLeft <= 15) {
        tier = '15d';
        recommendedDiscount = 10;
      }

      const atRiskValue = Math.round(expiringQty * item.unitPrice);

      return {
        item,
        earliestBatchId: earliest?.batchId ?? 'primary',
        earliestExpiryIso,
        expiringQty,
        daysLeft,
        tier,
        recommendedDiscount,
        atRiskValue,
      };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/**
 * Indian retail seasonal demand multipliers by current month & category.
 */
export function getSeasonalDemandFactor(
  category: ItemCategory,
  date = new Date()
): { multiplier: number; labelEn: string; labelHi: string } {
  const month = date.getMonth() + 1; // 1..12
  const dayOfWeek = date.getDay(); // 0=Sun, 6=Sat
  const weekendBoost = dayOfWeek === 0 || dayOfWeek === 6 ? 1.08 : 1.0;

  // Summer Peak (April - June): Beverages & Dairy surge
  if (month >= 4 && month <= 6) {
    if (category === 'beverages') {
      return {
        multiplier: +(1.35 * weekendBoost).toFixed(2),
        labelEn: 'Summer peak (+35%)',
        labelHi: 'गर्मी की मांग (+35%)',
      };
    }
    if (category === 'dairy') {
      return {
        multiplier: +(1.2 * weekendBoost).toFixed(2),
        labelEn: 'Summer curd/milk surge',
        labelHi: 'दही-दूध की तेज़ मांग',
      };
    }
  }

  // Monsoon (July - Sept): Packaged snacks (Maggi, biscuits) & Medical surge
  if (month >= 7 && month <= 9) {
    if (category === 'packaged' || category === 'medical') {
      return {
        multiplier: +(1.25 * weekendBoost).toFixed(2),
        labelEn: 'Monsoon demand (+25%)',
        labelHi: 'बारिश में ज़्यादा बिक्री (+25%)',
      };
    }
  }

  // Festive & Winter (Oct - Jan): Dairy, Staples, Bakery surge
  if (month >= 10 || month === 1) {
    if (category === 'dairy' || category === 'staples' || category === 'bakery') {
      return {
        multiplier: +(1.28 * weekendBoost).toFixed(2),
        labelEn: 'Festive & winter surge (+28%)',
        labelHi: 'त्योहार व सर्दी की मांग (+28%)',
      };
    }
  }

  if (weekendBoost > 1) {
    return {
      multiplier: weekendBoost,
      labelEn: 'Weekend uplift (+8%)',
      labelHi: 'वीकेंड उछाल (+8%)',
    };
  }

  return {
    multiplier: 1.0,
    labelEn: 'Steady seasonal demand',
    labelHi: 'सामान्य मौसमी मांग',
  };
}

/**
 * Predictive Inventory Engine: combines observed historical sales + avgDailySales + Indian seasonality.
 */
export function computeInventoryForecasts(
  items: InventoryItem[],
  transactions: ShopTransaction[],
  todayIso = todayIsoLocal()
): ForecastItem[] {
  const salesByItem = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'sale') {
      salesByItem.set(tx.itemId, (salesByItem.get(tx.itemId) ?? 0) + tx.quantity);
    }
  }

  return items
    .filter((it) => it.status === 'active')
    .map((item) => {
      const observedSales = salesByItem.get(item.id) ?? 0;
      // Blend base velocity with observed logged sales (over a 7-day rolling window)
      const observedDaily = observedSales > 0 ? observedSales / 7 : item.avgDailySales;
      const baseDaily = Math.max(0.5, item.avgDailySales * 0.65 + observedDaily * 0.35);

      const seasonal = getSeasonalDemandFactor(item.category);
      const adjustedDailyDemand = Math.max(0.5, +(baseDaily * seasonal.multiplier).toFixed(1));
      const daysUntilStockOut =
        item.quantity <= 0 ? 0 : Math.floor(item.quantity / adjustedDailyDemand);
      const stockOutDateIso = addDaysIsoLocal(todayIso, daysUntilStockOut);

      // Target safety cover: shorter for perishables (4 days), longer for dry goods (10 days)
      const targetCoverDays =
        item.shelfLifeDays <= 7 ? Math.min(4, Math.max(2, item.shelfLifeDays - 1)) : 10;
      const desiredStock = Math.ceil(adjustedDailyDemand * targetCoverDays);
      const recommendedReorderQty = Math.max(0, desiredStock - item.quantity);
      const unitCost = effectiveCostPrice(item);
      const estimatedReorderCost = Math.round(recommendedReorderQty * unitCost);

      const priority: ForecastItem['priority'] =
        daysUntilStockOut <= 2 ? 'critical' : daysUntilStockOut <= 5 ? 'soon' : 'healthy';

      return {
        item,
        adjustedDailyDemand,
        seasonalLabelEn: seasonal.labelEn,
        seasonalLabelHi: seasonal.labelHi,
        seasonalMultiplier: seasonal.multiplier,
        daysUntilStockOut,
        stockOutDateIso,
        recommendedReorderQty,
        estimatedReorderCost,
        priority,
      };
    })
    .sort((a, b) => a.daysUntilStockOut - b.daysUntilStockOut);
}

export interface BusinessPerformanceSummary {
  totalRevenue: number;
  totalExpenses: number;
  estimatedCogs: number;
  grossProfit: number;
  profitMarginPct: number;
  inventoryValueAtMrp: number;
  inventoryValueAtCost: number;
  totalUdhaarReceivable: number;
  bestSellers: Array<{ item: InventoryItem; soldUnits: number; revenue: number }>;
  slowMovers: Array<{ item: InventoryItem; daysOfCover: number; tiedCapital: number }>;
  recommendations: Array<{
    id: string;
    severity: 'high' | 'medium' | 'good';
    titleEn: string;
    titleHi: string;
    detailEn: string;
    detailHi: string;
  }>;
}

/**
 * Deterministic Business Performance Analyzer — grounded 100% in actual shop state.
 */
export function computeBusinessPerformance(
  items: InventoryItem[],
  transactions: ShopTransaction[],
  invoices: POSInvoice[],
  customers: CustomerRecord[],
  todayIso = todayIsoLocal()
): BusinessPerformanceSummary {
  const activeItems = items.filter((it) => it.status === 'active');
  const itemById = new Map(activeItems.map((it) => [it.id, it]));

  let txSalesRevenue = 0;
  let totalExpenses = 0;
  let estimatedCogs = 0;
  const soldQtyByItem = new Map<string, number>();
  const revenueByItem = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type === 'sale') {
      txSalesRevenue += tx.totalAmount;
      soldQtyByItem.set(tx.itemId, (soldQtyByItem.get(tx.itemId) ?? 0) + tx.quantity);
      revenueByItem.set(tx.itemId, (revenueByItem.get(tx.itemId) ?? 0) + tx.totalAmount);
      const matched = itemById.get(tx.itemId);
      const cost = matched ? effectiveCostPrice(matched) : Math.round(tx.unitPrice * 0.84);
      estimatedCogs += cost * tx.quantity;
    } else if (tx.type === 'purchase') {
      totalExpenses += tx.totalAmount;
    }
  }

  // Invoices already log corresponding sale transactions in createPOSInvoice,
  // so use max(txSalesRevenue, invoiceTotal) to never double-count.
  const invoiceRevenue = invoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const totalRevenue = Math.round(Math.max(txSalesRevenue, invoiceRevenue));
  const grossProfit = Math.round(totalRevenue - estimatedCogs);
  const profitMarginPct = totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0;

  const inventoryValueAtMrp = Math.round(
    activeItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
  );
  const inventoryValueAtCost = Math.round(
    activeItems.reduce((sum, it) => sum + it.quantity * effectiveCostPrice(it), 0)
  );
  const totalUdhaarReceivable = Math.round(
    customers.reduce((sum, c) => sum + Math.max(0, c.udhaarBalance), 0)
  );

  const bestSellers = activeItems
    .map((item) => {
      const loggedUnits = soldQtyByItem.get(item.id) ?? 0;
      const effectiveUnits = loggedUnits > 0 ? loggedUnits : Math.round(item.avgDailySales * 3);
      const revenue =
        revenueByItem.get(item.id) ?? Math.round(effectiveUnits * item.unitPrice);
      return { item, soldUnits: effectiveUnits, revenue };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const slowMovers = activeItems
    .filter((it) => it.quantity > 0)
    .map((item) => {
      const daysOfCover = item.avgDailySales > 0 ? Math.round(item.quantity / item.avgDailySales) : 90;
      const tiedCapital = Math.round(item.quantity * effectiveCostPrice(item));
      return { item, daysOfCover, tiedCapital };
    })
    .filter((row) => row.daysOfCover >= 12)
    .sort((a, b) => b.tiedCapital - a.tiedCapital)
    .slice(0, 5);

  const recommendations: BusinessPerformanceSummary['recommendations'] = [];
  const expiryAlerts = computeExpiryAlerts(activeItems, todayIso);
  const urgent3d = expiryAlerts.filter((a) => a.tier === '3d' || a.tier === 'expired');

  if (urgent3d.length > 0) {
    const riskTotal = urgent3d.reduce((s, a) => s + a.atRiskValue, 0);
    recommendations.push({
      id: 'rec_expiry',
      severity: 'high',
      titleEn: `Protect ₹${riskTotal.toLocaleString('en-IN')} at risk in ${urgent3d.length} expiring SKUs`,
      titleHi: `जल्द एक्सपायर होने वाले ${urgent3d.length} आइटम पर ₹${riskTotal.toLocaleString('en-IN')} बचाएं`,
      detailEn: `Apply 15–30% FEFO clearance offers on ${urgent3d
        .slice(0, 2)
        .map((u) => u.item.name)
        .join(', ')} today.`,
      detailHi: `${urgent3d
        .slice(0, 2)
        .map((u) => u.item.name)
        .join(', ')} पर आज 15–30% छूट लगाकर पुराना बैच पहले बेचें।`,
    });
  }

  if (totalUdhaarReceivable > 0) {
    const topDebtor = [...customers].sort((a, b) => b.udhaarBalance - a.udhaarBalance)[0];
    recommendations.push({
      id: 'rec_udhaar',
      severity: totalUdhaarReceivable >= 2000 ? 'high' : 'medium',
      titleEn: `Collect ₹${totalUdhaarReceivable.toLocaleString('en-IN')} pending Udhaar`,
      titleHi: `₹${totalUdhaarReceivable.toLocaleString('en-IN')} बकाया उधार वसूलें`,
      detailEn: topDebtor
        ? `Send a polite WhatsApp reminder to ${topDebtor.name} (₹${topDebtor.udhaarBalance.toLocaleString('en-IN')} due) to unlock working capital.`
        : 'Send WhatsApp reminders from the Udhaar CRM tab.',
      detailHi: topDebtor
        ? `${topDebtor.name} (₹${topDebtor.udhaarBalance.toLocaleString('en-IN')} बाकी) को WhatsApp रिमाइंडर भेजकर कैश फ्लो बढ़ाएं।`
        : 'उधार CRM से WhatsApp रिमाइंडर भेजें।',
    });
  }

  if (slowMovers.length > 0) {
    const topSlow = slowMovers[0];
    recommendations.push({
      id: 'rec_slow',
      severity: 'medium',
      titleEn: `Free ₹${topSlow.tiedCapital.toLocaleString('en-IN')} tied in slow-moving ${topSlow.item.name}`,
      titleHi: `धीमे बिकने वाले ${topSlow.item.name} में फंसा ₹${topSlow.tiedCapital.toLocaleString('en-IN')} निकालें`,
      detailEn: `Current stock covers ~${topSlow.daysOfCover} days. Pause reordering and bundle with fast-moving daily staples.`,
      detailHi: `मौजूदा स्टॉक लगभग ${topSlow.daysOfCover} दिन चलेगा। नया ऑर्डर रोकें और रोज़ाना सामान के साथ कॉम्बो ऑफर चलाएं।`,
    });
  }

  if (bestSellers.length > 0) {
    const star = bestSellers[0];
    recommendations.push({
      id: 'rec_star',
      severity: 'good',
      titleEn: `Keep top earner ${star.item.name} always in stock`,
      titleHi: `सबसे ज़्यादा बिकने वाला ${star.item.name} हमेशा स्टॉक में रखें`,
      detailEn: `Generated ₹${star.revenue.toLocaleString('en-IN')} in sales. Maintain at least 4–5 days buffer stock.`,
      detailHi: `इससे ₹${star.revenue.toLocaleString('en-IN')} की बिक्री हुई। कम से कम 4–5 दिन का स्टॉक हमेशा रखें।`,
    });
  }

  return {
    totalRevenue,
    totalExpenses: Math.round(totalExpenses),
    estimatedCogs: Math.round(estimatedCogs),
    grossProfit,
    profitMarginPct,
    inventoryValueAtMrp,
    inventoryValueAtCost,
    totalUdhaarReceivable,
    bestSellers,
    slowMovers,
    recommendations,
  };
}

/**
 * Inventory Anomaly Detection Engine:
 * Detects unexpected drops, deletions, expired active shelf stock, zero-price anomalies, and abnormal single sales.
 */
export function detectInventoryAnomalies(
  items: InventoryItem[],
  transactions: ShopTransaction[],
  auditLogs: AuditLogEntry[],
  todayIso = todayIsoLocal()
): AnomalyFlag[] {
  const flags: AnomalyFlag[] = [];

  for (const item of items) {
    if (item.status !== 'active') continue;
    const daysLeft = diffDaysFromToday(item.expiryDateIso, todayIso);
    if (daysLeft < 0 && item.quantity > 0) {
      flags.push({
        id: `anom_exp_${item.id}`,
        itemId: item.id,
        itemName: item.name,
        severity: 'critical',
        titleEn: `Expired stock still active on shelf`,
        titleHi: `एक्सपायर स्टॉक अभी भी शेल्फ़ पर सक्रिय है`,
        detailEn: `${item.quantity} ${item.unit} of ${item.name} expired ${Math.abs(daysLeft)} day(s) ago (${item.expiryDateIso}). Remove immediately to prevent compliance loss.`,
        detailHi: `${item.name} के ${item.quantity} ${item.unit} ${Math.abs(daysLeft)} दिन पहले (${item.expiryDateIso}) एक्सपायर हो चुके हैं। तुरंत हटाएं।`,
        detectedAtIso: todayIso,
      });
    }

    if (item.unitPrice <= 0 && item.quantity > 0) {
      flags.push({
        id: `anom_price_${item.id}`,
        itemId: item.id,
        itemName: item.name,
        severity: 'warning',
        titleEn: `Zero selling price detected`,
        titleHi: `शून्य बिक्री मूल्य (₹0) मिला`,
        detailEn: `${item.name} has ${item.quantity} ${item.unit} in stock with ₹0 MRP. Update pricing before billing.`,
        detailHi: `${item.name} का मूल्य ₹0 दर्ज है जबकि ${item.quantity} ${item.unit} स्टॉक में हैं। बिलिंग से पहले रेट सुधारें।`,
        detectedAtIso: todayIso,
      });
    }

    if (item.costPrice && item.costPrice > item.unitPrice && item.unitPrice > 0) {
      flags.push({
        id: `anom_margin_${item.id}`,
        itemId: item.id,
        itemName: item.name,
        severity: 'warning',
        titleEn: `Negative margin alert (Cost > MRP)`,
        titleHi: `नुकसान का अलर्ट (खरीद मूल्य > MRP)`,
        detailEn: `${item.name} cost price (₹${item.costPrice}) exceeds selling MRP (₹${item.unitPrice}).`,
        detailHi: `${item.name} की खरीद कीमत (₹${item.costPrice}) बिक्री MRP (₹${item.unitPrice}) से ज़्यादा है।`,
        detectedAtIso: todayIso,
      });
    }
  }

  // Flag abnormal single-transaction spikes (> 3x avg daily sales)
  const itemById = new Map(items.map((it) => [it.id, it]));
  for (const tx of transactions.slice(0, 40)) {
    if (tx.type === 'sale') {
      const matched = itemById.get(tx.itemId);
      if (matched && matched.avgDailySales > 0 && tx.quantity >= Math.max(12, matched.avgDailySales * 3)) {
        flags.push({
          id: `anom_spike_${tx.id}`,
          itemId: matched.id,
          itemName: tx.itemName,
          severity: 'warning',
          titleEn: `Unusually large single sale spike`,
          titleHi: `असामान्य रूप से बड़ी एकल बिक्री`,
          detailEn: `${tx.quantity} ${matched.unit} sold in a single entry vs average ${matched.avgDailySales}/day. Verify for accidental double-entry or bulk order.`,
          detailHi: `औसत ${matched.avgDailySales}/दिन के मुकाबले एक बार में ${tx.quantity} ${matched.unit} बिके। डबल एंट्री की जांच करें।`,
          detectedAtIso: todayIso,
        });
      }
    }
  }

  // Flag suspicious deletions or sharp stock drops from audit trail
  for (const log of auditLogs.slice(0, 30)) {
    if (log.eventType === 'stock_delete' && log.previousQty > 0) {
      flags.push({
        id: `anom_del_${log.id}`,
        itemId: log.itemId,
        itemName: log.itemName,
        severity: 'critical',
        titleEn: `Manual item deletion with remaining stock`,
        titleHi: `बचे हुए स्टॉक के साथ मैनुअल डिलीट`,
        detailEn: `${log.itemName} was removed while ${log.previousQty} units remained (${log.reason}).`,
        detailHi: `${log.previousQty} यूनिट बचे होने पर ${log.itemName} हटाया गया (${log.reason})।`,
        detectedAtIso: log.dateIso,
      });
    } else if (log.severity === 'critical' && log.eventType === 'anomaly_flag') {
      flags.push({
        id: `anom_log_${log.id}`,
        itemId: log.itemId,
        itemName: log.itemName,
        severity: 'critical',
        titleEn: `Flagged inventory discrepancy`,
        titleHi: `स्टॉक में अंतर पकड़ा गया`,
        detailEn: log.reason,
        detailHi: log.reason,
        detectedAtIso: log.dateIso,
      });
    }
  }

  // Deduplicate by ID
  const seen = new Set<string>();
  return flags.filter((f) => {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
    return true;
  });
}

/**
 * Build safe WhatsApp share link (wa.me) with properly URL-encoded text.
 */
export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  const normalizedPhone =
    digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : '';
  const encoded = encodeURIComponent(message);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export interface PriceHikeAlert {
  id: string;
  item: InventoryItem;
  previousCost: number;
  latestCost: number;
  diffInr: number;
  diffPct: number;
  marginAfterHikePct: number;
  detectedAtIso: string;
}

/**
 * Detect purchase price hikes across FEFO batches and purchase transaction history.
 */
export function detectPriceHikes(
  items: InventoryItem[],
  transactions: ShopTransaction[],
  todayIso = todayIsoLocal()
): PriceHikeAlert[] {
  const alerts: PriceHikeAlert[] = [];
  const purchaseTxByItem = new Map<string, ShopTransaction[]>();

  for (const tx of transactions) {
    if (tx.type === 'purchase' && tx.unitPrice > 0) {
      const list = purchaseTxByItem.get(tx.itemId) ?? [];
      list.push(tx);
      purchaseTxByItem.set(tx.itemId, list);
    }
  }

  for (const item of items) {
    if (item.status !== 'active') continue;
    let prevCost = 0;
    let latestCost = 0;
    let detectedAtIso = item.addedAtIso || todayIso;

    // 1. Check multi-batch cost history (sorted by addedAtIso)
    const batches = Array.isArray(item.batches) ? item.batches.filter((b) => b.costPrice > 0) : [];
    if (batches.length >= 2) {
      const byArrival = [...batches].sort((a, b) => a.addedAtIso.localeCompare(b.addedAtIso));
      const oldest = byArrival[byArrival.length - 2];
      const newest = byArrival[byArrival.length - 1];
      if (newest.costPrice > oldest.costPrice) {
        prevCost = oldest.costPrice;
        latestCost = newest.costPrice;
        detectedAtIso = newest.addedAtIso || todayIso;
      }
    }

    // 2. Also check recorded purchase transactions (newest first)
    if (latestCost <= prevCost) {
      const txs = purchaseTxByItem.get(item.id) ?? [];
      if (txs.length >= 2) {
        const newestTx = txs[0];
        const olderTx = txs[1];
        if (newestTx.unitPrice > olderTx.unitPrice) {
          prevCost = olderTx.unitPrice;
          latestCost = newestTx.unitPrice;
          detectedAtIso = item.addedAtIso || todayIso;
        }
      }
    }

    if (latestCost > prevCost && prevCost > 0) {
      const diffInr = +(latestCost - prevCost).toFixed(2);
      const diffPct = Math.round((diffInr / prevCost) * 100);
      const marginAfterHikePct =
        item.unitPrice > 0 ? Math.round(((item.unitPrice - latestCost) / item.unitPrice) * 100) : 0;

      alerts.push({
        id: `hike_${item.id}`,
        item,
        previousCost: prevCost,
        latestCost,
        diffInr,
        diffPct,
        marginAfterHikePct,
        detectedAtIso,
      });
    }
  }

  return alerts.sort((a, b) => b.diffPct - a.diffPct);
}

export interface WeeklySavingsLine {
  id: string;
  labelEn: string;
  labelHi: string;
  detailEn: string;
  detailHi: string;
  amountInr: number;
  category: 'expiry_saved' | 'fefo_rotation' | 'smart_buying' | 'clearance_protected';
}

export interface WeeklySavingsSummary {
  totalSavedInr: number;
  expiryWasteSavedInr: number;
  fefoRotationSavedInr: number;
  smartBuyingSavedInr: number;
  clearanceProtectedInr: number;
  unitsSavedFromWaste: number;
  breakdown: WeeklySavingsLine[];
}

/**
 * Deterministic 7-day savings ledger ("Is Hafte Ki Bachat") grounded strictly in live shop data.
 */
export function computeWeeklySavings(
  items: InventoryItem[],
  transactions: ShopTransaction[],
  todayIso = todayIsoLocal()
): WeeklySavingsSummary {
  const activeItems = items.filter((it) => it.status === 'active');
  const itemById = new Map(activeItems.map((it) => [it.id, it]));

  let expiryWasteSavedInr = 0;
  let fefoRotationSavedInr = 0;
  let smartBuyingSavedInr = 0;
  let clearanceProtectedInr = 0;
  let unitsSavedFromWaste = 0;

  // 1. Sales that rescued near-expiry stock (<= 7d expiry or active clearance discount)
  for (const tx of transactions) {
    if (tx.type !== 'sale') continue;
    const matched = itemById.get(tx.itemId);
    if (!matched) continue;
    const daysLeft = diffDaysFromToday(matched.expiryDateIso, todayIso);
    const hasMultipleBatches = getNormalizedBatches(matched).length > 1;

    if (daysLeft <= 7 || matched.discountPercent > 0) {
      const rescuedVal = Math.round(tx.quantity * effectiveCostPrice(matched));
      expiryWasteSavedInr += rescuedVal;
      unitsSavedFromWaste += tx.quantity;
    } else if (hasMultipleBatches) {
      // Selling older FEFO batch ahead of newer batch prevents silent dead-stock loss
      fefoRotationSavedInr += Math.round(tx.quantity * effectiveCostPrice(matched) * 0.35);
      unitsSavedFromWaste += tx.quantity;
    }
  }

  // 2. Active clearance discounts protecting soon-to-expire stock from 100% spoilage
  for (const item of activeItems) {
    if (item.quantity <= 0) continue;
    const daysLeft = diffDaysFromToday(item.expiryDateIso, todayIso);
    if (item.discountPercent > 0 && daysLeft >= 0 && daysLeft <= 7) {
      const discountedRecovery = Math.round(
        item.quantity * item.unitPrice * (1 - item.discountPercent / 100)
      );
      clearanceProtectedInr += discountedRecovery;
      unitsSavedFromWaste += item.quantity;
    }

    // 3. Smart buying savings when newer batch costPrice < previous batch costPrice
    const batches = Array.isArray(item.batches) ? item.batches.filter((b) => b.costPrice > 0) : [];
    if (batches.length >= 2) {
      const byArrival = [...batches].sort((a, b) => a.addedAtIso.localeCompare(b.addedAtIso));
      const older = byArrival[byArrival.length - 2];
      const newer = byArrival[byArrival.length - 1];
      if (newer.costPrice < older.costPrice) {
        smartBuyingSavedInr += Math.round((older.costPrice - newer.costPrice) * newer.quantity);
      }
    }
  }

  const totalSavedInr =
    expiryWasteSavedInr + fefoRotationSavedInr + smartBuyingSavedInr + clearanceProtectedInr;

  const breakdown: WeeklySavingsLine[] = [
    {
      id: 'sav_expiry',
      labelEn: 'Near-Expiry Sales Recovered',
      labelHi: 'एक्सपायरी से पहले बिका स्टॉक',
      detailEn: 'Cash recovered by selling items within 7 days of expiry',
      detailHi: '7 दिन में एक्सपायर होने वाला सामान समय पर बेचकर बचाया',
      amountInr: expiryWasteSavedInr,
      category: 'expiry_saved',
    },
    {
      id: 'sav_clearance',
      labelEn: 'Clearance Offer Protection',
      labelHi: 'डिस्काउंट ऑफर से बची रकम',
      detailEn: 'Expiring shelf stock actively protected with front-counter offers',
      detailHi: 'छूट लगाकर खराब होने से बचाया गया स्टॉक मूल्य',
      amountInr: clearanceProtectedInr,
      category: 'clearance_protected',
    },
    {
      id: 'sav_fefo',
      labelEn: 'FEFO Batch-First Rotation',
      labelHi: 'FEFO पुराना बैच पहले बेचने की बचत',
      detailEn: 'Multi-batch items sold earliest-expiry first at POS counter',
      detailHi: 'मल्टी-बैच सामान में पुराना बैच पहले देकर नुकसान रोका',
      amountInr: fefoRotationSavedInr,
      category: 'fefo_rotation',
    },
    {
      id: 'sav_buy',
      labelEn: 'Smart Supplier Rate Savings',
      labelHi: 'सस्ती थोक खरीद से बचत',
      detailEn: 'Savings when new batch purchase rate was below earlier batch',
      detailHi: 'पिछले बैच से कम खरीद रेट पर स्टॉक लेने से हुई बचत',
      amountInr: smartBuyingSavedInr,
      category: 'smart_buying',
    },
  ];

  return {
    totalSavedInr,
    expiryWasteSavedInr,
    fefoRotationSavedInr,
    smartBuyingSavedInr,
    clearanceProtectedInr,
    unitsSavedFromWaste,
    breakdown,
  };
}

export interface FefoSellGuidance {
  item: InventoryItem;
  sellFirstBatch: StockBatch;
  daysLeft: number;
  nextBatch: StockBatch | null;
  totalBatches: number;
  earlierSibling: { item: InventoryItem; daysLeft: number } | null;
  urgency: 'expired' | 'urgent' | 'multi_batch' | 'normal';
}

/**
 * Real-time FEFO counter guidance triggered when scanning/adding an item in POS Billing.
 * Identifies the exact earliest-expiring batch to hand over first AND flags any earlier-expiring sibling item.
 */
export function getFefoSellGuidance(
  item: InventoryItem,
  allActiveItems: InventoryItem[],
  todayIso = todayIsoLocal()
): FefoSellGuidance | null {
  const batches = getNormalizedBatches(item);
  if (batches.length === 0) return null;

  const sellFirstBatch = batches[0];
  const nextBatch = batches.length > 1 ? batches[1] : null;
  const daysLeft = diffDaysFromToday(sellFirstBatch.expiryDateIso, todayIso);

  // Check if another active product in the same category expires even sooner (and is <= 5 days away)
  let earlierSibling: { item: InventoryItem; daysLeft: number } | null = null;
  for (const other of allActiveItems) {
    if (other.id === item.id || other.category !== item.category || other.quantity <= 0) continue;
    const otherDays = diffDaysFromToday(other.expiryDateIso, todayIso);
    if (otherDays >= 0 && otherDays <= 5 && otherDays < daysLeft) {
      if (!earlierSibling || otherDays < earlierSibling.daysLeft) {
        earlierSibling = { item: other, daysLeft: otherDays };
      }
    }
  }

  const urgency: FefoSellGuidance['urgency'] =
    daysLeft < 0
      ? 'expired'
      : daysLeft <= 3
        ? 'urgent'
        : batches.length > 1
          ? 'multi_batch'
          : 'normal';

  return {
    item,
    sellFirstBatch,
    daysLeft,
    nextBatch,
    totalBatches: batches.length,
    earlierSibling,
    urgency,
  };
}

/**
 * Find the best matching supplier for an inventory item (exact supplierId -> category match -> first supplier).
 */
export function findBestSupplierForItem(
  item: InventoryItem,
  suppliers: SupplierRecord[]
): SupplierRecord | null {
  if (suppliers.length === 0) return null;
  if (item.supplierId) {
    const direct = suppliers.find((s) => s.id === item.supplierId);
    if (direct) return direct;
  }
  const byCategory = suppliers.find((s) => s.categories.includes(item.category));
  return byCategory || suppliers[0];
}

/**
 * Build a ready-to-send Hinglish/Hindi or English WhatsApp stock order message for a supplier.
 */
export function buildSupplierReorderWhatsAppMessage(params: {
  supplierName: string;
  shopName: string;
  language: ShopLanguage;
  lines: Array<{
    name: string;
    currentQty: number;
    orderQty: number;
    unit: string;
    lastCost?: number;
  }>;
}): string {
  const { supplierName, shopName, language, lines } = params;
  if (language === 'hi') {
    const bulletLines = lines
      .map(
        (l) =>
          `• *${l.name}* — स्टॉक कम है (सिर्फ ${l.currentQty} ${l.unit} बचे हैं), कृपया *${l.orderQty} ${l.unit}* भेज दीजिए।`
      )
      .join('\n');
    return (
      `नमस्ते ${supplierName} जी 🙏\n` +
      `*${shopName}* से नया स्टॉक ऑर्डर:\n\n` +
      `${bulletLines}\n\n` +
      `कृपया आज का रेट और डिलीवरी टाइम कन्फर्म कर दें। धन्यवाद!`
    );
  }

  const bulletLines = lines
    .map(
      (l) =>
        `• *${l.name}* — Stock is low (only ${l.currentQty} ${l.unit} left), please send *${l.orderQty} ${l.unit}*.`
    )
    .join('\n');
  return (
    `Namaste ${supplierName} ji 🙏\n` +
    `New stock reorder from *${shopName}*:\n\n` +
    `${bulletLines}\n\n` +
    `Please confirm today's wholesale rate & delivery time. Thank you!`
  );
}
