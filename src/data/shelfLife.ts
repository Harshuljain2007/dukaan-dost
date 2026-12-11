import {
  DailyActionItem,
  InventoryItem,
  ItemCategory,
  ShopTransaction,
} from '../types/shop';

export interface ShelfLifeEntry {
  canonicalName: string;
  localName: string;
  aliases: string[];
  category: ItemCategory;
  shelfLifeDays: number;
  defaultUnit: string;
  defaultPrice: number;
  defaultDailySales: number;
}

export const SHELF_LIFE_TABLE: ShelfLifeEntry[] = [
  {
    canonicalName: 'Amul Masti Dahi',
    localName: 'दही / dahi',
    aliases: ['dahi', 'curd', 'amul dahi', 'yogurt', 'masti dahi', 'दही'],
    category: 'dairy',
    shelfLifeDays: 6,
    defaultUnit: 'cups',
    defaultPrice: 35,
    defaultDailySales: 5,
  },
  {
    canonicalName: 'Amul Taaza Milk',
    localName: 'दूध / doodh',
    aliases: ['milk', 'doodh', 'dudh', 'amul milk', 'taaza', 'mother dairy milk', 'दूध'],
    category: 'dairy',
    shelfLifeDays: 2,
    defaultUnit: 'pkts',
    defaultPrice: 28,
    defaultDailySales: 14,
  },
  {
    canonicalName: 'Fresh Malai Paneer',
    localName: 'पनीर / paneer',
    aliases: ['paneer', 'panner', 'panir', 'malai paneer', 'cottage cheese', 'पनीर'],
    category: 'dairy',
    shelfLifeDays: 5,
    defaultUnit: 'pkts',
    defaultPrice: 90,
    defaultDailySales: 4,
  },
  {
    canonicalName: 'Amul Salted Butter',
    localName: 'मक्खन / makkhan',
    aliases: ['butter', 'buter', 'amul butter', 'makkhan', 'makhan', 'dairy butter', 'मक्खन'],
    category: 'dairy',
    shelfLifeDays: 90,
    defaultUnit: 'pcs',
    defaultPrice: 60,
    defaultDailySales: 3,
  },
  {
    canonicalName: 'Amul Chaas Buttermilk',
    localName: 'छाछ / chaas',
    aliases: ['chaas', 'chach', 'buttermilk', 'lassi', 'छाछ'],
    category: 'dairy',
    shelfLifeDays: 4,
    defaultUnit: 'pkts',
    defaultPrice: 15,
    defaultDailySales: 8,
  },
  {
    canonicalName: 'Harvest Gold Bread',
    localName: 'ब्रेड / bread',
    aliases: ['bread', 'bred', 'harvest bread', 'britannia bread', 'sandwich bread', 'wholemeal bread', 'double roti', 'ब्रेड'],
    category: 'bakery',
    shelfLifeDays: 4,
    defaultUnit: 'loaves',
    defaultPrice: 45,
    defaultDailySales: 6,
  },
  {
    canonicalName: 'Ladi Pav Pack',
    localName: 'पाव / pav',
    aliases: ['pav', 'pao', 'ladi pav', 'bun', 'maska bun', 'पाव'],
    category: 'bakery',
    shelfLifeDays: 3,
    defaultUnit: 'pkts',
    defaultPrice: 30,
    defaultDailySales: 5,
  },
  {
    canonicalName: 'Britannia Cake Rusk',
    localName: 'रस्क / rusk',
    aliases: ['rusk', 'toast', 'cake rusk', 'tiffin cake', 'रस्क'],
    category: 'bakery',
    shelfLifeDays: 45,
    defaultUnit: 'pkts',
    defaultPrice: 40,
    defaultDailySales: 3,
  },
  {
    canonicalName: 'Farm Fresh Eggs (6pc)',
    localName: 'अंडा / anda',
    aliases: ['egg', 'eggs', 'anda', 'ande', 'free range eggs', 'अंडा', 'अंडे'],
    category: 'dairy',
    shelfLifeDays: 14,
    defaultUnit: 'trays',
    defaultPrice: 48,
    defaultDailySales: 4,
  },
  {
    canonicalName: 'Maggi 2-Minute Noodles',
    localName: 'मैगी / maggi',
    aliases: ['maggi', 'maggie', 'maggy', 'magi', 'noodles', 'noodle', 'egg noodles', 'yippee', 'मैगी'],
    category: 'packaged',
    shelfLifeDays: 240,
    defaultUnit: 'pkts',
    defaultPrice: 14,
    defaultDailySales: 7,
  },
  {
    canonicalName: 'Parle-G Gold Biscuit',
    localName: 'पारले-जी / biscuit',
    aliases: ['parle', 'parle-g', 'parle g', 'parleg', 'parle ji', 'biscuit', 'biskut', 'biscut', 'marie', 'good day', 'पारले', 'बिस्किट'],
    category: 'packaged',
    shelfLifeDays: 180,
    defaultUnit: 'pkts',
    defaultPrice: 10,
    defaultDailySales: 10,
  },
  {
    canonicalName: 'Lays Classic Chips',
    localName: 'चिप्स / chips',
    aliases: ['lays', 'lay', 'chips', 'kurkure', 'namkeen', 'haldiram', 'चिप्स'],
    category: 'packaged',
    shelfLifeDays: 120,
    defaultUnit: 'pkts',
    defaultPrice: 20,
    defaultDailySales: 8,
  },
  {
    canonicalName: 'MTR Idli Dosa Batter',
    localName: 'इडली बैटर / batter',
    aliases: ['batter', 'idli batter', 'dosa batter', 'id fresh'],
    category: 'dairy',
    shelfLifeDays: 5,
    defaultUnit: 'pkts',
    defaultPrice: 85,
    defaultDailySales: 3,
  },
  {
    canonicalName: 'Kissan Tomato Ketchup',
    localName: 'सॉस / sauce',
    aliases: ['ketchup', 'sauce', 'kissan'],
    category: 'packaged',
    shelfLifeDays: 180,
    defaultUnit: 'bottles',
    defaultPrice: 120,
    defaultDailySales: 1,
  },
  {
    canonicalName: 'Tata Tea Gold',
    localName: 'चाय पत्ती / chai',
    aliases: ['tea', 'chai', 'tata tea', 'red label', 'wagh bakri'],
    category: 'beverages',
    shelfLifeDays: 365,
    defaultUnit: 'pkts',
    defaultPrice: 145,
    defaultDailySales: 2,
  },
  {
    canonicalName: 'Real Mixed Fruit Juice',
    localName: 'जूस / juice',
    aliases: ['juice', 'real juice', 'tropicana', 'frooti', 'maaza'],
    category: 'beverages',
    shelfLifeDays: 150,
    defaultUnit: 'packs',
    defaultPrice: 110,
    defaultDailySales: 3,
  },
  {
    canonicalName: 'Coca-Cola 750ml',
    localName: 'कोल्ड ड्रिंक / cold drink',
    aliases: ['coke', 'pepsi', 'thums up', 'sprite', 'cold drink'],
    category: 'beverages',
    shelfLifeDays: 120,
    defaultUnit: 'bottles',
    defaultPrice: 40,
    defaultDailySales: 6,
  },
  {
    canonicalName: 'Aashirvaad Shudh Atta',
    localName: 'आटा / atta',
    aliases: ['atta', 'aashirvaad', 'flour', 'gehu atta'],
    category: 'staples',
    shelfLifeDays: 90,
    defaultUnit: 'bags',
    defaultPrice: 240,
    defaultDailySales: 2,
  },
  {
    canonicalName: 'Toor Dal 1kg Pack',
    localName: 'अरहर दाल / dal',
    aliases: ['dal', 'toor dal', 'arhar', 'moong dal', 'chana dal'],
    category: 'staples',
    shelfLifeDays: 180,
    defaultUnit: 'kg',
    defaultPrice: 165,
    defaultDailySales: 2,
  },
  {
    canonicalName: 'Fortune Mustard Oil',
    localName: 'सरसों तेल / tel',
    aliases: ['oil', 'tel', 'mustard oil', 'fortune', 'refined oil'],
    category: 'staples',
    shelfLifeDays: 270,
    defaultUnit: 'liters',
    defaultPrice: 155,
    defaultDailySales: 2,
  },
  {
    canonicalName: 'MDH Garam Masala',
    localName: 'मसाला / masala',
    aliases: ['masala', 'mdh', 'everest', 'haldi', 'mirch', 'spices'],
    category: 'staples',
    shelfLifeDays: 270,
    defaultUnit: 'boxes',
    defaultPrice: 82,
    defaultDailySales: 2,
  },
  {
    canonicalName: 'Dolo-650 Strip (OTC)',
    localName: 'डोलो / dawai',
    aliases: ['dolo', 'paracetamol', 'crocin', 'dawai', 'tablet', 'medicine'],
    category: 'medical',
    shelfLifeDays: 365,
    defaultUnit: 'strips',
    defaultPrice: 34,
    defaultDailySales: 3,
  },
  {
    canonicalName: 'ORS Electral Powder',
    localName: 'ओआरएस / ors',
    aliases: ['ors', 'electral', 'eno', 'digene', 'vicks'],
    category: 'medical',
    shelfLifeDays: 300,
    defaultUnit: 'pkts',
    defaultPrice: 22,
    defaultDailySales: 4,
  },
  {
    canonicalName: 'Dettol Antiseptic 125ml',
    localName: 'डेटॉल / dettol',
    aliases: ['dettol', 'savlon', 'bandage', 'antiseptic'],
    category: 'medical',
    shelfLifeDays: 365,
    defaultUnit: 'bottles',
    defaultPrice: 78,
    defaultDailySales: 1,
  },
];

