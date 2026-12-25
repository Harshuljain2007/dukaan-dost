import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  ActiveTab,
  AnomalyFlag,
  AssistantMessage,
  AuditLogEntry,
  BLUEPRINT_LIMITS,
  BusinessAdvisorResponse,
  createSafeDocId,
  CustomerRecord,
  ExpiryAlertItem,
  ForecastItem,
  InventoryItem,
  ItemCategory,
  MessageInputMode,
  normalizeCategory,
  OfflineQueuedAction,
  ParsedBillResponse,
  ParsedEntryResponse,
  PendingVoiceAction,
  POSInvoice,
  POSInvoiceItem,
  PurchaseOrder,
  PurchaseOrderItem,
  sanitizeString,
  ShopLanguage,
  ShopProfile,
  ShopTransaction,
  SupplierRecord,
  TransactionSource,
  UdhaarEntry,
} from '../types/shop';
import {
  SHELF_LIFE_TABLE,
  addDaysIso,
  buildStarterAuditLogs,
  buildStarterCustomers,
  buildStarterDemoItems,
  buildStarterPurchaseOrders,
  buildStarterSuppliers,
  buildStarterTransactions,
  buildStarterUdhaarEntries,
  computeDailyActions,
  formatShortDate,
  getTodayIso,
  lookupShelfLife,
} from '../data/shelfLife';
import {
  addFefoBatch,
  BusinessPerformanceSummary,
  computeBusinessPerformance,
  computeExpiryAlerts,
  computeInventoryForecasts,
  computeWeeklySavings,
  deductFefoBatches,
  defaultGstRate,
  detectInventoryAnomalies,
  detectPriceHikes,
  effectiveCostPrice,
  PriceHikeAlert,
  WeeklySavingsSummary,
} from '../lib/analytics';

export type { ActiveTab };

const OFFLINE_QUEUE_KEY = 'dukaan-dost-offline-queue-v1';

interface ShopContextValue {
  user: User | null;
  authReady: boolean;
  profile: ShopProfile | null;
  isDemoMode: boolean;
  isLoadingData: boolean;
  isOnline: boolean;
  offlineQueue: OfflineQueuedAction[];
  syncOfflineQueue: () => Promise<void>;
  language: ShopLanguage;
  setLanguage: (lang: ShopLanguage) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  dayOffset: number;
  setDayOffset: (days: number) => void;
  virtualTodayIso: string;
  items: InventoryItem[];
  transactions: ShopTransaction[];
  messages: AssistantMessage[];
  customers: CustomerRecord[];
  udhaarEntries: UdhaarEntry[];
  suppliers: SupplierRecord[];
  purchaseOrders: PurchaseOrder[];
  invoices: POSInvoice[];
  auditLogs: AuditLogEntry[];
  dailyActions: ReturnType<typeof computeDailyActions>;
  expiryAlerts: ExpiryAlertItem[];
  forecasts: ForecastItem[];
  businessSummary: BusinessPerformanceSummary;
  anomalies: AnomalyFlag[];
  priceHikeAlerts: PriceHikeAlert[];
  weeklySavings: WeeklySavingsSummary;
  pendingVoiceActions: PendingVoiceAction[];
  updatePendingVoiceAction: (id: string, patch: Partial<PendingVoiceAction>) => void;
  removePendingVoiceAction: (id: string) => void;
  clearPendingVoiceActions: () => void;
  commitPendingVoiceActions: () => Promise<void>;
  parseVoiceOrTextToPendingActions: (
    rawText: string,
    inputMode: 'voice' | 'text'
  ) => Promise<{ ok: boolean; error?: string; pendingCount?: number }>;
  authError: string | null;
  clearAuthError: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateShopName: (shopName: string) => Promise<void>;
  seedStarterStock: () => Promise<void>;
  addOrRestockItem: (input: {
    name: string;
    localName?: string;
    category?: ItemCategory;
    quantity: number;
    unit?: string;
    unitPrice?: number;
    costPrice?: number;
    gstRate?: number;
    barcode?: string;
    supplierId?: string;
    avgDailySales?: number;
    explicitExpiryIso?: string;
    source?: TransactionSource;
  }) => Promise<InventoryItem>;
  recordSale: (itemId: string, qty: number, source?: TransactionSource) => Promise<void>;
  applyItemDiscount: (itemId: string, discountPercent: number) => Promise<void>;
  updateInventoryItem: (
    itemId: string,
    patch: {
      name?: string;
      category?: ItemCategory;
      quantity?: number;
      unit?: string;
      unitPrice?: number;
      costPrice?: number;
      gstRate?: number;
      barcode?: string;
      expiryDateIso?: string;
      discountPercent?: number;
    }
  ) => Promise<void>;
  deleteInventoryItem: (itemId: string) => Promise<void>;
  processVoiceOrTextEntry: (
    rawText: string,
    inputMode: 'voice' | 'text'
  ) => Promise<{ ok: boolean; error?: string }>;
  processSupplierBillImage: (
    imageBase64: string,
    mimeType: string,
    label?: string
  ) => Promise<{ ok: boolean; error?: string; itemCount?: number }>;
  createPOSInvoice: (input: {
    cart: Array<{ itemId: string; quantity: number }>;
    customerId?: string;
    customerName: string;
    customerPhone?: string;
    paymentMode: 'cash' | 'upi' | 'udhaar';
    redeemPoints?: number;
  }) => Promise<POSInvoice | null>;
  addCustomer: (input: {
    name: string;
    phone: string;
    openingUdhaar?: number;
    notes?: string;
  }) => Promise<CustomerRecord>;
  recordUdhaarEntry: (input: {
    customerId: string;
    type: 'credit' | 'payment';
    amount: number;
    note: string;
    invoiceId?: string;
  }) => Promise<void>;
  redeemLoyaltyPoints: (customerId: string, points: number) => Promise<void>;
  addSupplier: (input: {
    name: string;
    phone: string;
    city: string;
    categories: ItemCategory[];
    leadTimeDays: number;
    notes?: string;
  }) => Promise<SupplierRecord>;
  createPurchaseOrder: (input: {
    supplierId: string;
    items: PurchaseOrderItem[];
  }) => Promise<PurchaseOrder | null>;
  receivePurchaseOrder: (poId: string) => Promise<void>;
  askBusinessAdvisor: (question: string) => Promise<BusinessAdvisorResponse>;
}

const ShopContext = createContext<ShopContextValue | null>(null);

function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts === 'object') {
    const maybe = ts as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybe.toMillis === 'function') {
      return maybe.toMillis();
    }
    if (typeof maybe.seconds === 'number') {
      const nanos = typeof maybe.nanoseconds === 'number' ? maybe.nanoseconds : 0;
      return maybe.seconds * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return 0;
}

