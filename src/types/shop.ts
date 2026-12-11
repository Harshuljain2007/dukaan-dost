export type ShopLanguage = 'en' | 'hi';

export type ActiveTab =
  | 'plan'
  | 'billing'
  | 'stock'
  | 'chat'
  | 'advisor'
  | 'crm'
  | 'suppliers'
  | 'simulator'
  | 'overview';

export type ItemCategory =
  | 'dairy'
  | 'bakery'
  | 'packaged'
  | 'staples'
  | 'beverages'
  | 'medical';

export type ItemStatus = 'active' | 'archived';

export type TransactionType = 'purchase' | 'sale' | 'discount';

export type TransactionSource =
  | 'voice'
  | 'bill_ocr'
  | 'manual'
  | 'quick_action'
  | 'pos_billing'
  | 'offline_sync';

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

export interface StockBatch {
  batchId: string;
  quantity: number;
  addedAtIso: string;
  expiryDateIso: string;
  costPrice: number;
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
  // Backward-compatible extended fields
  barcode?: string;
  costPrice?: number;
  gstRate?: number; // 0, 5, 12, 18
  batches?: StockBatch[];
  supplierId?: string;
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

export interface CustomerRecord {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  udhaarBalance: number;
  loyaltyPoints: number;
  totalSpent: number;
  visitCount: number;
  lastActivityIso: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UdhaarEntry {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  type: 'credit' | 'payment';
  amount: number;
  note: string;
  invoiceId?: string;
  dateIso: string;
  createdAt?: unknown;
}

export interface SupplierRecord {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  city: string;
  categories: ItemCategory[];
  leadTimeDays: number;
  rating: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PurchaseOrderItem {
  itemId: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  ownerId: string;
  supplierId: string;
  supplierName: string;
  status: 'draft' | 'ordered' | 'received';
  items: PurchaseOrderItem[];
  totalCost: number;
  orderDateIso: string;
  receivedDateIso?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface POSInvoiceItem {
  itemId: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  gstRate: number;
  lineTotal: number;
}

export interface POSInvoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  paymentMode: 'cash' | 'upi' | 'udhaar';
  items: POSInvoiceItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  loyaltyDiscount: number;
  grandTotal: number;
  dateIso: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  itemId?: string;
  itemName: string;
  eventType:
    | 'stock_add'
    | 'stock_sale'
    | 'stock_delete'
    | 'discount_change'
    | 'po_receive'
    | 'anomaly_flag'
    | 'udhaar_update';
  deltaQty: number;
  previousQty: number;
  newQty: number;
  severity: 'info' | 'warning' | 'critical';
  reason: string;
  dateIso: string;
  acknowledged?: boolean;
  createdAt?: unknown;
}

export interface OfflineQueuedAction {
  id: string;
  createdAtIso: string;
  kind: 'sale' | 'restock' | 'pos_invoice' | 'udhaar';
  label: string;
  payload: Record<string, unknown>;
}

export type VoiceActionType =
  | 'purchase'
  | 'sale'
  | 'udhaar_credit'
  | 'udhaar_payment'
  | 'check_expiry'
  | 'check_udhaar'
  | 'check_stock';

export interface PendingVoiceAction {
  id: string;
  action: 'purchase' | 'sale' | 'udhaar_credit' | 'udhaar_payment';
  name: string;
  localName: string;
  quantity: number;
  unit: string;
  category: ItemCategory;
  unitPrice: number;
  explicitExpiryIso: string;
  customerName?: string;
  amount?: number;
  matchedItemId?: string;
  confidenceNote: string;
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

export interface ForecastItem {
  item: InventoryItem;
  adjustedDailyDemand: number;
  seasonalLabelEn: string;
  seasonalLabelHi: string;
  seasonalMultiplier: number;
  daysUntilStockOut: number;
  stockOutDateIso: string;
  recommendedReorderQty: number;
  estimatedReorderCost: number;
  priority: 'critical' | 'soon' | 'healthy';
}

export interface ExpiryAlertItem {
  item: InventoryItem;
  earliestBatchId: string;
  earliestExpiryIso: string;
  expiringQty: number;
  daysLeft: number;
  tier: 'expired' | '3d' | '7d' | '15d' | 'safe';
  recommendedDiscount: number;
  atRiskValue: number;
}

export interface AnomalyFlag {
  id: string;
  itemId?: string;
  itemName: string;
  severity: 'warning' | 'critical';
  titleEn: string;
  titleHi: string;
  detailEn: string;
  detailHi: string;
  detectedAtIso: string;
}

export interface ParsedEntryItem {
  action: 'purchase' | 'sale' | 'udhaar_credit' | 'udhaar_payment';
  name: string;
  localName: string;
  quantity: number;
  unit: string;
  category: ItemCategory;
  unitPrice: number;
  explicitExpiryIso: string;
  customerName?: string;
  amount?: number;
}

export interface ParsedEntryResponse {
  intent:
    | 'purchase'
    | 'sale'
    | 'udhaar_credit'
    | 'udhaar_payment'
    | 'check_expiry'
    | 'check_udhaar'
    | 'check_stock'
    | 'check'
    | 'unknown';
  replyEn: string;
  replyHi: string;
  queryTarget?: string;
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

export interface BusinessAdvisorResponse {
  answerEn: string;
  answerHi: string;
  highlights: string[];
  actionTips: string[];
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
  phoneMaxLen: 20,
  barcodeMaxLen: 40,
  noteMaxLen: 240,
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