export function lookupShelfLife(
  itemName: string,
  localName = '',
  fallbackCategory: ItemCategory = 'packaged'
): {
  shelfLifeDays: number;
  category: ItemCategory;
  unit: string;
  unitPrice: number;
  avgDailySales: number;
  localName: string;
} {
  const haystack = `${itemName} ${localName}`.toLowerCase();
  for (const entry of SHELF_LIFE_TABLE) {
    if (
      haystack.includes(entry.canonicalName.toLowerCase()) ||
      entry.aliases.some((alias) => haystack.includes(alias))
    ) {
      return {
        shelfLifeDays: entry.shelfLifeDays,
        category: entry.category,
        unit: entry.defaultUnit,
        unitPrice: entry.defaultPrice,
        avgDailySales: entry.defaultDailySales,
        localName: localName || entry.localName,
      };
    }
  }

  const categoryDefaults: Record<ItemCategory, number> = {
    dairy: 5,
    bakery: 4,
    packaged: 150,
    staples: 180,
    beverages: 150,
    medical: 365,
  };

  return {
    shelfLifeDays: categoryDefaults[fallbackCategory] ?? 90,
    category: fallbackCategory,
    unit: 'pkts',
    unitPrice: 40,
    avgDailySales: 3,
    localName: localName || itemName,
  };
}