function loadOfflineQueue(): OfflineQueuedAction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildInitialDemoMessages(ownerId: string): AssistantMessage[] {
  return [
    {
      id: 'msg_welcome_1',
      ownerId,
      role: 'assistant',
      text: 'Namaste! Hindi, Hinglish ya English me bolein — stock add/sale, expiry check, ya customer Udhaar balance poochein. Save karne se pehle editable confirmation card dikhega.',
      inputMode: 'action',
      summaryNote: 'AI Voice Assistant · FEFO Expiry · Udhaar & Stock Queries Ready',
      localTime: '08:00 AM',
    },
  ];
}

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<ShopProfile | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedAction[]>(() => loadOfflineQueue());

  const [language, setLanguageState] = useState<ShopLanguage>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'dark';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [globalSearch, setGlobalSearch] = useState('');
  const [dayOffset, setDayOffset] = useState(0);
  const [pendingVoiceActions, setPendingVoiceActions] = useState<PendingVoiceAction[]>([]);

  // Local demo state
  const [demoItems, setDemoItems] = useState<InventoryItem[]>(() =>
    buildStarterDemoItems('demo_shop', getTodayIso(0))
  );
  const [demoTransactions, setDemoTransactions] = useState<ShopTransaction[]>(() =>
    buildStarterTransactions('demo_shop')
  );
  const [demoMessages, setDemoMessages] = useState<AssistantMessage[]>(() =>
    buildInitialDemoMessages('demo_shop')
  );
  const [demoCustomers, setDemoCustomers] = useState<CustomerRecord[]>(() =>
    buildStarterCustomers('demo_shop', getTodayIso(0))
  );
  const [demoUdhaar, setDemoUdhaar] = useState<UdhaarEntry[]>(() =>
    buildStarterUdhaarEntries('demo_shop', getTodayIso(0))
  );
  const [demoSuppliers, setDemoSuppliers] = useState<SupplierRecord[]>(() =>
    buildStarterSuppliers('demo_shop')
  );
  const [demoPOs, setDemoPOs] = useState<PurchaseOrder[]>(() =>
    buildStarterPurchaseOrders('demo_shop', getTodayIso(0))
  );
  const [demoInvoices, setDemoInvoices] = useState<POSInvoice[]>([]);
  const [demoAuditLogs, setDemoAuditLogs] = useState<AuditLogEntry[]>(() =>
    buildStarterAuditLogs('demo_shop', getTodayIso(0))
  );

  // Live Firestore synced state
  const [cloudItems, setCloudItems] = useState<InventoryItem[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<ShopTransaction[]>([]);
  const [cloudMessages, setCloudMessages] = useState<AssistantMessage[]>([]);
  const [cloudCustomers, setCloudCustomers] = useState<CustomerRecord[]>([]);
  const [cloudUdhaar, setCloudUdhaar] = useState<UdhaarEntry[]>([]);
  const [cloudSuppliers, setCloudSuppliers] = useState<SupplierRecord[]>([]);
  const [cloudPOs, setCloudPOs] = useState<PurchaseOrder[]>([]);
  const [cloudInvoices, setCloudInvoices] = useState<POSInvoice[]>([]);
  const [cloudAuditLogs, setCloudAuditLogs] = useState<AuditLogEntry[]>([]);

  const isDemoMode = !user;
  const virtualTodayIso = useMemo(() => getTodayIso(dayOffset), [dayOffset]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // Ignore storage quota issues
    }
  }, [offlineQueue]);

  const enqueueOfflineAction = useCallback((action: Omit<OfflineQueuedAction, 'id' | 'createdAtIso'>) => {
    const entry: OfflineQueuedAction = {
      ...action,
      id: createSafeDocId('off'),
      createdAtIso: new Date().toISOString(),
    };
    setOfflineQueue((prev) => [...prev, entry]);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem('dukaan-dost-theme-v4', next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const setLanguage = useCallback(
    (lang: ShopLanguage) => {
      setLanguageState(lang);
      if (user?.uid && profile) {
        updateDoc(doc(db, 'users', user.uid), {
          preferredLanguage: lang,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          console.error('Failed to persist language preference:', error);
        });
      }
    },
    [user?.uid, profile]
  );

  // Auth listener & profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setCloudItems([]);
        setCloudTransactions([]);
        setCloudMessages([]);
        setCloudCustomers([]);
        setCloudUdhaar([]);
        setCloudSuppliers([]);
        setCloudPOs([]);
        setCloudInvoices([]);
        setCloudAuditLogs([]);
        return;
      }

      setIsLoadingData(true);
      const profilePath = `users/${nextUser.uid}`;
      try {
        const profileRef = doc(db, 'users', nextUser.uid);
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          const data = snap.data() as ShopProfile;
          setProfile(data);
          if (data.preferredLanguage === 'en' || data.preferredLanguage === 'hi') {
            setLanguageState(data.preferredLanguage);
          }
        } else {
          const ownerName = sanitizeString(
            nextUser.displayName || 'Shop Owner',
            BLUEPRINT_LIMITS.ownerNameMaxLen,
            'Shop Owner'
          );
          const firstName = ownerName.split(' ')[0] || 'My';
          const newProfile: ShopProfile = {
            uid: nextUser.uid,
            shopName: sanitizeString(
              `${firstName}'s Store`,
              BLUEPRINT_LIMITS.shopNameMaxLen,
              'My Store'
            ),
            ownerName,
            preferredLanguage: language,
            hasSeededDemo: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, newProfile);
          setProfile(newProfile);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, profilePath);
      } finally {
        setIsLoadingData(false);
      }
    });

    return () => unsub();
  }, []);

  const uid = user?.uid ?? null;
  const profileReady = Boolean(profile && profile.uid === uid);

  // Real-time Firestore listeners for core & new subcollections
  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const sub = <T,>(
      subPath: string,
      maxDocs: number,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      sorter?: (a: T, b: T) => number,
      mapExtra?: (raw: Record<string, unknown>, id: string) => T
    ) => {
      const fullPath = `users/${uid}/${subPath}`;
      const q = query(collection(db, fullPath), where('ownerId', '==', uid), limit(maxDocs));
      return onSnapshot(
        q,
        (snapshot) => {
          const list = snapshot.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            if (mapExtra) return mapExtra(raw, d.id);
            return { ...raw, id: d.id } as T;
          });
          if (sorter) list.sort(sorter);
          setter(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, fullPath)
      );
    };

    const unsubs = [
      sub<InventoryItem>('items', 80, setCloudItems, (a, b) =>
        a.expiryDateIso.localeCompare(b.expiryDateIso)
      ),
      sub<ShopTransaction>(
        'transactions',
        200,
        setCloudTransactions,
        (a, b) => (extractTimestampMs(b.createdAt) || Date.now()) - (extractTimestampMs(a.createdAt) || Date.now()),
        (raw, id) => {
          const ms = extractTimestampMs(raw.createdAt);
          return {
            ...(raw as Omit<ShopTransaction, 'id'>),
            id,
            localTime: ms
              ? new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
              : 'Just now',
          };
        }
      ),
      sub<AssistantMessage>(
        'messages',
        40,
        setCloudMessages,
        (a, b) => (extractTimestampMs(a.createdAt) || Date.now()) - (extractTimestampMs(b.createdAt) || Date.now()),
        (raw, id) => {
          const ms = extractTimestampMs(raw.createdAt);
          return {
            ...(raw as Omit<AssistantMessage, 'id'>),
            id,
            localTime: ms
              ? new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
              : 'Just now',
          };
        }
      ),
      sub<CustomerRecord>('customers', 80, setCloudCustomers, (a, b) => b.udhaarBalance - a.udhaarBalance),
      sub<UdhaarEntry>('udhaarEntries', 80, setCloudUdhaar, (a, b) =>
        b.dateIso.localeCompare(a.dateIso)
      ),
      sub<SupplierRecord>('suppliers', 50, setCloudSuppliers, (a, b) => a.name.localeCompare(b.name)),
      sub<PurchaseOrder>('purchaseOrders', 50, setCloudPOs, (a, b) =>
        b.orderDateIso.localeCompare(a.orderDateIso)
      ),
      sub<POSInvoice>('invoices', 60, setCloudInvoices, (a, b) =>
        b.dateIso.localeCompare(a.dateIso)
      ),
      sub<AuditLogEntry>('auditLogs', 80, setCloudAuditLogs, (a, b) =>
        (extractTimestampMs(b.createdAt) || Date.now()) - (extractTimestampMs(a.createdAt) || Date.now())
      ),
    ];

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, profileReady]);

  const items = isDemoMode ? demoItems : cloudItems;
  const invoices = isDemoMode ? demoInvoices : cloudInvoices;
  const transactions = useMemo<ShopTransaction[]>(() => {
    if (isDemoMode) return demoTransactions;
    if (cloudTransactions.length > 0) return cloudTransactions;
    if (cloudInvoices.length === 0) return [];
    // Seamless fallback: surface POS invoice sales if transactions subcollection has not synced yet
    return cloudInvoices.flatMap((inv) =>
      inv.items.map((li, idx) => ({
        id: `invtx_${inv.id}_${idx}`,
        ownerId: inv.ownerId,
        itemId: li.itemId,
        itemName: li.name,
        type: 'sale' as const,
        quantity: li.quantity,
        unitPrice: li.unitPrice,
        totalAmount: Math.round(li.lineTotal),
        source: 'pos_billing' as const,
        localTime: inv.dateIso,
      }))
    );
  }, [isDemoMode, demoTransactions, cloudTransactions, cloudInvoices]);
  const messages = isDemoMode
    ? demoMessages
    : cloudMessages.length > 0
      ? cloudMessages
      : buildInitialDemoMessages(uid || 'shop');
  const customers = isDemoMode ? demoCustomers : cloudCustomers;
  const udhaarEntries = isDemoMode ? demoUdhaar : cloudUdhaar;
  const suppliers = isDemoMode ? demoSuppliers : cloudSuppliers;
  const purchaseOrders = isDemoMode ? demoPOs : cloudPOs;
  const auditLogs = isDemoMode ? demoAuditLogs : cloudAuditLogs;

  const dailyActions = useMemo(
    () => computeDailyActions(items, virtualTodayIso),
    [items, virtualTodayIso]
  );
  const expiryAlerts = useMemo(
    () => computeExpiryAlerts(items, virtualTodayIso),
    [items, virtualTodayIso]
  );
  const forecasts = useMemo(
    () => computeInventoryForecasts(items, transactions, virtualTodayIso),
    [items, transactions, virtualTodayIso]
  );
  const businessSummary = useMemo(
    () => computeBusinessPerformance(items, transactions, invoices, customers, virtualTodayIso),
    [items, transactions, invoices, customers, virtualTodayIso]
  );
  const anomalies = useMemo(
    () => detectInventoryAnomalies(items, transactions, auditLogs, virtualTodayIso),
    [items, transactions, auditLogs, virtualTodayIso]
  );
  const priceHikeAlerts = useMemo(
    () => detectPriceHikes(items, transactions, virtualTodayIso),
    [items, transactions, virtualTodayIso]
  );
  const weeklySavings = useMemo(
    () => computeWeeklySavings(items, transactions, virtualTodayIso),
    [items, transactions, virtualTodayIso]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
      setActiveTab('plan');
      showToast(language === 'hi' ? 'Google से साइन इन हो गया!' : 'Signed in with Google. Cloud sync active.');
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Sign-in could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, [language, showToast]);

  const logout = useCallback(async () => {
    await signOutUser();
    setActiveTab('overview');
    showToast(language === 'hi' ? 'साइन आउट हो गया।' : 'Signed out.');
  }, [language, showToast]);

  const updateShopName = useCallback(
    async (rawName: string) => {
      const cleanName = sanitizeString(rawName, BLUEPRINT_LIMITS.shopNameMaxLen, 'My Store');
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid), {
          shopName: cleanName,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, shopName: cleanName } : prev));
        showToast(language === 'hi' ? 'दुकान का नाम अपडेट हुआ।' : 'Shop name updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid, language, showToast]
  );

  const appendMessage = useCallback(
    async (role: 'user' | 'assistant', text: string, inputMode: MessageInputMode, summaryNote = '') => {
      const cleanText = sanitizeString(text, BLUEPRINT_LIMITS.messageTextMaxLen, 'Update');
      const cleanSummary = sanitizeString(summaryNote, BLUEPRINT_LIMITS.summaryNoteMaxLen, '');
      const msgId = createSafeDocId('msg');
      const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

      if (!uid || !navigator.onLine) {
        setDemoMessages((prev) => [
          ...prev,
          {
            id: msgId,
            ownerId: uid || 'demo_shop',
            role,
            text: cleanText,
            inputMode,
            summaryNote: cleanSummary,
            localTime: nowTime,
          },
        ]);
        if (!uid) return;
      }

      if (uid && navigator.onLine) {
        try {
          await setDoc(doc(db, 'users', uid, 'messages', msgId), {
            ownerId: uid,
            role,
            text: cleanText,
            inputMode,
            summaryNote: cleanSummary,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${uid}/messages/${msgId}`);
        }
      }
    },
    [uid]
  );

  const recordAudit = useCallback(
    async (entry: Omit<AuditLogEntry, 'id' | 'ownerId' | 'dateIso' | 'createdAt'>) => {
      const logId = createSafeDocId('aud');
      const dateIso = getTodayIso(0);
      const safeReason = sanitizeString(entry.reason, BLUEPRINT_LIMITS.noteMaxLen, 'Inventory update');
      const safeName = sanitizeString(entry.itemName, BLUEPRINT_LIMITS.itemNameMaxLen, 'Item');

      if (!uid) {
        setDemoAuditLogs((prev) => [
          {
            ...entry,
            id: logId,
            ownerId: 'demo_shop',
            itemName: safeName,
            reason: safeReason,
            dateIso,
          },
          ...prev,
        ]);
        return;
      }

      if (!navigator.onLine) return;
      try {
        await setDoc(doc(db, 'users', uid, 'auditLogs', logId), {
          ownerId: uid,
          ...(entry.itemId ? { itemId: entry.itemId } : {}),
          itemName: safeName,
          eventType: entry.eventType,
          deltaQty: entry.deltaQty,
          previousQty: Math.max(0, entry.previousQty),
          newQty: Math.max(0, entry.newQty),
          severity: entry.severity,
          reason: safeReason,
          dateIso,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking audit telemetry
      }
    },
    [uid]
  );

  const logTransaction = useCallback(
    async (tx: {
      itemId: string;
      itemName: string;
      type: 'purchase' | 'sale' | 'discount';
      quantity: number;
      unitPrice: number;
      totalAmount: number;
      source: TransactionSource;
    }) => {
      const txId = createSafeDocId('tx');
      const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const safeItemName = sanitizeString(tx.itemName, BLUEPRINT_LIMITS.itemNameMaxLen, 'Item');
      const safeQty = Number.isFinite(tx.quantity) ? Math.max(0, Math.round(tx.quantity)) : 0;
      const safeUnitPrice = Number.isFinite(tx.unitPrice) ? Math.max(0, Number(tx.unitPrice.toFixed(2))) : 0;
      const safeTotal = Number.isFinite(tx.totalAmount) ? Math.max(0, Math.round(tx.totalAmount)) : 0;
      const safeItemId = /^[a-zA-Z0-9_-]+$/.test(tx.itemId) ? tx.itemId : createSafeDocId('item');

      const optimisticEntry: ShopTransaction = {
        id: txId,
        ownerId: uid || 'demo_shop',
        itemId: safeItemId,
        itemName: safeItemName,
        type: tx.type,
        quantity: safeQty,
        unitPrice: safeUnitPrice,
        totalAmount: safeTotal,
        source: tx.source,
        createdAt: Date.now(),
        localTime: nowTime,
      };

      if (!uid) {
        setDemoTransactions((prev) => [optimisticEntry, ...prev]);
        return;
      }

      // Immediately show in "Today's Sales & Stock Log" even while Firestore syncs or offline
      setCloudTransactions((prev) => [optimisticEntry, ...prev.filter((row) => row.id !== txId)]);

      if (!navigator.onLine) return;
      try {
        await setDoc(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          itemId: safeItemId,
          itemName: safeItemName,
          type: tx.type,
          quantity: safeQty,
          unitPrice: safeUnitPrice,
          totalAmount: safeTotal,
          source: tx.source,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/transactions/${txId}`);
      }
    },
    [uid]
  );

  const seedStarterStock = useCallback(async () => {
    const today = getTodayIso(0);
    if (!uid) {
      setDemoItems(buildStarterDemoItems('demo_shop', today));
      setDemoTransactions(buildStarterTransactions('demo_shop'));
      setDemoCustomers(buildStarterCustomers('demo_shop', today));
      setDemoUdhaar(buildStarterUdhaarEntries('demo_shop', today));
      setDemoSuppliers(buildStarterSuppliers('demo_shop'));
      setDemoPOs(buildStarterPurchaseOrders('demo_shop', today));
      setDemoAuditLogs(buildStarterAuditLogs('demo_shop', today));
      showToast(language === 'hi' ? 'सैंपल दुकान डेटा रीसेट हो गया।' : 'Sample smart retail dataset refreshed.');
      return;
    }

    const batch = writeBatch(db);
    for (const item of buildStarterDemoItems(uid, today)) {
      const { id, ...fields } = item;
      batch.set(doc(db, 'users', uid, 'items', id), {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const tx of buildStarterTransactions(uid)) {
      batch.set(doc(db, 'users', uid, 'transactions', createSafeDocId('tx')), {
        ownerId: uid,
        itemId: tx.itemId,
        itemName: tx.itemName,
        type: tx.type,
        quantity: tx.quantity,
        unitPrice: tx.unitPrice,
        totalAmount: tx.totalAmount,
        source: tx.source,
        createdAt: serverTimestamp(),
      });
    }
    for (const c of buildStarterCustomers(uid, today)) {
      const { id, ...fields } = c;
      batch.set(doc(db, 'users', uid, 'customers', id), {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const u of buildStarterUdhaarEntries(uid, today)) {
      const { id, ...fields } = u;
      batch.set(doc(db, 'users', uid, 'udhaarEntries', id), {
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    for (const s of buildStarterSuppliers(uid)) {
      const { id, ...fields } = s;
      batch.set(doc(db, 'users', uid, 'suppliers', id), {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const p of buildStarterPurchaseOrders(uid, today)) {
      const { id, ...fields } = p;
      batch.set(doc(db, 'users', uid, 'purchaseOrders', id), {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', uid), {
      hasSeededDemo: true,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setProfile((prev) => (prev ? { ...prev, hasSeededDemo: true } : prev));
      showToast(
        language === 'hi'
          ? 'सैंपल स्टॉक, ग्राहक उधार और सप्लायर डेटा लोड हो गया!'
          : 'Loaded starter stock, Udhaar CRM & suppliers into your cloud shop.'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/items`);
    }
  }, [uid, language, showToast]);

  const addOrRestockItem = useCallback(
    async (input: {
      name: string;
      localName?: string;
      category?: ItemCategory;
      quantity: number;
      unit?: string;
      unitPrice?: number;
      costPrice?: number;
      gstRate?: number;
      barcode?: string;
      supplierId?: string;
      avgDailySales?: number;
      explicitExpiryIso?: string;
      source?: TransactionSource;
    }): Promise<InventoryItem> => {
      const today = getTodayIso(0);
      const qty = Math.max(1, Math.round(input.quantity || 1));
      const cleanName = sanitizeString(input.name, BLUEPRINT_LIMITS.itemNameMaxLen, 'Store Item');
      const fallbackCat = normalizeCategory(input.category || 'packaged');
      const shelfInfo = lookupShelfLife(cleanName, input.localName || '', fallbackCat);
      const resolvedCat = input.category ? normalizeCategory(input.category) : shelfInfo.category;

      const resolvedUnit = sanitizeString(
        input.unit || shelfInfo.unit,
        BLUEPRINT_LIMITS.unitMaxLen,
        shelfInfo.unit
      );
      const resolvedLocalName = sanitizeString(
        input.localName || shelfInfo.localName,
        BLUEPRINT_LIMITS.localNameMaxLen,
        ''
      );
      const resolvedPrice =
        typeof input.unitPrice === 'number' && input.unitPrice > 0
          ? Math.round(input.unitPrice)
          : shelfInfo.unitPrice;
      const resolvedCost =
        typeof input.costPrice === 'number' && input.costPrice > 0
          ? Number(input.costPrice.toFixed(2))
          : Math.max(1, Math.round(resolvedPrice * 0.84));
      const resolvedGst =
        typeof input.gstRate === 'number' ? input.gstRate : defaultGstRate(resolvedCat);
      const resolvedDailySales =
        typeof input.avgDailySales === 'number' && input.avgDailySales > 0
          ? input.avgDailySales
          : shelfInfo.avgDailySales;

      const validExplicitExpiry =
        input.explicitExpiryIso && /^\d{4}-\d{2}-\d{2}$/.test(input.explicitExpiryIso)
          ? input.explicitExpiryIso
          : addDaysIso(today, shelfInfo.shelfLifeDays);

      const existing = items.find(
        (it) =>
          it.status === 'active' &&
          (it.name.toLowerCase() === cleanName.toLowerCase() ||
            (input.barcode && it.barcode && it.barcode === input.barcode) ||
            (resolvedLocalName &&
              it.localName.toLowerCase().includes(resolvedLocalName.toLowerCase().split('/')[0].trim())))
      );

      if (uid && !navigator.onLine) {
        enqueueOfflineAction({
          kind: 'restock',
          label: `+${qty} ${cleanName}`,
          payload: input as unknown as Record<string, unknown>,
        });
        showToast(language === 'hi' ? 'ऑफ़लाइन सेव हुआ — नेट आने पर सिंक होगा।' : 'Saved offline — will sync automatically.');
      }

      if (existing) {
        const previousCost = effectiveCostPrice(existing);
        const fefo = addFefoBatch(existing, qty, today, validExplicitExpiry, resolvedCost);
        const nextSellingMrp =
          typeof input.unitPrice === 'number' && input.unitPrice > 0
            ? Math.round(input.unitPrice)
            : existing.unitPrice;
        const updatedItem: InventoryItem = {
          ...existing,
          quantity: fefo.totalQuantity,
          unitPrice: nextSellingMrp,
          expiryDateIso: fefo.earliestExpiryIso,
          addedAtIso: today,
          discountPercent: 0,
          batches: fefo.updatedBatches,
          costPrice: resolvedCost,
          barcode: input.barcode || existing.barcode,
          gstRate: input.gstRate ?? existing.gstRate ?? resolvedGst,
          supplierId: input.supplierId || existing.supplierId,
        };

        if (!uid || !navigator.onLine) {
          if (!uid) setDemoItems((prev) => prev.map((it) => (it.id === existing.id ? updatedItem : it)));
          else setCloudItems((prev) => prev.map((it) => (it.id === existing.id ? updatedItem : it)));
        } else {
          try {
            await updateDoc(doc(db, 'users', uid, 'items', existing.id), {
              quantity: fefo.totalQuantity,
              unitPrice: nextSellingMrp,
              expiryDateIso: fefo.earliestExpiryIso,
              addedAtIso: today,
              discountPercent: 0,
              batches: fefo.updatedBatches,
              costPrice: resolvedCost,
              ...(updatedItem.barcode ? { barcode: updatedItem.barcode } : {}),
              gstRate: updatedItem.gstRate ?? resolvedGst,
              ...(updatedItem.supplierId ? { supplierId: updatedItem.supplierId } : {}),
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/items/${existing.id}`);
          }
        }

        await logTransaction({
          itemId: existing.id,
          itemName: existing.name,
          type: 'purchase',
          quantity: qty,
          unitPrice: resolvedCost,
          totalAmount: qty * resolvedCost,
          source: input.source || 'manual',
        });

        const priceIncreased =
          typeof input.costPrice === 'number' && input.costPrice > 0 && resolvedCost > previousCost;
        const hikeDiff = +(resolvedCost - previousCost).toFixed(2);
        const hikePct = previousCost > 0 ? Math.round((hikeDiff / previousCost) * 100) : 0;

        await recordAudit({
          itemId: existing.id,
          itemName: existing.name,
          eventType: priceIncreased ? 'anomaly_flag' : 'stock_add',
          deltaQty: qty,
          previousQty: existing.quantity,
          newQty: fefo.totalQuantity,
          severity: priceIncreased ? 'warning' : 'info',
          reason: priceIncreased
            ? `Purchase price hiked ₹${previousCost} → ₹${resolvedCost} (+₹${hikeDiff} / +${hikePct}%) on +${qty} ${existing.unit}`
            : `Added FEFO batch (+${qty} ${existing.unit}, Exp ${formatShortDate(validExplicitExpiry)})`,
        });

        if (priceIncreased) {
          showToast(
            language === 'hi'
              ? `कीमत बढ़ी अलर्ट: ${existing.name} का खरीद रेट ₹${previousCost} → ₹${resolvedCost} (+${hikePct}%) बढ़ गया!`
              : `Price Hike Alert: ${existing.name} purchase price rose ₹${previousCost} → ₹${resolvedCost} (+₹${hikeDiff} / +${hikePct}%)!`
          );
        }

        return updatedItem;
      }

      const itemId = createSafeDocId('item');
      const initialBatch = [
        {
          batchId: `b_${Date.now().toString(36).slice(-5)}`,
          quantity: qty,
          addedAtIso: today,
          expiryDateIso: validExplicitExpiry,
          costPrice: resolvedCost,
        },
      ];
      const newItem: InventoryItem = {
        id: itemId,
        ownerId: uid || 'demo_shop',
        name: cleanName,
        localName: resolvedLocalName,
        category: resolvedCat,
        quantity: qty,
        unit: resolvedUnit,
        unitPrice: resolvedPrice,
        costPrice: resolvedCost,
        gstRate: resolvedGst,
        ...(input.barcode ? { barcode: sanitizeString(input.barcode, BLUEPRINT_LIMITS.barcodeMaxLen) } : {}),
        ...(input.supplierId ? { supplierId: input.supplierId } : {}),
        avgDailySales: resolvedDailySales,
        shelfLifeDays: shelfInfo.shelfLifeDays,
        addedAtIso: today,
        expiryDateIso: validExplicitExpiry,
        discountPercent: 0,
        status: 'active',
        batches: initialBatch,
      };

      if (!uid || !navigator.onLine) {
        if (!uid) setDemoItems((prev) => [newItem, ...prev]);
        else setCloudItems((prev) => [newItem, ...prev]);
      } else {
        try {
          const { id: _ignoreId, ...fields } = newItem;
          await setDoc(doc(db, 'users', uid, 'items', itemId), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${uid}/items/${itemId}`);
        }
      }

      await logTransaction({
        itemId,
        itemName: newItem.name,
        type: 'purchase',
        quantity: qty,
        unitPrice: resolvedCost,
        totalAmount: qty * resolvedCost,
        source: input.source || 'manual',
      });

      await recordAudit({
        itemId,
        itemName: newItem.name,
        eventType: 'stock_add',
        deltaQty: qty,
        previousQty: 0,
        newQty: qty,
        severity: 'info',
        reason: `New SKU added (+${qty} ${resolvedUnit}, Exp ${formatShortDate(validExplicitExpiry)})`,
      });

      return newItem;
    },
    [items, uid, enqueueOfflineAction, showToast, language, logTransaction, recordAudit]
  );

  const recordSale = useCallback(
    async (itemId: string, qty: number, source: TransactionSource = 'quick_action') => {
      const target = items.find((it) => it.id === itemId);
      if (!target || target.quantity <= 0) return;

      const soldQty = Math.min(target.quantity, Math.max(1, Math.round(qty)));
      const fefo = deductFefoBatches(target, soldQty);
      const effectivePrice = Math.round(
        target.unitPrice * (1 - (target.discountPercent || 0) / 100)
      );

      if (uid && !navigator.onLine) {
        enqueueOfflineAction({
          kind: 'sale',
          label: `Sold ${soldQty} ${target.name}`,
          payload: { itemId, qty: soldQty, source },
        });
      }

      if (!uid || !navigator.onLine) {
        const updater = (prev: InventoryItem[]) =>
          prev.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  quantity: fefo.remainingQuantity,
                  batches: fefo.updatedBatches,
                  expiryDateIso: fefo.nextExpiryIso,
                }
              : it
          );
        if (!uid) setDemoItems(updater);
        else setCloudItems(updater);
      } else {
        try {
          await updateDoc(doc(db, 'users', uid, 'items', itemId), {
            quantity: fefo.remainingQuantity,
            batches: fefo.updatedBatches,
            expiryDateIso: fefo.nextExpiryIso,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/items/${itemId}`);
        }
      }

      await logTransaction({
        itemId: target.id,
        itemName: target.name,
        type: 'sale',
        quantity: soldQty,
        unitPrice: effectivePrice,
        totalAmount: soldQty * effectivePrice,
        source,
      });

      const isAbnormalDrop =
        target.quantity >= 10 && soldQty / target.quantity >= 0.65 && soldQty >= Math.max(8, target.avgDailySales * 2.5);

      await recordAudit({
        itemId: target.id,
        itemName: target.name,
        eventType: isAbnormalDrop ? 'anomaly_flag' : 'stock_sale',
        deltaQty: -soldQty,
        previousQty: target.quantity,
        newQty: fefo.remainingQuantity,
        severity: isAbnormalDrop ? 'warning' : 'info',
        reason: isAbnormalDrop
          ? `Large single deduction (-${soldQty} ${target.unit}) via ${source} — FEFO batch applied`
          : `Sold ${soldQty} ${target.unit} via ${source} (FEFO auto-deducted)`,
      });
    },
    [items, uid, enqueueOfflineAction, logTransaction, recordAudit]
  );

  const applyItemDiscount = useCallback(
    async (itemId: string, discountPercent: number) => {
      const target = items.find((it) => it.id === itemId);
      if (!target) return;
      const bounded = Math.max(0, Math.min(70, Math.round(discountPercent)));

      if (!uid) {
        setDemoItems((prev) =>
          prev.map((it) => (it.id === itemId ? { ...it, discountPercent: bounded } : it))
        );
      } else {
        try {
          await updateDoc(doc(db, 'users', uid, 'items', itemId), {
            discountPercent: bounded,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/items/${itemId}`);
        }
      }

      await logTransaction({
        itemId: target.id,
        itemName: target.name,
        type: 'discount',
        quantity: target.quantity,
        unitPrice: target.unitPrice,
        totalAmount: Math.round(target.quantity * target.unitPrice * (bounded / 100)),
        source: 'quick_action',
      });

      await recordAudit({
        itemId: target.id,
        itemName: target.name,
        eventType: 'discount_change',
        deltaQty: 0,
        previousQty: target.quantity,
        newQty: target.quantity,
        severity: 'info',
        reason: `Set shelf clearance discount to ${bounded}%`,
      });

      showToast(
        language === 'hi'
          ? `${target.name} पर ${bounded}% छूट लागू हुई।`
          : `Applied ${bounded}% clearance discount on ${target.name}.`
      );
    },
    [items, uid, logTransaction, recordAudit, language, showToast]
  );

  const updateInventoryItem = useCallback(
    async (
      itemId: string,
      patch: {
        name?: string;
        category?: ItemCategory;
        quantity?: number;
        unit?: string;
        unitPrice?: number;
        costPrice?: number;
        gstRate?: number;
        barcode?: string;
        expiryDateIso?: string;
        discountPercent?: number;
      }
    ) => {
      const target = items.find((it) => it.id === itemId);
      if (!target) return;

      const nextName = patch.name
        ? sanitizeString(patch.name, BLUEPRINT_LIMITS.itemNameMaxLen, target.name)
        : target.name;
      const nextCategory = patch.category ? normalizeCategory(patch.category) : target.category;
      const nextQty =
        typeof patch.quantity === 'number'
          ? Math.max(0, Math.min(99999, Math.round(patch.quantity)))
          : target.quantity;
      const nextUnit = patch.unit
        ? sanitizeString(patch.unit, BLUEPRINT_LIMITS.unitMaxLen, target.unit)
        : target.unit;
      const nextPrice =
        typeof patch.unitPrice === 'number' && patch.unitPrice > 0
          ? Math.round(patch.unitPrice)
          : target.unitPrice;
      const nextCost =
        typeof patch.costPrice === 'number' && patch.costPrice > 0
          ? Math.round(patch.costPrice)
          : target.costPrice ?? Math.max(1, Math.round(nextPrice * 0.84));
      const nextGst =
        typeof patch.gstRate === 'number' && [0, 5, 12, 18].includes(patch.gstRate)
          ? patch.gstRate
          : target.gstRate ?? defaultGstRate(nextCategory);
      const nextBarcode =
        typeof patch.barcode === 'string'
          ? sanitizeString(patch.barcode, 40, '')
          : target.barcode || '';
      const nextExpiry =
        patch.expiryDateIso && /^\d{4}-\d{2}-\d{2}$/.test(patch.expiryDateIso)
          ? patch.expiryDateIso
          : target.expiryDateIso;
      const nextDiscount =
        typeof patch.discountPercent === 'number'
          ? Math.max(0, Math.min(70, Math.round(patch.discountPercent)))
          : target.discountPercent;

      // Keep FEFO batches synchronized when quantity or expiry date changes
      let nextBatches = target.batches;
      if (nextQty !== target.quantity || nextExpiry !== target.expiryDateIso) {
        nextBatches =
          nextQty > 0
            ? [
                {
                  batchId: `b_adj_${Date.now().toString(36).slice(-4)}`,
                  quantity: nextQty,
                  addedAtIso: target.addedAtIso || getTodayIso(0),
                  expiryDateIso: nextExpiry,
                  costPrice: nextCost,
                },
              ]
            : [];
      }

      const updated: InventoryItem = {
        ...target,
        name: nextName,
        category: nextCategory,
        quantity: nextQty,
        unit: nextUnit,
        unitPrice: nextPrice,
        costPrice: nextCost,
        gstRate: nextGst,
        barcode: nextBarcode || undefined,
        expiryDateIso: nextExpiry,
        discountPercent: nextDiscount,
        batches: nextBatches,
      };

      if (!uid || !navigator.onLine) {
        if (!uid) setDemoItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
        else setCloudItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
      } else {
        try {
          await updateDoc(doc(db, 'users', uid, 'items', itemId), {
            name: nextName,
            category: nextCategory,
            quantity: nextQty,
            unit: nextUnit,
            unitPrice: nextPrice,
            costPrice: nextCost,
            gstRate: nextGst,
            ...(nextBarcode ? { barcode: nextBarcode } : {}),
            expiryDateIso: nextExpiry,
            discountPercent: nextDiscount,
            ...(nextBatches ? { batches: nextBatches } : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/items/${itemId}`);
        }
      }

      const qtyDelta = nextQty - target.quantity;
      const suspiciousAdjustment = Math.abs(qtyDelta) >= Math.max(10, Math.round(target.quantity * 0.5));
      await recordAudit({
        itemId: target.id,
        itemName: nextName,
        eventType: suspiciousAdjustment
          ? 'anomaly_flag'
          : qtyDelta < 0
            ? 'stock_sale'
            : 'stock_add',
        deltaQty: qtyDelta,
        previousQty: target.quantity,
        newQty: nextQty,
        severity: suspiciousAdjustment ? 'warning' : 'info',
        reason: `Edited SKU details (MRP ₹${nextPrice}, Qty ${target.quantity}→${nextQty}, Exp ${formatShortDate(nextExpiry)})`,
      });

      showToast(
        language === 'hi'
          ? `${nextName} अपडेट हो गया।`
          : `Updated ${nextName} in stock ledger.`
      );
    },
    [items, uid, recordAudit, language, showToast]
  );

  const deleteInventoryItem = useCallback(
    async (itemId: string) => {
      const target = items.find((it) => it.id === itemId);
      if (!uid) {
        setDemoItems((prev) => prev.filter((it) => it.id !== itemId));
      } else {
        try {
          await deleteDoc(doc(db, 'users', uid, 'items', itemId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${uid}/items/${itemId}`);
        }
      }

      if (target) {
        await recordAudit({
          itemId: target.id,
          itemName: target.name,
          eventType: 'stock_delete',
          deltaQty: -target.quantity,
          previousQty: target.quantity,
          newQty: 0,
          severity: target.quantity > 0 ? 'critical' : 'info',
          reason:
            target.quantity > 0
              ? `Removed SKU while ${target.quantity} ${target.unit} remained in stock`
              : `Removed empty SKU from catalog`,
        });
      }

      showToast(language === 'hi' ? 'आइटम हटाया गया।' : 'Item removed from stock.');
    },
    [items, uid, recordAudit, language, showToast]
  );

  // Udhaar & Customer CRM
  const addCustomer = useCallback(
    async (input: { name: string; phone: string; openingUdhaar?: number; notes?: string }) => {
      const id = createSafeDocId('cust');
      const today = getTodayIso(0);
      const opening = Math.max(0, Math.round(input.openingUdhaar || 0));
      const record: CustomerRecord = {
        id,
        ownerId: uid || 'demo_shop',
        name: sanitizeString(input.name, BLUEPRINT_LIMITS.ownerNameMaxLen, 'Customer'),
        phone: sanitizeString(input.phone, BLUEPRINT_LIMITS.phoneMaxLen, ''),
        udhaarBalance: opening,
        loyaltyPoints: 0,
        totalSpent: 0,
        visitCount: 0,
        lastActivityIso: today,
        ...(input.notes ? { notes: sanitizeString(input.notes, BLUEPRINT_LIMITS.noteMaxLen) } : {}),
      };

      if (!uid) {
        setDemoCustomers((prev) => [record, ...prev]);
      } else {
        const { id: _ignore, ...fields } = record;
        try {
          await setDoc(doc(db, 'users', uid, 'customers', id), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${uid}/customers/${id}`);
        }
      }

      if (opening > 0) {
        const entryId = createSafeDocId('ud');
        const entry: UdhaarEntry = {
          id: entryId,
          ownerId: uid || 'demo_shop',
          customerId: id,
          customerName: record.name,
          type: 'credit',
          amount: opening,
          note: 'Opening Udhaar balance',
          dateIso: today,
        };
        if (!uid) {
          setDemoUdhaar((prev) => [entry, ...prev]);
        } else {
          const { id: _i, ...uFields } = entry;
          await setDoc(doc(db, 'users', uid, 'udhaarEntries', entryId), {
            ...uFields,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }

      showToast(language === 'hi' ? `${record.name} ग्राहक जुड़ गए।` : `Added customer ${record.name}.`);
      return record;
    },
    [uid, language, showToast]
  );

  const recordUdhaarEntry = useCallback(
    async (input: {
      customerId: string;
      type: 'credit' | 'payment';
      amount: number;
      note: string;
      invoiceId?: string;
    }) => {
      const cust = customers.find((c) => c.id === input.customerId);
      if (!cust) return;
      const amt = Math.max(1, Math.round(input.amount));
      const nextBalance =
        input.type === 'credit'
          ? cust.udhaarBalance + amt
          : Math.max(0, cust.udhaarBalance - amt);
      const today = getTodayIso(0);
      const entryId = createSafeDocId('ud');
      const cleanNote = sanitizeString(
        input.note,
        BLUEPRINT_LIMITS.noteMaxLen,
        input.type === 'credit' ? 'Udhaar given' : 'Payment received'
      );

      const entry: UdhaarEntry = {
        id: entryId,
        ownerId: uid || 'demo_shop',
        customerId: cust.id,
        customerName: cust.name,
        type: input.type,
        amount: amt,
        note: cleanNote,
        ...(input.invoiceId ? { invoiceId: input.invoiceId } : {}),
        dateIso: today,
      };

      if (uid && !navigator.onLine) {
        enqueueOfflineAction({
          kind: 'udhaar',
          label: `${input.type === 'credit' ? '+' : '-'}₹${amt} ${cust.name}`,
          payload: input as unknown as Record<string, unknown>,
        });
      }

      if (!uid || !navigator.onLine) {
        const custUpdater = (prev: CustomerRecord[]) =>
          prev.map((c) =>
            c.id === cust.id ? { ...c, udhaarBalance: nextBalance, lastActivityIso: today } : c
          );
        if (!uid) {
          setDemoCustomers(custUpdater);
          setDemoUdhaar((prev) => [entry, ...prev]);
        } else {
          setCloudCustomers(custUpdater);
          setCloudUdhaar((prev) => [entry, ...prev]);
        }
      } else {
        try {
          await updateDoc(doc(db, 'users', uid, 'customers', cust.id), {
            udhaarBalance: nextBalance,
            lastActivityIso: today,
            updatedAt: serverTimestamp(),
          });
          const { id: _i, ...uFields } = entry;
          await setDoc(doc(db, 'users', uid, 'udhaarEntries', entryId), {
            ...uFields,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}/udhaarEntries/${entryId}`);
        }
      }

      showToast(
        input.type === 'credit'
          ? language === 'hi'
            ? `${cust.name} के खाते में ₹${amt} उधार जुड़ा।`
            : `Added ₹${amt} Udhaar to ${cust.name}.`
          : language === 'hi'
            ? `${cust.name} से ₹${amt} प्राप्त हुए।`
            : `Recorded ₹${amt} payment from ${cust.name}.`
      );
    },
    [customers, uid, enqueueOfflineAction, language, showToast]
  );

  const redeemLoyaltyPoints = useCallback(
    async (customerId: string, points: number) => {
      const cust = customers.find((c) => c.id === customerId);
      if (!cust || points <= 0 || cust.loyaltyPoints < points) return;
      const nextPoints = Math.max(0, cust.loyaltyPoints - Math.round(points));
      const today = getTodayIso(0);

      if (!uid) {
        setDemoCustomers((prev) =>
          prev.map((c) =>
            c.id === customerId ? { ...c, loyaltyPoints: nextPoints, lastActivityIso: today } : c
          )
        );
      } else {
        try {
          await updateDoc(doc(db, 'users', uid, 'customers', customerId), {
            loyaltyPoints: nextPoints,
            lastActivityIso: today,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/customers/${customerId}`);
        }
      }
      showToast(
        language === 'hi'
          ? `${cust.name} के ${points} लॉयल्टी पॉइंट्स रिडीम हुए।`
          : `Redeemed ${points} loyalty points for ${cust.name}.`
      );
    },
    [customers, uid, language, showToast]
  );

  // Smart POS Billing
  const createPOSInvoice = useCallback(
    async (input: {
      cart: Array<{ itemId: string; quantity: number }>;
      customerId?: string;
      customerName: string;
      customerPhone?: string;
      paymentMode: 'cash' | 'upi' | 'udhaar';
      redeemPoints?: number;
    }): Promise<POSInvoice | null> => {
      if (input.cart.length === 0) return null;
      const today = getTodayIso(0);
      const invoiceId = createSafeDocId('inv');
      const invoiceNumber = `DD-${today.replace(/-/g, '').slice(2)}-${String(invoices.length + 101)}`;

      const invoiceItems: POSInvoiceItem[] = [];
      let subtotal = 0;
      let totalTax = 0;

      for (const line of input.cart) {
        const item = items.find((it) => it.id === line.itemId);
        if (!item || line.quantity <= 0) continue;
        const qty = Math.min(item.quantity, Math.max(1, Math.round(line.quantity)));
        if (qty <= 0) continue;

        const gstRate = item.gstRate ?? defaultGstRate(item.category);
        const discountedUnit = +(item.unitPrice * (1 - (item.discountPercent || 0) / 100)).toFixed(2);
        const lineGross = +(discountedUnit * qty).toFixed(2);
        // Indian retail MRP is GST-inclusive: back-calculate taxable base & GST cleanly
        const taxableBase = +(lineGross / (1 + gstRate / 100)).toFixed(2);
        const lineTax = +(lineGross - taxableBase).toFixed(2);

        subtotal += taxableBase;
        totalTax += lineTax;

        invoiceItems.push({
          itemId: item.id,
          name: item.name,
          quantity: qty,
          unit: item.unit,
          unitPrice: discountedUnit,
          discountPercent: item.discountPercent || 0,
          gstRate,
          lineTotal: lineGross,
        });
      }

      if (invoiceItems.length === 0) return null;

      const cgst = +(totalTax / 2).toFixed(2);
      const sgst = +(totalTax / 2).toFixed(2);
      const loyaltyDiscount = Math.max(0, Math.round((input.redeemPoints || 0) * 0.5)); // 2 pts = ₹1
      const grandTotal = Math.max(0, Math.round(subtotal + cgst + sgst - loyaltyDiscount));

      const invoice: POSInvoice = {
        id: invoiceId,
        ownerId: uid || 'demo_shop',
        invoiceNumber,
        ...(input.customerId ? { customerId: input.customerId } : {}),
        customerName: sanitizeString(input.customerName, BLUEPRINT_LIMITS.ownerNameMaxLen, 'Walk-in Customer'),
        ...(input.customerPhone ? { customerPhone: sanitizeString(input.customerPhone, BLUEPRINT_LIMITS.phoneMaxLen) } : {}),
        paymentMode: input.paymentMode,
        items: invoiceItems,
        subtotal: +subtotal.toFixed(2),
        cgst,
        sgst,
        loyaltyDiscount,
        grandTotal,
        dateIso: today,
      };

      // Deduct stock via FEFO for every billed item
      for (const line of invoiceItems) {
        await recordSale(line.itemId, line.quantity, navigator.onLine ? 'pos_billing' : 'offline_sync');
      }

      // Persist invoice
      if (!uid || !navigator.onLine) {
        if (!uid) setDemoInvoices((prev) => [invoice, ...prev]);
        else {
          setCloudInvoices((prev) => [invoice, ...prev]);
          enqueueOfflineAction({
            kind: 'pos_invoice',
            label: `Invoice ${invoiceNumber} (₹${grandTotal})`,
            payload: invoice as unknown as Record<string, unknown>,
          });
        }
      } else {
        const { id: _i, ...invFields } = invoice;
        try {
          await setDoc(doc(db, 'users', uid, 'invoices', invoiceId), {
            ...invFields,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${uid}/invoices/${invoiceId}`);
        }
      }

      // Update customer loyalty points, total spend, and Udhaar if applicable
      if (input.customerId) {
        const cust = customers.find((c) => c.id === input.customerId);
        if (cust) {
          const earnedPoints = Math.floor(grandTotal / 50); // 1 point per ₹50 spent
          const redeemed = Math.min(cust.loyaltyPoints, Math.max(0, Math.round(input.redeemPoints || 0)));
          const nextPoints = Math.max(0, cust.loyaltyPoints - redeemed + earnedPoints);
          const nextUdhaar =
            input.paymentMode === 'udhaar' ? cust.udhaarBalance + grandTotal : cust.udhaarBalance;
          const nextTotalSpent = cust.totalSpent + grandTotal;
          const nextVisits = cust.visitCount + 1;

          if (!uid || !navigator.onLine) {
            const updater = (prev: CustomerRecord[]) =>
              prev.map((c) =>
                c.id === cust.id
                  ? {
                      ...c,
                      udhaarBalance: nextUdhaar,
                      loyaltyPoints: nextPoints,
                      totalSpent: nextTotalSpent,
                      visitCount: nextVisits,
                      lastActivityIso: today,
                    }
                  : c
              );
            if (!uid) setDemoCustomers(updater);
            else setCloudCustomers(updater);
          } else {
            await updateDoc(doc(db, 'users', uid, 'customers', cust.id), {
              udhaarBalance: nextUdhaar,
              loyaltyPoints: nextPoints,
              totalSpent: nextTotalSpent,
              visitCount: nextVisits,
              lastActivityIso: today,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }

          if (input.paymentMode === 'udhaar' && grandTotal > 0) {
            const udId = createSafeDocId('ud');
            const udEntry: UdhaarEntry = {
              id: udId,
              ownerId: uid || 'demo_shop',
              customerId: cust.id,
              customerName: cust.name,
              type: 'credit',
              amount: grandTotal,
              note: `POS Invoice ${invoiceNumber}`,
              invoiceId,
              dateIso: today,
            };
            if (!uid) setDemoUdhaar((prev) => [udEntry, ...prev]);
            else if (navigator.onLine) {
              const { id: _ignore, ...uFields } = udEntry;
              await setDoc(doc(db, 'users', uid, 'udhaarEntries', udId), {
                ...uFields,
                createdAt: serverTimestamp(),
              }).catch(() => {});
            }
          }
        }
      }

      showToast(
        language === 'hi'
          ? `बिल ${invoiceNumber} (₹${grandTotal}) बन गया और स्टॉक कम हो गया!`
          : `Invoice ${invoiceNumber} (₹${grandTotal}) generated & FEFO stock deducted.`
      );
      return invoice;
    },
    [items, invoices.length, customers, uid, recordSale, enqueueOfflineAction, language, showToast]
  );

  // Suppliers & Purchase Orders
  const addSupplier = useCallback(
    async (input: {
      name: string;
      phone: string;
      city: string;
      categories: ItemCategory[];
      leadTimeDays: number;
      notes?: string;
    }) => {
      const id = createSafeDocId('sup');
      const record: SupplierRecord = {
        id,
        ownerId: uid || 'demo_shop',
        name: sanitizeString(input.name, BLUEPRINT_LIMITS.ownerNameMaxLen, 'Supplier'),
        phone: sanitizeString(input.phone, BLUEPRINT_LIMITS.phoneMaxLen, ''),
        city: sanitizeString(input.city, 60, 'Local Mandi'),
        categories: input.categories.length > 0 ? input.categories.slice(0, 6) : ['packaged'],
        leadTimeDays: Math.max(0, Math.min(90, Math.round(input.leadTimeDays || 1))),
        rating: 4.5,
        ...(input.notes ? { notes: sanitizeString(input.notes, BLUEPRINT_LIMITS.noteMaxLen) } : {}),
      };

      if (!uid) {
        setDemoSuppliers((prev) => [record, ...prev]);
      } else {
        const { id: _i, ...fields } = record;
        try {
          await setDoc(doc(db, 'users', uid, 'suppliers', id), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${uid}/suppliers/${id}`);
        }
      }
      showToast(language === 'hi' ? `${record.name} सप्लायर जुड़ गया।` : `Added supplier ${record.name}.`);
      return record;
    },
    [uid, language, showToast]
  );

  const createPurchaseOrder = useCallback(
    async (input: { supplierId: string; items: PurchaseOrderItem[] }) => {
      const supplier = suppliers.find((s) => s.id === input.supplierId);
      if (!supplier || input.items.length === 0) return null;
      const id = createSafeDocId('po');
      const today = getTodayIso(0);
      const totalCost = Math.round(
        input.items.reduce((sum, li) => sum + li.quantity * li.unitCost, 0)
      );

      const po: PurchaseOrder = {
        id,
        ownerId: uid || 'demo_shop',
        supplierId: supplier.id,
        supplierName: supplier.name,
        status: 'ordered',
        items: input.items.slice(0, 50),
        totalCost,
        orderDateIso: today,
      };

      if (!uid) {
        setDemoPOs((prev) => [po, ...prev]);
      } else {
        const { id: _i, ...fields } = po;
        try {
          await setDoc(doc(db, 'users', uid, 'purchaseOrders', id), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${uid}/purchaseOrders/${id}`);
        }
      }
      showToast(
        language === 'hi'
          ? `${supplier.name} के लिए ₹${totalCost} का परचेज़ ऑर्डर बना।`
          : `Created PO for ${supplier.name} (₹${totalCost}).`
      );
      return po;
    },
    [suppliers, uid, language, showToast]
  );

  const receivePurchaseOrder = useCallback(
    async (poId: string) => {
      const po = purchaseOrders.find((p) => p.id === poId);
      if (!po || po.status === 'received') return;
      const today = getTodayIso(0);

      for (const li of po.items) {
        const matched = items.find((it) => it.id === li.itemId || it.name.toLowerCase() === li.itemName.toLowerCase());
        await addOrRestockItem({
          name: matched ? matched.name : li.itemName,
          localName: matched?.localName,
          category: matched?.category,
          quantity: li.quantity,
          unit: li.unit,
          unitPrice: matched?.unitPrice,
          costPrice: li.unitCost,
          supplierId: po.supplierId,
          source: 'manual',
        });
      }

      if (!uid) {
        setDemoPOs((prev) =>
          prev.map((p) => (p.id === poId ? { ...p, status: 'received', receivedDateIso: today } : p))
        );
      } else {
        try {
          await updateDoc(doc(db, 'users', uid, 'purchaseOrders', poId), {
            status: 'received',
            receivedDateIso: today,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/purchaseOrders/${poId}`);
        }
      }

      showToast(
        language === 'hi'
          ? `${po.supplierName} का माल स्टॉक में जुड़ गया!`
          : `PO received! ${po.items.length} items restocked with fresh FEFO batches.`
      );
    },
    [purchaseOrders, items, uid, addOrRestockItem, language, showToast]
  );

  // Offline auto-sync on reconnect
  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine || offlineQueue.length === 0) return;
    const queueCopy = [...offlineQueue];
    setOfflineQueue([]);

    for (const act of queueCopy) {
      try {
        if (act.kind === 'sale') {
          const p = act.payload as { itemId: string; qty: number };
          await recordSale(p.itemId, p.qty, 'offline_sync');
        } else if (act.kind === 'restock') {
          await addOrRestockItem({
            ...(act.payload as Parameters<typeof addOrRestockItem>[0]),
            source: 'offline_sync',
          });
        } else if (act.kind === 'udhaar') {
          await recordUdhaarEntry(act.payload as Parameters<typeof recordUdhaarEntry>[0]);
        } else if (act.kind === 'pos_invoice' && uid) {
          const inv = act.payload as unknown as POSInvoice;
          const { id, ...fields } = inv;
          await setDoc(doc(db, 'users', uid, 'invoices', id), {
            ...fields,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // Keep moving through remaining offline entries
      }
    }

    showToast(
      language === 'hi'
        ? `${queueCopy.length} ऑफ़लाइन एंट्री सिंक हो गईं!`
        : `Synced ${queueCopy.length} offline entries to cloud.`
    );
  }, [offlineQueue, recordSale, addOrRestockItem, recordUdhaarEntry, uid, language, showToast]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOfflineQueue]);

  // Fast Local Hindi/Hinglish/English Parser (supports stock, sales, Udhaar, expiry/balance queries)
  const parseHinglishLocally = useCallback(
    (rawText: string): { parsed: ParsedEntryResponse; highConfidence: boolean } => {
      const devanagariFixed = rawText.replace(/[०-९]/g, (ch) =>
        String(ch.charCodeAt(0) - 0x0966)
      );

      const wordNums: Record<string, string> = {
        ek: '1', one: '1', एक: '1',
        do: '2', two: '2', दो: '2',
        teen: '3', three: '3', तीन: '3',
        char: '4', chaar: '4', four: '4', चार: '4',
        panch: '5', paanch: '5', five: '5', पांच: '5', पाँच: '5',
        chhe: '6', cheh: '6', six: '6', छह: '6',
        saat: '7', seven: '7', सात: '7',
        aath: '8', eight: '8', आठ: '8',
        nau: '9', nine: '9', नौ: '9',
        das: '10', ten: '10', दस: '10',
        barah: '12', twelve: '12',
        pandrah: '15', fifteen: '15', पंद्रह: '15',
        bees: '20', twenty: '20', बीस: '20',
        pachees: '25', pachis: '25', पच्चीस: '25',
        tees: '30', thirty: '30', तीस: '30',
        pachaas: '50', pachas: '50', fifty: '50', पचास: '50',
        sau: '100', hundred: '100', सौ: '100',
      };

      const normalizedText = devanagariFixed
        .split(/\s+/)
        .map((tok) => {
          const low = tok.toLowerCase().replace(/[.,!?]/g, '');
          return low !== 'do' && wordNums[low] ? wordNums[low] : tok;
        })
        .join(' ');

      const lower = normalizedText.toLowerCase();

      // 1. Check Expiry Query
      if (/\b(expir|expiry|kharab|khatam hone)\b|एक्सपायर|खराब/.test(lower) && /\b(kaun|which|check|batao|show|list|kya|kitne)\b|\?|कौन|बताओ|चेक/.test(lower)) {
        return {
          highConfidence: true,
          parsed: {
            intent: 'check_expiry',
            entries: [],
            replyEn: 'Checking your FEFO batch expiry schedule…',
            replyHi: 'आपकी FEFO एक्सपायरी लिस्ट चेक कर रहा हूँ…',
          },
        };
      }

      // 2. Check Customer Udhaar Balance Query
      if (/\b(udhaar|udhar|khata|balance|baaki|baki|due)\b|उधार|बाकी|खाता/.test(lower) && /\b(kitna|how much|check|batao|show|hai)\b|\?|कितना|बताओ/.test(lower)) {
        const matchedCustomer = customers.find((c) => {
          const first = c.name.toLowerCase().split(' ')[0];
          return lower.includes(c.name.toLowerCase()) || (first.length >= 3 && lower.includes(first));
        });
        return {
          highConfidence: true,
          parsed: {
            intent: 'check_udhaar',
            queryTarget: matchedCustomer?.name || '',
            entries: [],
            replyEn: 'Checking customer Udhaar ledger…',
            replyHi: 'ग्राहक का उधार खाता चेक कर रहा हूँ…',
          },
        };
      }

      // 3. Udhaar Credit / Payment Entry (e.g. "Ramesh 250 udhaar likh do" or "Ramesh ne 500 jama kiye")
      if (/\b(udhaar|udhar|khata|credit|jama|chukaya|paid)\b|उधार|जमा|चुकाया/.test(lower)) {
        const amtMatch = lower.match(/\b(\d+)\b/);
        const matchedCustomer = customers.find((c) => {
          const first = c.name.toLowerCase().split(' ')[0];
          return lower.includes(c.name.toLowerCase()) || (first.length >= 3 && lower.includes(first));
        });
        if (amtMatch && matchedCustomer) {
          const isPayment = /\b(jama|chukaya|paid|diya|wapas|received|payment)\b|जमा|चुकाया|दिया/.test(lower);
          const amt = parseInt(amtMatch[1], 10);
          return {
            highConfidence: true,
            parsed: {
              intent: isPayment ? 'udhaar_payment' : 'udhaar_credit',
              entries: [
                {
                  action: isPayment ? 'udhaar_payment' : 'udhaar_credit',
                  name: matchedCustomer.name,
                  localName: matchedCustomer.name,
                  quantity: 1,
                  unit: 'entry',
                  category: 'packaged',
                  unitPrice: amt,
                  explicitExpiryIso: '',
                  customerName: matchedCustomer.name,
                  amount: amt,
                },
              ],
              replyEn: isPayment
                ? `Drafted ₹${amt} Udhaar payment from ${matchedCustomer.name}. Review & confirm below.`
                : `Drafted ₹${amt} Udhaar credit for ${matchedCustomer.name}. Review & confirm below.`,
              replyHi: isPayment
                ? `${matchedCustomer.name} से ₹${amt} जमा का कार्ड तैयार है। नीचे कन्फर्म करें।`
                : `${matchedCustomer.name} के ₹${amt} उधार का कार्ड तैयार है। नीचे कन्फर्म करें।`,
            },
          };
        }
      }

      // 4. Stock Check Query
      if (/\b(kitna bacha|how much|stock check|left in stock)\b|कितना बचा|स्टॉक बताओ/.test(lower)) {
        const matchedItem = items.find((it) => {
          const first = it.name.toLowerCase().split(' ')[0];
          return lower.includes(it.name.toLowerCase()) || (first.length >= 3 && lower.includes(first));
        });
        return {
          highConfidence: true,
          parsed: {
            intent: 'check_stock',
            queryTarget: matchedItem?.name || '',
            entries: [],
            replyEn: 'Checking live stock levels…',
            replyHi: 'लाइव स्टॉक चेक कर रहा हूँ…',
          },
        };
      }

      const hasExplicitDate =
        /\b(exp|expiry|expire|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{1,2}\/\d{1,2})\b/i.test(
          lower
        );

      const isSale =
        /\b(bika|biki|bike|becha|bechi|bech|sold|sale|gaya|gaye|bik|nikal|nikalo|hatao|minus|deduct|remove)\b|बिका|बिकी|बेचा|बिक्री|निकालो|हटाओ/.test(
          lower
        );

      const clauses = normalizedText
        .split(/,|;|\baur\b|\band\b|&|\+|और/i)
        .map((c) => c.trim())
        .filter(Boolean);

      const FILLER_WORDS = new Set([
        'add', 'karo', 'kar', 'kardo', 'do', 'dal', 'daal', 'dalo', 'daalo', 'jod', 'jodo', 'joddo',
        'stock', 'me', 'mein', 'mai', 'may', 'ke', 'ka', 'ki', 'ko', 'se', 'par', 'pe', 'hai', 'hain',
        'please', 'plz', 'bhai', 'ji', 'yaar', 'ek', 'aaya', 'aaye', 'aayi', 'aagaya', 'aagaye',
        'bika', 'biki', 'bike', 'becha', 'bechi', 'bech', 'diya', 'diye', 'gaya', 'gaye', 'liya', 'liye',
        'mila', 'mile', 'sold', 'sale', 'bought', 'restock', 'added', 'update', 'remove', 'deduct',
        'minus', 'plus', 'nikal', 'nikalo', 'hatao', 'entry', 'item', 'items', 'saman', 'saaman',
        'pack', 'packs', 'packet', 'packets', 'pkt', 'pkts', 'piece', 'pieces', 'pc', 'pcs', 'pis',
        'cup', 'cups', 'loaf', 'loaves', 'bottle', 'bottles', 'box', 'boxes', 'strip', 'strips',
        'tray', 'trays', 'bag', 'bags', 'kg', 'kilo', 'gm', 'gram', 'liter', 'litre', 'ltr',
        'जोड़ो', 'डालो', 'करो', 'कर', 'दो', 'स्टॉक', 'में', 'पैकेट', 'पीस', 'कप', 'आया', 'आये', 'आए', 'बिका', 'बिकी', 'बेचा',
      ]);

      const entries: ParsedEntryResponse['entries'] = [];
      let allMatchedKnown = true;

      for (const clause of clauses) {
        const qtyMatch = clause.match(/\b(\d+)\b/);
        if (!qtyMatch) {
          allMatchedKnown = false;
          continue; // Never invent quantity if none stated
        }
        const quantity = Math.max(1, parseInt(qtyMatch[1], 10));

        const rawTokens = clause
          .replace(/[.,!?()]/g, ' ')
          .split(/\s+/)
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && !/^\d+$/.test(t));

        const cleanTokens = rawTokens.filter((tok) => !FILLER_WORDS.has(tok.toLowerCase()));
        const nameFragment = cleanTokens.join(' ').trim();
        const searchKey = nameFragment.toLowerCase();

        if (!searchKey || searchKey.length < 2) {
          allMatchedKnown = false;
          continue;
        }

        const matchedTable = SHELF_LIFE_TABLE.find((row) => {
          const canon = row.canonicalName.toLowerCase();
          if (searchKey.includes(canon) || canon.includes(searchKey)) return true;
          return row.aliases.some((alias) => {
            const a = alias.toLowerCase();
            return (
              searchKey === a ||
              searchKey.includes(a) ||
              a.includes(searchKey) ||
              cleanTokens.some((ct) => {
                const lowCt = ct.toLowerCase();
                return lowCt === a || (lowCt.length >= 4 && a.startsWith(lowCt.slice(0, 4)));
              })
            );
          });
        });

        const matchedExisting = items.find((it) => {
          const itName = it.name.toLowerCase();
          const itLocal = (it.localName || '').toLowerCase();
          return (
            itName === searchKey ||
            itName.includes(searchKey) ||
            searchKey.includes(itName) ||
            (itLocal && (itLocal.includes(searchKey) || searchKey.includes(itLocal)))
          );
        });

        if (matchedExisting) {
          entries.push({
            action: isSale ? 'sale' : 'purchase',
            name: matchedExisting.name,
            localName: matchedExisting.localName,
            quantity,
            unit: matchedExisting.unit,
            category: matchedExisting.category,
            unitPrice: matchedExisting.unitPrice,
            explicitExpiryIso: '',
          });
        } else if (matchedTable) {
          entries.push({
            action: isSale ? 'sale' : 'purchase',
            name: matchedTable.canonicalName,
            localName: matchedTable.localName,
            quantity,
            unit: matchedTable.defaultUnit,
            category: matchedTable.category,
            unitPrice: matchedTable.defaultPrice,
            explicitExpiryIso: '',
          });
        } else {
          allMatchedKnown = false;
          const titleCased = cleanTokens
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ');
          entries.push({
            action: isSale ? 'sale' : 'purchase',
            name: titleCased,
            localName: searchKey,
            quantity,
            unit: 'pkts',
            category: 'packaged',
            unitPrice: 0, // Do not fabricate unknown price — let shopkeeper edit in confirmation card
            explicitExpiryIso: '',
          });
        }
      }

      if (entries.length === 0) {
        return {
          highConfidence: false,
          parsed: {
            intent: 'unknown',
            entries: [],
            replyEn:
              'Please mention both quantity and item name — e.g. "10 Maggi add karo", "2 dahi bika", or "Kaunsa saman expire hone wala hai?".',
            replyHi:
              'कृपया मात्रा और सामान का नाम दोनों बोलें — जैसे "10 मैगी जोड़ो", "2 दही बिका", या "कौन सा सामान एक्सपायर होने वाला है?"।',
          },
        };
      }

      const itemListEn = entries.map((e) => `${e.quantity} ${e.unit} ${e.name}`).join(', ');
      return {
        highConfidence: allMatchedKnown && !hasExplicitDate,
        parsed: {
          intent: isSale ? 'sale' : 'purchase',
          entries,
          replyEn: `Prepared editable confirmation card for: ${itemListEn}. Review & tap Confirm to save.`,
          replyHi: `${itemListEn} के लिए एडिट करने योग्य कार्ड तैयार है। जांच कर कन्फर्म दबाएं।`,
        },
      };
    },
    [items, customers]
  );

  // Voice Assistant with Editable Confirmation Cards before saving!
  const parseVoiceOrTextToPendingActions = useCallback(
    async (rawText: string, inputMode: 'voice' | 'text') => {
      const trimmed = rawText.trim();
      if (!trimmed) return { ok: false, error: 'Please speak or enter a message.' };

      await appendMessage('user', trimmed, inputMode, '');

      try {
        const localResult = parseHinglishLocally(trimmed);
        let parsed: ParsedEntryResponse = localResult.parsed;

        if (!localResult.highConfidence && navigator.onLine) {
          try {
            const controller = new AbortController();
            const timeoutId = window.setTimeout(() => controller.abort(), 4500);
            const res = await fetch('/api/parse-entry', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                text: trimmed,
                todayIso: virtualTodayIso,
                existingItems: items.map((it) => ({
                  name: it.name,
                  localName: it.localName,
                  quantity: it.quantity,
                  unit: it.unit,
                  unitPrice: it.unitPrice,
                  expiryDateIso: it.expiryDateIso,
                })),
                existingCustomers: customers.map((c) => ({
                  name: c.name,
                  udhaarBalance: c.udhaarBalance,
                  loyaltyPoints: c.loyaltyPoints,
                })),
              }),
            });
            window.clearTimeout(timeoutId);
            const contentType = res.headers.get('content-type') || '';
            if (res.ok && contentType.includes('application/json')) {
              const data = (await res.json()) as ParsedEntryResponse;
              if (data && Array.isArray(data.entries)) {
                parsed = data;
              }
            }
          } catch {
            // Use local fallback
          }
        }

        // Handle non-mutating real-data queries immediately (no hallucination!)
        if (parsed.intent === 'check_expiry') {
          const urgent = expiryAlerts.filter((a) => a.tier === 'expired' || a.tier === '3d' || a.tier === '7d');
          const msgEn =
            urgent.length === 0
              ? 'Great news! No items are expiring within the next 7 days.'
              : `${urgent.length} item(s) need expiry attention: ${urgent
                  .slice(0, 4)
                  .map((a) => `${a.item.name} (${a.expiringQty} ${a.item.unit}, ${a.daysLeft <= 0 ? 'Expired/Today' : `${a.daysLeft}d left`})`)
                  .join('; ')}.`;
          const msgHi =
            urgent.length === 0
              ? 'बढ़िया! अगले 7 दिनों में कोई भी सामान एक्सपायर नहीं हो रहा।'
              : `${urgent.length} आइटम जल्द एक्सपायर होंगे: ${urgent
                  .slice(0, 4)
                  .map((a) => `${a.item.name} (${a.expiringQty} ${a.item.unit}, ${a.daysLeft <= 0 ? 'आज/एक्सपायर' : `${a.daysLeft} दिन बाकी`})`)
                  .join('; ')}।`;
          await appendMessage('assistant', language === 'hi' ? msgHi : msgEn, 'action', 'Live FEFO Expiry Check');
          return { ok: true, pendingCount: 0 };
        }

        if (parsed.intent === 'check_udhaar') {
          const target = (parsed.queryTarget || '').toLowerCase();
          const matched = target
            ? customers.find((c) => c.name.toLowerCase().includes(target))
            : null;
          if (matched) {
            const msg =
              language === 'hi'
                ? `${matched.name} का बकाया उधार ₹${matched.udhaarBalance.toLocaleString('en-IN')} है (लॉयल्टी पॉइंट्स: ${matched.loyaltyPoints})।`
                : `${matched.name} has ₹${matched.udhaarBalance.toLocaleString('en-IN')} pending Udhaar (${matched.loyaltyPoints} loyalty pts).`;
            await appendMessage('assistant', msg, 'action', `Udhaar Balance · ${matched.name}`);
          } else {
            const totalDue = customers.reduce((s, c) => s + c.udhaarBalance, 0);
            const top = [...customers]
              .filter((c) => c.udhaarBalance > 0)
              .sort((a, b) => b.udhaarBalance - a.udhaarBalance)
              .slice(0, 3);
            const msg =
              language === 'hi'
                ? `कुल बकाया उधार ₹${totalDue.toLocaleString('en-IN')} है। मुख्य खाते: ${top.map((c) => `${c.name} (₹${c.udhaarBalance})`).join(', ') || 'कोई बकाया नहीं'}।`
                : `Total pending Udhaar is ₹${totalDue.toLocaleString('en-IN')}. Top balances: ${top.map((c) => `${c.name} (₹${c.udhaarBalance})`).join(', ') || 'All clear'}.`;
            await appendMessage('assistant', msg, 'action', 'Live Udhaar Ledger Check');
          }
          return { ok: true, pendingCount: 0 };
        }

        if (parsed.intent === 'check_stock') {
          const target = (parsed.queryTarget || '').toLowerCase();
          const matched = target ? items.find((i) => i.name.toLowerCase().includes(target)) : null;
          const msg = matched
            ? language === 'hi'
              ? `${matched.name}: अभी ${matched.quantity} ${matched.unit} स्टॉक में हैं (MRP ₹${matched.unitPrice}, Exp ${formatShortDate(matched.expiryDateIso)})।`
              : `${matched.name}: ${matched.quantity} ${matched.unit} in stock (MRP ₹${matched.unitPrice}, earliest expiry ${formatShortDate(matched.expiryDateIso)}).`
            : language === 'hi'
              ? `आपकी दुकान में कुल ${items.length} आइटम (${items.reduce((s, i) => s + i.quantity, 0)} यूनिट) सक्रिय हैं।`
              : `Your shop currently tracks ${items.length} active SKUs (${items.reduce((s, i) => s + i.quantity, 0)} total units).`;
          await appendMessage('assistant', msg, 'action', 'Live Stock Check');
          return { ok: true, pendingCount: 0 };
        }

        // Convert structured entries into validated, editable confirmation cards (NEVER auto-mutating blindly)
        const validDrafts: PendingVoiceAction[] = (parsed.entries || [])
          .filter((e) => {
            if (e.action === 'udhaar_credit' || e.action === 'udhaar_payment') {
              return (e.amount ?? e.unitPrice) > 0 && Boolean(e.customerName || e.name);
            }
            return e.quantity > 0 && e.name.trim().length >= 2;
          })
          .map((e) => {
            const matchedItem = items.find(
              (it) =>
                it.name.toLowerCase() === e.name.toLowerCase() ||
                it.name.toLowerCase().includes(e.name.toLowerCase())
            );
            const fallbackPrice =
              e.unitPrice > 0
                ? e.unitPrice
                : matchedItem
                  ? matchedItem.unitPrice
                  : lookupShelfLife(e.name, e.localName, normalizeCategory(e.category)).unitPrice;

            return {
              id: createSafeDocId('act'),
              action: e.action,
              name: matchedItem ? matchedItem.name : e.name,
              localName: matchedItem ? matchedItem.localName : e.localName,
              quantity: Math.max(1, Math.round(e.quantity || 1)),
              unit: matchedItem ? matchedItem.unit : e.unit || 'pkts',
              category: matchedItem ? matchedItem.category : normalizeCategory(e.category),
              unitPrice: fallbackPrice,
              explicitExpiryIso: e.explicitExpiryIso || '',
              customerName: e.customerName || (e.action.startsWith('udhaar') ? e.name : undefined),
              amount: e.amount || (e.action.startsWith('udhaar') ? e.unitPrice : undefined),
              matchedItemId: matchedItem?.id,
              confidenceNote: matchedItem
                ? `Matched existing SKU (${matchedItem.quantity} ${matchedItem.unit} on shelf)`
                : e.action.startsWith('udhaar')
                  ? 'Udhaar ledger draft — verify amount & customer'
                  : 'New item — verify price & shelf life before saving',
            };
          });

        if (validDrafts.length > 0) {
          setPendingVoiceActions((prev) => [...prev, ...validDrafts]);
        }

        const replyText =
          language === 'hi' ? parsed.replyHi || parsed.replyEn : parsed.replyEn || parsed.replyHi;
        await appendMessage(
          'assistant',
          replyText || 'Review the editable confirmation card below before saving.',
          'action',
          validDrafts.length > 0
            ? `${validDrafts.length} draft action(s) awaiting your confirmation`
            : 'No stock changes made'
        );

        return { ok: true, pendingCount: validDrafts.length };
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : 'Network error parsing voice note.';
        await appendMessage('assistant', errMsg, 'action', 'Connection issue');
        return { ok: false, error: errMsg };
      }
    },
    [appendMessage, parseHinglishLocally, virtualTodayIso, items, customers, expiryAlerts, language]
  );

  const updatePendingVoiceAction = useCallback((id: string, patch: Partial<PendingVoiceAction>) => {
    setPendingVoiceActions((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);

  const removePendingVoiceAction = useCallback((id: string) => {
    setPendingVoiceActions((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const clearPendingVoiceActions = useCallback(() => {
    setPendingVoiceActions([]);
  }, []);

  const commitPendingVoiceActions = useCallback(async () => {
    if (pendingVoiceActions.length === 0) return;
    const actionsToRun = [...pendingVoiceActions];
    setPendingVoiceActions([]);
    const summaryParts: string[] = [];

    for (const act of actionsToRun) {
      if (act.action === 'udhaar_credit' || act.action === 'udhaar_payment') {
        const custName = act.customerName || act.name;
        let cust = customers.find((c) => c.name.toLowerCase() === custName.toLowerCase());
        if (!cust) {
          cust = await addCustomer({ name: custName, phone: '', openingUdhaar: 0 });
        }
        const amt = Math.max(1, Math.round(act.amount || act.unitPrice || 1));
        await recordUdhaarEntry({
          customerId: cust.id,
          type: act.action === 'udhaar_credit' ? 'credit' : 'payment',
          amount: amt,
          note: 'Confirmed via AI Voice Assistant',
        });
        summaryParts.push(
          `${act.action === 'udhaar_credit' ? '+' : '-'}₹${amt} Udhaar (${cust.name})`
        );
      } else if (act.action === 'sale') {
        const matched =
          items.find((it) => it.id === act.matchedItemId) ||
          items.find((it) => it.name.toLowerCase() === act.name.toLowerCase());
        if (matched) {
          await recordSale(matched.id, act.quantity, 'voice');
          summaryParts.push(`-${act.quantity} ${matched.name} sold`);
        } else {
          summaryParts.push(`${act.name} not found in stock`);
        }
      } else {
        const added = await addOrRestockItem({
          name: act.name,
          localName: act.localName,
          category: act.category,
          quantity: act.quantity,
          unit: act.unit,
          unitPrice: act.unitPrice,
          explicitExpiryIso: act.explicitExpiryIso || undefined,
          source: 'voice',
        });
        summaryParts.push(`+${act.quantity} ${added.name} (Exp ${formatShortDate(added.expiryDateIso)})`);
      }
    }

    await appendMessage(
      'assistant',
      language === 'hi'
        ? `कन्फर्म होकर सेव हो गया: ${summaryParts.join(', ')}।`
        : `Confirmed & saved: ${summaryParts.join(', ')}.`,
      'action',
      summaryParts.join(' · ')
    );
    showToast(summaryParts[0] || 'Saved confirmed actions.');
  }, [
    pendingVoiceActions,
    customers,
    items,
    addCustomer,
    recordUdhaarEntry,
    recordSale,
    addOrRestockItem,
    appendMessage,
    language,
    showToast,
  ]);

  // Backward-compatible wrapper
  const processVoiceOrTextEntry = useCallback(
    async (rawText: string, inputMode: 'voice' | 'text') => {
      const res = await parseVoiceOrTextToPendingActions(rawText, inputMode);
      return { ok: res.ok, error: res.error };
    },
    [parseVoiceOrTextToPendingActions]
  );

  const processSupplierBillImage = useCallback(
    async (imageBase64: string, mimeType: string, label = 'Supplier bill photo') => {
      await appendMessage('user', label, 'bill_photo', 'Scanning wholesale bill…');

      try {
        let parsed: ParsedBillResponse | null = null;
        if (navigator.onLine) {
          try {
            const res = await fetch('/api/parse-bill', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ imageBase64, mimeType, todayIso: virtualTodayIso }),
            });
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const data = await res.json();
              if (!res.ok) {
                const errMsg = data?.error || 'Could not read the bill photo.';
                await appendMessage('assistant', errMsg, 'action', 'Scan error');
                return { ok: false, error: errMsg };
              }
              parsed = data as ParsedBillResponse;
            }
          } catch {
            parsed = null;
          }
        }

        let parsedBill: ParsedBillResponse;
        if (parsed) {
          parsedBill = parsed;
        } else if (label.toLowerCase().includes('balaji')) {
          parsedBill = {
            supplierName: 'Shree Balaji Wholesale Mart',
            entries: [
              { name: 'Amul Salted Butter', localName: 'मक्खन / makkhan', quantity: 20, unit: 'pcs', category: 'dairy', unitPrice: 58, explicitExpiryIso: '' },
              { name: 'Harvest Gold Bread', localName: 'ब्रेड / bread', quantity: 25, unit: 'loaves', category: 'bakery', unitPrice: 44, explicitExpiryIso: '' },
              { name: 'Maggi 2-Minute Noodles', localName: 'मैगी / maggi', quantity: 40, unit: 'pkts', category: 'packaged', unitPrice: 14, explicitExpiryIso: '' },
              { name: 'Amul Masti Dahi', localName: 'दही / dahi', quantity: 30, unit: 'cups', category: 'dairy', unitPrice: 34, explicitExpiryIso: '' },
            ],
            summaryEn: 'Extracted 4 items totaling ₹3,840 from Shree Balaji bill. Confirm below to restock.',
            summaryHi: 'श्री बालाजी बिल से 4 आइटम निकाले गए हैं। नीचे कन्फर्म करके स्टॉक में जोड़ें।',
          };
        } else {
          const msg =
            language === 'hi'
              ? 'कस्टम बिल OCR के लिए ऑनलाइन सर्वर चाहिए। अभी सैंपल बिल या वॉइस एंट्री आज़माएं।'
              : 'Custom photo OCR requires online server access. Try the sample wholesale bill or voice entry.';
          await appendMessage('assistant', msg, 'action', 'Offline/Static mode');
          return { ok: false, error: msg };
        }

        // Convert bill items into editable confirmation cards so user verifies before saving
        const drafts: PendingVoiceAction[] = (parsedBill.entries || []).map((e) => ({
          id: createSafeDocId('bill'),
          action: 'purchase',
          name: e.name,
          localName: e.localName,
          quantity: Math.max(1, Math.round(e.quantity || 1)),
          unit: e.unit || 'pkts',
          category: normalizeCategory(e.category),
          unitPrice: e.unitPrice || lookupShelfLife(e.name, e.localName).unitPrice,
          explicitExpiryIso: e.explicitExpiryIso || '',
          confidenceNote: `Bill OCR · ${parsedBill.supplierName || 'Wholesale Supplier'}`,
        }));
        setPendingVoiceActions((prev) => [...prev, ...drafts]);

        const replyText =
          language === 'hi' ? parsedBill.summaryHi || parsedBill.summaryEn : parsedBill.summaryEn || parsedBill.summaryHi;
        await appendMessage(
          'assistant',
          `${parsedBill.supplierName ? `${parsedBill.supplierName}: ` : ''}${replyText}`,
          'action',
          `${drafts.length} bill line-item(s) ready to confirm`
        );

        return { ok: true, itemCount: drafts.length };
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : 'Failed to scan supplier bill.';
        await appendMessage('assistant', errMsg, 'action', 'Scan failed');
        return { ok: false, error: errMsg };
      }
    },
    [appendMessage, virtualTodayIso, language]
  );

  // AI Business Advisor (Server Gemini + Deterministic Grounded Fallback)
  const askBusinessAdvisor = useCallback(
    async (question: string): Promise<BusinessAdvisorResponse> => {
      const snapshot = {
        date: virtualTodayIso,
        revenueInr: businessSummary.totalRevenue,
        expensesInr: businessSummary.totalExpenses,
        grossProfitInr: businessSummary.grossProfit,
        profitMarginPct: businessSummary.profitMarginPct,
        inventoryValueAtMrpInr: businessSummary.inventoryValueAtMrp,
        totalUdhaarReceivableInr: businessSummary.totalUdhaarReceivable,
        activeSkuCount: items.length,
        bestSellers: businessSummary.bestSellers.map((b) => ({
          name: b.item.name,
          soldUnits: b.soldUnits,
          revenueInr: b.revenue,
          stockLeft: b.item.quantity,
        })),
        slowMovers: businessSummary.slowMovers.map((s) => ({
          name: s.item.name,
          daysOfCover: s.daysOfCover,
          tiedCapitalInr: s.tiedCapital,
        })),
        expiringWithin7Days: expiryAlerts
          .filter((a) => a.daysLeft <= 7)
          .map((a) => ({
            name: a.item.name,
            qty: a.expiringQty,
            daysLeft: a.daysLeft,
            atRiskInr: a.atRiskValue,
          })),
        criticalRestocks: forecasts
          .filter((f) => f.priority !== 'healthy')
          .slice(0, 5)
          .map((f) => ({
            name: f.item.name,
            daysUntilStockOut: f.daysUntilStockOut,
            recommendedReorderQty: f.recommendedReorderQty,
            unitCost: effectiveCostPrice(f.item),
          })),
        topUdhaarCustomers: customers
          .filter((c) => c.udhaarBalance > 0)
          .sort((a, b) => b.udhaarBalance - a.udhaarBalance)
          .slice(0, 5)
          .map((c) => ({ name: c.name, udhaarInr: c.udhaarBalance, loyaltyPoints: c.loyaltyPoints })),
      };

      if (navigator.onLine) {
        try {
          const res = await fetch('/api/ai-advisor', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question, shopSnapshot: snapshot }),
          });
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            const data = (await res.json()) as BusinessAdvisorResponse;
            if (data && (data.answerEn || data.answerHi)) return data;
          }
        } catch {
          // Fall back cleanly to deterministic grounded summary below
        }
      }

      const star = businessSummary.bestSellers[0];
      const urgentExp = expiryAlerts.filter((a) => a.daysLeft <= 3);
      return {
        answerEn: `Based on your live shop ledger, recorded revenue is ₹${businessSummary.totalRevenue.toLocaleString('en-IN')} with an estimated gross profit of ₹${businessSummary.grossProfit.toLocaleString('en-IN')} (${businessSummary.profitMarginPct}% margin). ${star ? `Your top seller is ${star.item.name} (₹${star.revenue.toLocaleString('en-IN')}).` : ''} You have ₹${businessSummary.totalUdhaarReceivable.toLocaleString('en-IN')} in pending Udhaar and ${urgentExp.length} item(s) expiring within 3 days.`,
        answerHi: `आपके लाइव दुकान खाते के अनुसार कुल बिक्री ₹${businessSummary.totalRevenue.toLocaleString('en-IN')} और अनुमानित मुनाफा ₹${businessSummary.grossProfit.toLocaleString('en-IN')} (${businessSummary.profitMarginPct}% मार्जिन) है। ${star ? `सबसे ज़्यादा ${star.item.name} (₹${star.revenue.toLocaleString('en-IN')}) बिका है।` : ''} ₹${businessSummary.totalUdhaarReceivable.toLocaleString('en-IN')} उधार बाकी है और ${urgentExp.length} आइटम 3 दिन में एक्सपायर हो रहे हैं।`,
        highlights: [
          `Revenue: ₹${businessSummary.totalRevenue.toLocaleString('en-IN')} · Margin: ${businessSummary.profitMarginPct}%`,
          `Inventory MRP Value: ₹${businessSummary.inventoryValueAtMrp.toLocaleString('en-IN')}`,
          `Pending Udhaar: ₹${businessSummary.totalUdhaarReceivable.toLocaleString('en-IN')}`,
        ],
        actionTips: businessSummary.recommendations.slice(0, 3).map((r) => (language === 'hi' ? r.titleHi : r.titleEn)),
      };
    },
    [virtualTodayIso, businessSummary, items.length, expiryAlerts, forecasts, customers, language]
  );

  const value: ShopContextValue = {
    user,
    authReady,
    profile,
    isDemoMode,
    isLoadingData,
    isOnline,
    offlineQueue,
    syncOfflineQueue,
    language,
    setLanguage,
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    globalSearch,
    setGlobalSearch,
    dayOffset,
    setDayOffset,
    virtualTodayIso,
    items,
    transactions,
    messages,
    customers,
    udhaarEntries,
    suppliers,
    purchaseOrders,
    invoices,
    auditLogs,
    dailyActions,
    expiryAlerts,
    forecasts,
    businessSummary,
    anomalies,
    priceHikeAlerts,
    weeklySavings,
    pendingVoiceActions,
    updatePendingVoiceAction,
    removePendingVoiceAction,
    clearPendingVoiceActions,
    commitPendingVoiceActions,
    parseVoiceOrTextToPendingActions,
    authError,
    clearAuthError: () => setAuthError(null),
    toastMessage,
    showToast,
    loginWithGoogle,
    logout,
    updateShopName,
    seedStarterStock,
    addOrRestockItem,
    recordSale,
    applyItemDiscount,
    updateInventoryItem,
    deleteInventoryItem,
    processVoiceOrTextEntry,
    processSupplierBillImage,
    createPOSInvoice,
    addCustomer,
    recordUdhaarEntry,
    redeemLoyaltyPoints,
    addSupplier,
    createPurchaseOrder,
    receivePurchaseOrder,
    askBusinessAdvisor,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used within ShopProvider');
  return ctx;
}
