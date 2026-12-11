export type ShopLanguage = 'en' | 'hi';

export type ItemCategory =
  | 'dairy'
  | 'bakery'
  | 'packaged'
  | 'staples'
  | 'beverages'
  | 'medical';

export type ItemStatus = 'active' | 'archived';

export type TransactionType = 'purchase' | 'sale' | 'discount';

export type TransactionSource = 'voice' | 'bill_ocr' | 'manual' | 'quick_action';

export type MessageInputMode = 'voice' | 'text' | 'bill_photo' | 'action';

export interface ShopProfile {
  uid: string;
  shopName: string;
  ownerName: string;
  preferredLanguage: ShopLanguage;
  hasSeededDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryItem {
  id: string;
  ownerId: string;
  name: string;
  localName: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  unitPrice: number;
  avgDailySales: number;
  shelfLifeDays: number;
  addedAtIso: string;
  expiryDateIso: string;
  discountPercent: number;
  status: ItemStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShopTransaction {
  id: string;
  ownerId: string;
  itemId: string;
  itemName: string;
  type: TransactionType;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  source: TransactionSource;
  createdAt?: unknown;
  localTime?: string;
}

export interface AssistantMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  inputMode: MessageInputMode;
  summaryNote: string;
  createdAt?: unknown;
  localTime?: string;
}

export type ActionUrgency = 'urgent' | 'reorder' | 'healthy';

export interface DailyActionItem {
  id: string;
  itemId: string;
  item: InventoryItem;
  urgency: ActionUrgency;
  daysLeft: number;
  daysOfStock: number;
  titleEn: string;
  titleHi: string;
  recommendationEn: string;
  recommendationHi: string;
  suggestedActionType: 'apply_discount' | 'reorder' | 'log_sale';
  suggestedDiscount?: number;
  suggestedReorderQty?: number;
  atRiskValueInr: number;
}

export interface ParsedEntryItem {
  action: 'purchase' | 'sale';
  name: string;
  localName: string;
  quantity: number;
  unit: string;
  category: ItemCategory;
  unitPrice: number;
  explicitExpiryIso: string;
}

export interface ParsedEntryResponse {
  intent: 'purchase' | 'sale' | 'check' | 'unknown';
  replyEn: string;
  replyHi: string;
  entries: ParsedEntryItem[];
}

export interface ParsedBillResponse {
  supplierName: string;
  summaryEn: string;
  summaryHi: string;
  entries: Array<{
    name: string;
    localName: string;
    quantity: number;
    unit: string;
    category: ItemCategory;
    unitPrice: number;
    explicitExpiryIso: string;
  }>;
}

// Validation constants mirrored verbatim from firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLen: 128,
  shopNameMaxLen: 80,
  ownerNameMaxLen: 80,
  itemNameMaxLen: 80,
  localNameMaxLen: 80,
  unitMaxLen: 24,
  dateIsoMinLen: 10,
  dateIsoMaxLen: 32,
  messageTextMaxLen: 1000,
  summaryNoteMaxLen: 240,
} as const;

export const VALID_CATEGORIES: readonly ItemCategory[] = [
  'dairy',
  'bakery',
  'packaged',
  'staples',
  'beverages',
  'medical',
];

export function sanitizeString(val: string, maxLen: number, fallback = ''): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function normalizeCategory(raw: string): ItemCategory {
  const lower = (raw ?? '').toLowerCase().trim();
  if (VALID_CATEGORIES.includes(lower as ItemCategory)) {
    return lower as ItemCategory;
  }
  if (lower.includes('milk') || lower.includes('curd') || lower.includes('dairy')) return 'dairy';
  if (lower.includes('bread') || lower.includes('bake') || lower.includes('cake')) return 'bakery';
  if (lower.includes('drink') || lower.includes('tea') || lower.includes('juice')) return 'beverages';
  if (lower.includes('med') || lower.includes('pharma')) return 'medical';
  if (lower.includes('rice') || lower.includes('dal') || lower.includes('atta') || lower.includes('grain')) return 'staples';
  return 'packaged';
}

export function createSafeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}_${ts}_${rand}`;
}