export function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d.toISOString().slice(0, 10);
}

export function diffDaysIso(targetIso: string, referenceIso: string): number {
  const a = new Date(`${targetIso}T00:00:00Z`).getTime();
  const b = new Date(`${referenceIso}T00:00:00Z`).getTime();
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

export function getTodayIso(offsetDays = 0): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const base = `${yyyy}-${mm}-${dd}`;
  return offsetDays === 0 ? base : addDaysIso(base, offsetDays);
}

export function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function computeDailyActions(
  items: InventoryItem[],
  virtualTodayIso: string
): DailyActionItem[] {
  const activeItems = items.filter((item) => item.status === 'active');
  const actions: DailyActionItem[] = [];

  for (const item of activeItems) {
    const daysLeft = diffDaysIso(item.expiryDateIso, virtualTodayIso);
    const velocity = Math.max(0.5, item.avgDailySales || 1);
    const daysOfStock = item.quantity / velocity;
    const atRiskValueInr = Math.round(item.quantity * item.unitPrice);

    if (item.quantity > 0 && daysLeft <= 3) {
      const discount = daysLeft <= 1 ? 20 : 10;
      const expiryPhraseEn =
        daysLeft < 0
          ? `Expired ${Math.abs(daysLeft)}d ago`
          : daysLeft === 0
            ? 'Expires today'
            : `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
      const expiryPhraseHi =
        daysLeft < 0
          ? `${Math.abs(daysLeft)} दिन पहले एक्सपायर`
          : daysLeft === 0
            ? 'आज एक्सपायर होगा'
            : `${daysLeft} दिन में एक्सपायर`;

      actions.push({
        id: `exp_${item.id}`,
        itemId: item.id,
        item,
        urgency: 'urgent',
        daysLeft,
        daysOfStock,
        titleEn: `${item.name} (${item.quantity} ${item.unit}) — ${expiryPhraseEn}`,
        titleHi: `${item.name} (${item.quantity} ${item.unit}) — ${expiryPhraseHi}`,
        recommendationEn:
          daysLeft < 0
            ? `Remove from shelf immediately to avoid customer complaints (₹${atRiskValueInr} batch).`
            : item.discountPercent >= discount
              ? `Already at ${item.discountPercent}% off — keep on front counter & remind regulars.`
              : `Move to front shelf and apply ${discount}% clearance discount to recover ₹${Math.round(atRiskValueInr * (1 - discount / 100))}.`,
        recommendationHi:
          daysLeft < 0
            ? `तुरंत शेल्फ से हटाएं ताकि ग्राहक को खराब सामान न जाए (₹${atRiskValueInr} का स्टॉक)।`
            : item.discountPercent >= discount
              ? `${item.discountPercent}% छूट चालू है — काउंटर के आगे रखें और ग्राहकों को बताएं।`
              : `आगे की शेल्फ पर रखें और ${discount}% छूट लगाएं ताकि ₹${Math.round(atRiskValueInr * (1 - discount / 100))} बच सकें।`,
        suggestedActionType: 'apply_discount',
        suggestedDiscount: discount,
        atRiskValueInr,
      });
    } else if (daysOfStock < 2.6 || item.quantity <= 4) {
      const reorderQty = Math.max(6, Math.ceil(velocity * 4));
      actions.push({
        id: `reo_${item.id}`,
        itemId: item.id,
        item,
        urgency: 'reorder',
        daysLeft,
        daysOfStock,
        titleEn: `${item.name}: only ${item.quantity} ${item.unit} left (~${item.avgDailySales}/day)`,
        titleHi: `${item.name}: सिर्फ ${item.quantity} ${item.unit} बचे (~${item.avgDailySales}/दिन बिकते हैं)`,
        recommendationEn:
          item.quantity === 0
            ? `Out of stock! Order ${reorderQty} ${item.unit} right away so customers do not switch to quick-delivery apps.`
            : `Will run out in ~${Math.max(1, Math.floor(daysOfStock))} day(s). Call supplier to reorder ${reorderQty} ${item.unit} today.`,
        recommendationHi:
          item.quantity === 0
            ? `स्टॉक खत्म है! तुरंत ${reorderQty} ${item.unit} मंगाएं वरना ग्राहक दूसरी दुकान या ऐप पर चले जाएंगे।`
            : `~${Math.max(1, Math.floor(daysOfStock))} दिन में खत्म हो जाएगा। आज सप्लायर को ${reorderQty} ${item.unit} का ऑर्डर दें।`,
        suggestedActionType: 'reorder',
        suggestedReorderQty: reorderQty,
        atRiskValueInr: Math.round(reorderQty * item.unitPrice),
      });
    } else if (item.avgDailySales >= 5 && daysLeft > 3) {
      actions.push({
        id: `hlth_${item.id}`,
        itemId: item.id,
        item,
        urgency: 'healthy',
        daysLeft,
        daysOfStock,
        titleEn: `${item.name}: moving steadily (${item.quantity} ${item.unit} on shelf)`,
        titleHi: `${item.name}: बढ़िया बिक्री (${item.quantity} ${item.unit} स्टॉक में)`,
        recommendationEn: `Selling ~${item.avgDailySales} ${item.unit}/day with ${daysLeft} days of freshness left. Keep standard reorder cadence.`,
        recommendationHi: `रोज़ ~${item.avgDailySales} ${item.unit} बिक रहे हैं, ${daysLeft} दिन तक ताज़ा है। सामान्य ऑर्डर जारी रखें।`,
        suggestedActionType: 'log_sale',
        atRiskValueInr: 0,
      });
    }
  }

  const priorityOrder = { urgent: 0, reorder: 1, healthy: 2 };
  return actions.sort((a, b) => {
    if (priorityOrder[a.urgency] !== priorityOrder[b.urgency]) {
      return priorityOrder[a.urgency] - priorityOrder[b.urgency];
    }
    return a.daysLeft - b.daysLeft;
  });
}

export function buildStarterDemoItems(ownerId: string, todayIso: string): Omit<InventoryItem, 'createdAt' | 'updatedAt'>[] {
  return [
    {
      id: 'item_amul_dahi',
      ownerId,
      name: 'Amul Masti Dahi',
      localName: 'दही / dahi',
      category: 'dairy',
      quantity: 12,
      unit: 'cups',
      unitPrice: 35,
      costPrice: 30,
      gstRate: 0,
      barcode: '8901262010012',
      supplierId: 'sup_amul_dist',
      avgDailySales: 5,
      shelfLifeDays: 6,
      addedAtIso: addDaysIso(todayIso, -4),
      expiryDateIso: addDaysIso(todayIso, 2),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_dahi_1', quantity: 5, addedAtIso: addDaysIso(todayIso, -4), expiryDateIso: addDaysIso(todayIso, 2), costPrice: 30 },
        { batchId: 'b_dahi_2', quantity: 7, addedAtIso: addDaysIso(todayIso, -1), expiryDateIso: addDaysIso(todayIso, 5), costPrice: 30 },
      ],
    },
    {
      id: 'item_harvest_bread',
      ownerId,
      name: 'Harvest Gold Bread',
      localName: 'ब्रेड / bread',
      category: 'bakery',
      quantity: 9,
      unit: 'loaves',
      unitPrice: 45,
      costPrice: 37,
      gstRate: 5,
      barcode: '8901491100234',
      supplierId: 'sup_balaji_mart',
      avgDailySales: 6,
      shelfLifeDays: 4,
      addedAtIso: addDaysIso(todayIso, -2),
      expiryDateIso: addDaysIso(todayIso, 2),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_bread_1', quantity: 4, addedAtIso: addDaysIso(todayIso, -2), expiryDateIso: addDaysIso(todayIso, 2), costPrice: 37 },
        { batchId: 'b_bread_2', quantity: 5, addedAtIso: todayIso, expiryDateIso: addDaysIso(todayIso, 4), costPrice: 37 },
      ],
    },
    {
      id: 'item_amul_milk',
      ownerId,
      name: 'Amul Taaza Milk',
      localName: 'दूध / doodh',
      category: 'dairy',
      quantity: 16,
      unit: 'pkts',
      unitPrice: 28,
      costPrice: 25,
      gstRate: 0,
      barcode: '8901262010029',
      supplierId: 'sup_amul_dist',
      avgDailySales: 14,
      shelfLifeDays: 2,
      addedAtIso: todayIso,
      expiryDateIso: addDaysIso(todayIso, 2),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_milk_1', quantity: 16, addedAtIso: todayIso, expiryDateIso: addDaysIso(todayIso, 2), costPrice: 25 },
      ],
    },
    {
      id: 'item_malai_paneer',
      ownerId,
      name: 'Fresh Malai Paneer',
      localName: 'पनीर / paneer',
      category: 'dairy',
      quantity: 7,
      unit: 'pkts',
      unitPrice: 90,
      costPrice: 76,
      gstRate: 0,
      barcode: '8901262010088',
      supplierId: 'sup_amul_dist',
      avgDailySales: 3,
      shelfLifeDays: 5,
      addedAtIso: addDaysIso(todayIso, -1),
      expiryDateIso: addDaysIso(todayIso, 4),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_paneer_1', quantity: 7, addedAtIso: addDaysIso(todayIso, -1), expiryDateIso: addDaysIso(todayIso, 4), costPrice: 76 },
      ],
    },
    {
      id: 'item_maggi_noodles',
      ownerId,
      name: 'Maggi 2-Minute Noodles',
      localName: 'मैगी / maggi',
      category: 'packaged',
      quantity: 4,
      unit: 'pkts',
      unitPrice: 14,
      costPrice: 11.5,
      gstRate: 12,
      barcode: '8901058851434',
      supplierId: 'sup_balaji_mart',
      avgDailySales: 7,
      shelfLifeDays: 240,
      addedAtIso: addDaysIso(todayIso, -14),
      expiryDateIso: addDaysIso(todayIso, 11),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_maggi_1', quantity: 4, addedAtIso: addDaysIso(todayIso, -14), expiryDateIso: addDaysIso(todayIso, 11), costPrice: 11.5 },
      ],
    },
    {
      id: 'item_parle_g',
      ownerId,
      name: 'Parle-G Gold Biscuit',
      localName: 'पारले-जी / biscuit',
      category: 'packaged',
      quantity: 28,
      unit: 'pkts',
      unitPrice: 10,
      costPrice: 8.2,
      gstRate: 12,
      barcode: '8901719101014',
      supplierId: 'sup_balaji_mart',
      avgDailySales: 10,
      shelfLifeDays: 180,
      addedAtIso: addDaysIso(todayIso, -10),
      expiryDateIso: addDaysIso(todayIso, 170),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_parle_1', quantity: 28, addedAtIso: addDaysIso(todayIso, -10), expiryDateIso: addDaysIso(todayIso, 170), costPrice: 8.2 },
      ],
    },
    {
      id: 'item_amul_butter',
      ownerId,
      name: 'Amul Salted Butter',
      localName: 'मक्खन / makkhan',
      category: 'dairy',
      quantity: 3,
      unit: 'pcs',
      unitPrice: 60,
      costPrice: 52,
      gstRate: 12,
      barcode: '8901262010099',
      supplierId: 'sup_amul_dist',
      avgDailySales: 3,
      shelfLifeDays: 90,
      addedAtIso: addDaysIso(todayIso, -12),
      expiryDateIso: addDaysIso(todayIso, 78),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_butter_1', quantity: 3, addedAtIso: addDaysIso(todayIso, -12), expiryDateIso: addDaysIso(todayIso, 78), costPrice: 52 },
      ],
    },
    {
      id: 'item_dolo_650',
      ownerId,
      name: 'Dolo-650 Strip (OTC)',
      localName: 'डोलो / dawai',
      category: 'medical',
      quantity: 14,
      unit: 'strips',
      unitPrice: 34,
      costPrice: 26,
      gstRate: 12,
      barcode: '8904002801650',
      supplierId: 'sup_medicare_agency',
      avgDailySales: 2,
      shelfLifeDays: 365,
      addedAtIso: addDaysIso(todayIso, -30),
      expiryDateIso: addDaysIso(todayIso, 335),
      discountPercent: 0,
      status: 'active',
      batches: [
        { batchId: 'b_dolo_1', quantity: 14, addedAtIso: addDaysIso(todayIso, -30), expiryDateIso: addDaysIso(todayIso, 335), costPrice: 26 },
      ],
    },
  ];
}

export function buildStarterTransactions(ownerId: string): ShopTransaction[] {
  return [
    {
      id: 'tx_demo_1',
      ownerId,
      itemId: 'item_amul_milk',
      itemName: 'Amul Taaza Milk',
      type: 'sale',
      quantity: 8,
      unitPrice: 28,
      totalAmount: 224,
      source: 'voice',
      localTime: '08:15 AM',
    },
    {
      id: 'tx_demo_2',
      ownerId,
      itemId: 'item_harvest_bread',
      itemName: 'Harvest Gold Bread',
      type: 'sale',
      quantity: 4,
      unitPrice: 45,
      totalAmount: 180,
      source: 'pos_billing',
      localTime: '09:05 AM',
    },
    {
      id: 'tx_demo_3',
      ownerId,
      itemId: 'item_parle_g',
      itemName: 'Parle-G Gold Biscuit',
      type: 'sale',
      quantity: 6,
      unitPrice: 10,
      totalAmount: 60,
      source: 'voice',
      localTime: '10:20 AM',
    },
    {
      id: 'tx_demo_4',
      ownerId,
      itemId: 'item_amul_dahi',
      itemName: 'Amul Masti Dahi',
      type: 'sale',
      quantity: 5,
      unitPrice: 35,
      totalAmount: 175,
      source: 'pos_billing',
      localTime: '11:40 AM',
    },
    {
      id: 'tx_demo_5',
      ownerId,
      itemId: 'item_amul_milk',
      itemName: 'Amul Taaza Milk',
      type: 'purchase',
      quantity: 20,
      unitPrice: 25,
      totalAmount: 500,
      source: 'bill_ocr',
      localTime: '07:10 AM',
    },
  ];
}

export function buildStarterCustomers(ownerId: string, todayIso: string) {
  return [
    {
      id: 'cust_ramesh',
      ownerId,
      name: 'Ramesh Sharma',
      phone: '9876543210',
      udhaarBalance: 840,
      loyaltyPoints: 145,
      totalSpent: 4820,
      visitCount: 19,
      lastActivityIso: addDaysIso(todayIso, -1),
      notes: 'Daily morning milk & bread regular',
    },
    {
      id: 'cust_sunita',
      ownerId,
      name: 'Sunita Verma',
      phone: '9811223344',
      udhaarBalance: 320,
      loyaltyPoints: 210,
      totalSpent: 7150,
      visitCount: 28,
      lastActivityIso: todayIso,
      notes: 'Monthly groceries + paneer buyer',
    },
    {
      id: 'cust_amit',
      ownerId,
      name: 'Amit Gupta',
      phone: '9899001122',
      udhaarBalance: 1450,
      loyaltyPoints: 90,
      totalSpent: 3200,
      visitCount: 11,
      lastActivityIso: addDaysIso(todayIso, -4),
      notes: 'Settles Udhaar on 1st of every month',
    },
    {
      id: 'cust_kavita',
      ownerId,
      name: 'Kavita Joshi',
      phone: '9717005566',
      udhaarBalance: 0,
      loyaltyPoints: 340,
      totalSpent: 11200,
      visitCount: 41,
      lastActivityIso: todayIso,
      notes: 'VIP UPI customer — zero pending balance',
    },
  ];
}

export function buildStarterUdhaarEntries(ownerId: string, todayIso: string) {
  return [
    {
      id: 'ud_demo_1',
      ownerId,
      customerId: 'cust_ramesh',
      customerName: 'Ramesh Sharma',
      type: 'credit' as const,
      amount: 540,
      note: 'Weekly dairy & atta pack',
      dateIso: addDaysIso(todayIso, -3),
    },
    {
      id: 'ud_demo_2',
      ownerId,
      customerId: 'cust_ramesh',
      customerName: 'Ramesh Sharma',
      type: 'credit' as const,
      amount: 300,
      note: 'Paneer & bread counter bill',
      dateIso: addDaysIso(todayIso, -1),
    },
    {
      id: 'ud_demo_3',
      ownerId,
      customerId: 'cust_amit',
      customerName: 'Amit Gupta',
      type: 'credit' as const,
      amount: 1450,
      note: 'Monthly staples & snacks',
      dateIso: addDaysIso(todayIso, -4),
    },
    {
      id: 'ud_demo_4',
      ownerId,
      customerId: 'cust_sunita',
      customerName: 'Sunita Verma',
      type: 'payment' as const,
      amount: 500,
      note: 'Paid via UPI',
      dateIso: todayIso,
    },
  ];
}

export function buildStarterSuppliers(ownerId: string) {
  return [
    {
      id: 'sup_amul_dist',
      ownerId,
      name: 'Amul Cold-Chain Distributors',
      phone: '9820112233',
      city: 'Delhi NCR',
      categories: ['dairy' as ItemCategory],
      leadTimeDays: 1,
      rating: 4.8,
      notes: '6 AM morning delivery van for milk, dahi, butter & paneer',
    },
    {
      id: 'sup_balaji_mart',
      ownerId,
      name: 'Shree Balaji Wholesale Mart',
      phone: '9810445566',
      city: 'Sadar Bazar',
      categories: ['packaged' as ItemCategory, 'bakery' as ItemCategory, 'staples' as ItemCategory, 'beverages' as ItemCategory],
      leadTimeDays: 2,
      rating: 4.6,
      notes: 'Best wholesale slab rates on Maggi, Parle-G, bread & atta',
    },
    {
      id: 'sup_medicare_agency',
      ownerId,
      name: 'Apex OTC & Wellness Agency',
      phone: '9871334455',
      city: 'Chandni Chowk',
      categories: ['medical' as ItemCategory],
      leadTimeDays: 2,
      rating: 4.9,
      notes: 'GST invoice with batch expiry printout on OTC items',
    },
  ];
}

export function buildStarterPurchaseOrders(ownerId: string, todayIso: string) {
  return [
    {
      id: 'po_demo_1',
      ownerId,
      supplierId: 'sup_amul_dist',
      supplierName: 'Amul Cold-Chain Distributors',
      status: 'received' as const,
      items: [
        { itemId: 'item_amul_milk', itemName: 'Amul Taaza Milk', quantity: 24, unit: 'pkts', unitCost: 25 },
        { itemId: 'item_amul_dahi', itemName: 'Amul Masti Dahi', quantity: 15, unit: 'cups', unitCost: 30 },
      ],
      totalCost: 1050,
      orderDateIso: addDaysIso(todayIso, -2),
      receivedDateIso: addDaysIso(todayIso, -1),
    },
    {
      id: 'po_demo_2',
      ownerId,
      supplierId: 'sup_balaji_mart',
      supplierName: 'Shree Balaji Wholesale Mart',
      status: 'ordered' as const,
      items: [
        { itemId: 'item_maggi_noodles', itemName: 'Maggi 2-Minute Noodles', quantity: 48, unit: 'pkts', unitCost: 11.5 },
        { itemId: 'item_amul_butter', itemName: 'Amul Salted Butter', quantity: 12, unit: 'pcs', unitCost: 52 },
      ],
      totalCost: 1176,
      orderDateIso: todayIso,
    },
  ];
}

export function buildStarterAuditLogs(ownerId: string, todayIso: string) {
  return [
    {
      id: 'aud_demo_1',
      ownerId,
      itemId: 'item_amul_milk',
      itemName: 'Amul Taaza Milk',
      eventType: 'stock_sale' as const,
      deltaQty: -8,
      previousQty: 24,
      newQty: 16,
      severity: 'info' as const,
      reason: 'Morning voice sale entry (FEFO batch b_milk_1)',
      dateIso: todayIso,
    },
    {
      id: 'aud_demo_2',
      ownerId,
      itemId: 'item_maggi_noodles',
      itemName: 'Maggi 2-Minute Noodles',
      eventType: 'anomaly_flag' as const,
      deltaQty: -14,
      previousQty: 18,
      newQty: 4,
      severity: 'warning' as const,
      reason: 'Sudden 77% stock drop in single shift — verify shelf count',
      dateIso: addDaysIso(todayIso, -1),
    },
    {
      id: 'aud_demo_3',
      ownerId,
      itemId: 'item_amul_dahi',
      itemName: 'Amul Masti Dahi',
      eventType: 'po_receive' as const,
      deltaQty: 7,
      previousQty: 5,
      newQty: 12,
      severity: 'info' as const,
      reason: 'Received fresh FEFO batch from Amul Cold-Chain Distributors',
      dateIso: addDaysIso(todayIso, -1),
    },
  ];
}

