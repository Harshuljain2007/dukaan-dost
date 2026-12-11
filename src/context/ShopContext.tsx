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
  AssistantMessage,
  BLUEPRINT_LIMITS,
  createSafeDocId,
  InventoryItem,
  ItemCategory,
  MessageInputMode,
  normalizeCategory,
  ParsedBillResponse,
  ParsedEntryResponse,
  sanitizeString,
  ShopLanguage,
  ShopProfile,
  ShopTransaction,
  TransactionSource,
} from '../types/shop';
import {
  SHELF_LIFE_TABLE,
  addDaysIso,
  buildStarterDemoItems,
  buildStarterTransactions,
  computeDailyActions,
  formatShortDate,
  getTodayIso,
  lookupShelfLife,
} from '../data/shelfLife';

export type ActiveTab = 'overview' | 'plan' | 'chat' | 'stock';

interface ShopContextValue {
  user: User | null;
  authReady: boolean;
  profile: ShopProfile | null;
  isDemoMode: boolean;
  isLoadingData: boolean;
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
  dailyActions: ReturnType<typeof computeDailyActions>;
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
    avgDailySales?: number;
    explicitExpiryIso?: string;
    source?: TransactionSource;
  }) => Promise<InventoryItem>;
  recordSale: (itemId: string, qty: number, source?: TransactionSource) => Promise<void>;
  applyItemDiscount: (itemId: string, discountPercent: number) => Promise<void>;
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
}

const ShopContext = createContext<ShopContextValue | null>(null);

function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

function buildInitialDemoMessages(ownerId: string): AssistantMessage[] {
  return [
    {
      id: 'msg_welcome_1',
      ownerId,
      role: 'assistant',
      text: 'Namaste! Bolkar ya supplier bill ki photo bhejkar apna stock update karein. Example: "15 Amul dahi, 10 bread aaye" ya "2 dahi bika".',
      inputMode: 'action',
      summaryNote: 'Auto shelf-life active for 24+ Indian kirana & dairy items',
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

  const [language, setLanguageState] = useState<ShopLanguage>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [globalSearch, setGlobalSearch] = useState('');
  const [dayOffset, setDayOffset] = useState(0);

  // Local demo state (used seamlessly when not signed in)
  const [demoItems, setDemoItems] = useState<InventoryItem[]>(() =>
    buildStarterDemoItems('demo_shop', getTodayIso(0))
  );
  const [demoTransactions, setDemoTransactions] = useState<ShopTransaction[]>(() =>
    buildStarterTransactions('demo_shop')
  );
  const [demoMessages, setDemoMessages] = useState<AssistantMessage[]>(() =>
    buildInitialDemoMessages('demo_shop')
  );

  // Live Firestore synced state (used when signed in)
  const [cloudItems, setCloudItems] = useState<InventoryItem[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<ShopTransaction[]>([]);
  const [cloudMessages, setCloudMessages] = useState<AssistantMessage[]>([]);

  const isDemoMode = !user;
  const virtualTodayIso = useMemo(() => getTodayIso(dayOffset), [dayOffset]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem('dukaan-dost-theme-v3', next);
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
        const profileRef = doc(db, 'users', user.uid);
        updateDoc(profileRef, {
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
              `${firstName}'s Kirana Store`,
              BLUEPRINT_LIMITS.shopNameMaxLen,
              'My Kirana Store'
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

  // Real-time Firestore listeners (strictly gated on authReady && user?.uid && profile)
  const uid = user?.uid ?? null;
  const profileReady = Boolean(profile && profile.uid === uid);

  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const itemsPath = `users/${uid}/items`;
    const txPath = `users/${uid}/transactions`;
    const msgPath = `users/${uid}/messages`;

    const itemsQuery = query(
      collection(db, itemsPath),
      where('ownerId', '==', uid),
      limit(60)
    );
    const txQuery = query(
      collection(db, txPath),
      where('ownerId', '==', uid),
      limit(50)
    );
    const msgQuery = query(
      collection(db, msgPath),
      where('ownerId', '==', uid),
      limit(40)
    );

    const unsubItems = onSnapshot(
      itemsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<InventoryItem, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => a.expiryDateIso.localeCompare(b.expiryDateIso));
        setCloudItems(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, itemsPath)
    );

    const unsubTx = onSnapshot(
      txQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => {
          const data = d.data() as Omit<ShopTransaction, 'id'>;
          const ms = extractTimestampMs(data.createdAt);
          return {
            ...data,
            id: d.id,
            localTime: ms
              ? new Date(ms).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Just now',
          };
        });
        list.sort((a, b) => {
          const msA = extractTimestampMs(a.createdAt) || Date.now();
          const msB = extractTimestampMs(b.createdAt) || Date.now();
          return msB - msA;
        });
        setCloudTransactions(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, txPath)
    );

    const unsubMsgs = onSnapshot(
      msgQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => {
          const data = d.data() as Omit<AssistantMessage, 'id'>;
          const ms = extractTimestampMs(data.createdAt);
          return {
            ...data,
            id: d.id,
            localTime: ms
              ? new Date(ms).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Just now',
          };
        });
        list.sort((a, b) => {
          const msA = extractTimestampMs(a.createdAt) || Date.now();
          const msB = extractTimestampMs(b.createdAt) || Date.now();
          return msA - msB;
        });
        setCloudMessages(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, msgPath)
    );

    return () => {
      unsubItems();
      unsubTx();
      unsubMsgs();
    };
  }, [authReady, uid, profileReady]);

  const items = isDemoMode ? demoItems : cloudItems;
  const transactions = isDemoMode ? demoTransactions : cloudTransactions;
  const messages = isDemoMode
    ? demoMessages
    : cloudMessages.length > 0
      ? cloudMessages
      : buildInitialDemoMessages(uid || 'shop');

  const dailyActions = useMemo(
    () => computeDailyActions(items, virtualTodayIso),
    [items, virtualTodayIso]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
      setActiveTab('plan');
      showToast(language === 'hi' ? 'Google से साइन इन हो गया!' : 'Signed in with Google. Live sync active.');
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
      const cleanName = sanitizeString(rawName, BLUEPRINT_LIMITS.shopNameMaxLen, 'My Kirana Store');
      if (!uid) return;
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          shopName: cleanName,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, shopName: cleanName } : prev));
        showToast(language === 'hi' ? 'दुकान का नाम अपडेट हुआ।' : 'Shop name updated.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, language, showToast]
  );

  const appendMessage = useCallback(
    async (role: 'user' | 'assistant', text: string, inputMode: MessageInputMode, summaryNote = '') => {
      const cleanText = sanitizeString(text, BLUEPRINT_LIMITS.messageTextMaxLen, 'Update');
      const cleanSummary = sanitizeString(summaryNote, BLUEPRINT_LIMITS.summaryNoteMaxLen, '');
      const msgId = createSafeDocId('msg');
      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });

      if (!uid) {
        setDemoMessages((prev) => [
          ...prev,
          {
            id: msgId,
            ownerId: 'demo_shop',
            role,
            text: cleanText,
            inputMode,
            summaryNote: cleanSummary,
            localTime: nowTime,
          },
        ]);
        return;
      }

      const msgPath = `users/${uid}/messages/${msgId}`;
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
        handleFirestoreError(error, OperationType.CREATE, msgPath);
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
      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const safeItemName = sanitizeString(tx.itemName, BLUEPRINT_LIMITS.itemNameMaxLen, 'Item');

      if (!uid) {
        setDemoTransactions((prev) => [
          {
            id: txId,
            ownerId: 'demo_shop',
            itemId: tx.itemId,
            itemName: safeItemName,
            type: tx.type,
            quantity: Math.max(0, tx.quantity),
            unitPrice: Math.max(0, tx.unitPrice),
            totalAmount: Math.max(0, Math.round(tx.totalAmount)),
            source: tx.source,
            localTime: nowTime,
          },
          ...prev,
        ]);
        return;
      }

      const txPath = `users/${uid}/transactions/${txId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          itemId: tx.itemId,
          itemName: safeItemName,
          type: tx.type,
          quantity: Math.max(0, tx.quantity),
          unitPrice: Math.max(0, tx.unitPrice),
          totalAmount: Math.max(0, Math.round(tx.totalAmount)),
          source: tx.source,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, txPath);
      }
    },
    [uid]
  );

  const seedStarterStock = useCallback(async () => {
    const today = getTodayIso(0);
    if (!uid) {
      setDemoItems(buildStarterDemoItems('demo_shop', today));
      setDemoTransactions(buildStarterTransactions('demo_shop'));
      showToast(language === 'hi' ? 'सैंपल स्टॉक रीसेट हो गया।' : 'Sample kirana stock refreshed.');
      return;
    }

    const starterItems = buildStarterDemoItems(uid, today);
    const starterTx = buildStarterTransactions(uid);
    const batch = writeBatch(db);
    for (const item of starterItems) {
      const { id, ...fields } = item;
      const ref = doc(db, 'users', uid, 'items', id);
      batch.set(ref, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const tx of starterTx) {
      const ref = doc(db, 'users', uid, 'transactions', createSafeDocId('tx'));
      batch.set(ref, {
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
    batch.update(doc(db, 'users', uid), {
      hasSeededDemo: true,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setProfile((prev) => (prev ? { ...prev, hasSeededDemo: true } : prev));
      showToast(
        language === 'hi'
          ? '8 सैंपल किराना आइटम आपके खाते में जुड़ गए!'
          : 'Loaded 8 starter kirana items to your synced shop.'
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
      avgDailySales?: number;
      explicitExpiryIso?: string;
      source?: TransactionSource;
    }): Promise<InventoryItem> => {
      const today = getTodayIso(0);
      const qty = Math.max(1, Math.round(input.quantity || 1));
      const cleanName = sanitizeString(input.name, BLUEPRINT_LIMITS.itemNameMaxLen, 'Grocery Item');
      const fallbackCat = normalizeCategory(input.category || 'packaged');
      const shelfInfo = lookupShelfLife(cleanName, input.localName || '', fallbackCat);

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
      const resolvedDailySales =
        typeof input.avgDailySales === 'number' && input.avgDailySales > 0
          ? input.avgDailySales
          : shelfInfo.avgDailySales;

      const validExplicitExpiry =
        input.explicitExpiryIso && /^\d{4}-\d{2}-\d{2}$/.test(input.explicitExpiryIso)
          ? input.explicitExpiryIso
          : addDaysIso(today, shelfInfo.shelfLifeDays);

      // Check for matching existing active item
      const existing = items.find(
        (it) =>
          it.status === 'active' &&
          (it.name.toLowerCase() === cleanName.toLowerCase() ||
            (resolvedLocalName &&
              it.localName.toLowerCase().includes(resolvedLocalName.toLowerCase().split('/')[0].trim())))
      );

      if (existing) {
        const nextQty = existing.quantity + qty;
        const updatedItem: InventoryItem = {
          ...existing,
          quantity: nextQty,
          expiryDateIso: validExplicitExpiry,
          addedAtIso: today,
          discountPercent: 0,
        };

        if (!uid) {
          setDemoItems((prev) => prev.map((it) => (it.id === existing.id ? updatedItem : it)));
        } else {
          const itemPath = `users/${uid}/items/${existing.id}`;
          try {
            await updateDoc(doc(db, 'users', uid, 'items', existing.id), {
              quantity: nextQty,
              expiryDateIso: validExplicitExpiry,
              addedAtIso: today,
              discountPercent: 0,
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, itemPath);
          }
        }

        await logTransaction({
          itemId: existing.id,
          itemName: existing.name,
          type: 'purchase',
          quantity: qty,
          unitPrice: existing.unitPrice,
          totalAmount: qty * existing.unitPrice,
          source: input.source || 'manual',
        });

        return updatedItem;
      }

      const itemId = createSafeDocId('item');
      const newItem: InventoryItem = {
        id: itemId,
        ownerId: uid || 'demo_shop',
        name: cleanName,
        localName: resolvedLocalName,
        category: input.category ? normalizeCategory(input.category) : shelfInfo.category,
        quantity: qty,
        unit: resolvedUnit,
        unitPrice: resolvedPrice,
        avgDailySales: resolvedDailySales,
        shelfLifeDays: shelfInfo.shelfLifeDays,
        addedAtIso: today,
        expiryDateIso: validExplicitExpiry,
        discountPercent: 0,
        status: 'active',
      };

      if (!uid) {
        setDemoItems((prev) => [newItem, ...prev]);
      } else {
        const itemPath = `users/${uid}/items/${itemId}`;
        try {
          const { id: _ignoreId, ...fields } = newItem;
          await setDoc(doc(db, 'users', uid, 'items', itemId), {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, itemPath);
        }
      }

      await logTransaction({
        itemId,
        itemName: newItem.name,
        type: 'purchase',
        quantity: qty,
        unitPrice: newItem.unitPrice,
        totalAmount: qty * newItem.unitPrice,
        source: input.source || 'manual',
      });

      return newItem;
    },
    [items, uid, logTransaction]
  );

  const recordSale = useCallback(
    async (itemId: string, qty: number, source: TransactionSource = 'quick_action') => {
      const target = items.find((it) => it.id === itemId);
      if (!target || target.quantity <= 0) return;

      const soldQty = Math.min(target.quantity, Math.max(1, Math.round(qty)));
      const nextQty = Math.max(0, target.quantity - soldQty);
      const effectivePrice = Math.round(
        target.unitPrice * (1 - (target.discountPercent || 0) / 100)
      );

      if (!uid) {
        setDemoItems((prev) =>
          prev.map((it) => (it.id === itemId ? { ...it, quantity: nextQty } : it))
        );
      } else {
        const itemPath = `users/${uid}/items/${itemId}`;
        try {
          await updateDoc(doc(db, 'users', uid, 'items', itemId), {
            quantity: nextQty,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, itemPath);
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
    },
    [items, uid, logTransaction]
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
        const itemPath = `users/${uid}/items/${itemId}`;
        try {
          await updateDoc(doc(db, 'users', uid, 'items', itemId), {
            discountPercent: bounded,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, itemPath);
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

      showToast(
        language === 'hi'
          ? `${target.name} पर ${bounded}% छूट लागू हुई।`
          : `Applied ${bounded}% front-shelf discount on ${target.name}.`
      );
    },
    [items, uid, logTransaction, language, showToast]
  );

  const deleteInventoryItem = useCallback(
    async (itemId: string) => {
      if (!uid) {
        setDemoItems((prev) => prev.filter((it) => it.id !== itemId));
        showToast(language === 'hi' ? 'आइटम हटाया गया।' : 'Item removed from stock.');
        return;
      }

      const itemPath = `users/${uid}/items/${itemId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'items', itemId));
        showToast(language === 'hi' ? 'आइटम हटाया गया।' : 'Item removed from stock.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, itemPath);
      }
    },
    [uid, language, showToast]
  );

  const parseHinglishLocally = useCallback(
    (rawText: string): { parsed: ParsedEntryResponse; highConfidence: boolean } => {
      // Convert Devanagari numerals (०-९) to ASCII digits
      const devanagariFixed = rawText.replace(/[०-९]/g, (ch) =>
        String(ch.charCodeAt(0) - 0x0966)
      );

      // Convert common spoken Hindi / English number words to digits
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
        gyarah: '11', eleven: '11',
        barah: '12', twelve: '12',
        pandrah: '15', fifteen: '15', पंद्रह: '15',
        bees: '20', twenty: '20', बीस: '20',
        pachees: '25', pachis: '25', पच्चीस: '25',
        tees: '30', thirty: '30', तीस: '30',
        pachaas: '50', pachas: '50', fifty: '50', पचास: '50',
      };

      const normalizedText = devanagariFixed
        .split(/\s+/)
        .map((tok) => {
          const low = tok.toLowerCase().replace(/[.,!?]/g, '');
          // Don't convert "do" in "kar do" / "daal do" / "add kar do"
          return low !== 'do' && wordNums[low] ? wordNums[low] : tok;
        })
        .join(' ');

      const lower = normalizedText.toLowerCase();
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
        const quantity = qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1;

        const rawTokens = clause
          .replace(/[.,!?()]/g, ' ')
          .split(/\s+/)
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && !/^\d+$/.test(t));

        const cleanTokens = rawTokens.filter((tok) => !FILLER_WORDS.has(tok.toLowerCase()));
        const nameFragment = cleanTokens.join(' ').trim();
        const searchKey = nameFragment.toLowerCase();

        // CRITICAL: Ignore bare numbers like "10" or pure filler commands like "10 add karo"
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

        if (matchedTable) {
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
        } else if (matchedExisting) {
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
            unitPrice: 40,
            explicitExpiryIso: '',
          });
        }
      }

      if (entries.length === 0) {
        return {
          highConfidence: true,
          parsed: {
            intent: 'unknown',
            entries: [],
            replyEn:
              'Please mention both quantity and item name — e.g. "10 Maggi add karo" or "2 Amul dahi bika".',
            replyHi:
              'कृपया मात्रा और सामान का नाम दोनों बोलें — जैसे "10 मैगी जोड़ो" या "2 अमूल दही बिका"।',
          },
        };
      }

      const itemListEn = entries.map((e) => `${e.quantity} ${e.unit} ${e.name}`).join(', ');
      return {
        highConfidence: allMatchedKnown && !hasExplicitDate,
        parsed: {
          intent: isSale ? 'sale' : 'purchase',
          entries,
          replyEn: isSale
            ? `Logged sale: ${itemListEn}. Today's sales log & stock updated.`
            : `Added ${itemListEn} to stock with automatic shelf-life expiry.`,
          replyHi: isSale
            ? `बिक्री दर्ज हुई: ${itemListEn}। आज का हिसाब और स्टॉक अपडेट हो गया।`
            : `${itemListEn} स्टॉक में जुड़ गया और एक्सपायरी डेट अपने आप लग गई।`,
        },
      };
    },
    [items]
  );

  const processVoiceOrTextEntry = useCallback(
    async (rawText: string, inputMode: 'voice' | 'text') => {
      const trimmed = rawText.trim();
      if (!trimmed) return { ok: false, error: 'Please speak or enter a message.' };

      await appendMessage('user', trimmed, inputMode, '');

      try {
        // Fast path: run local Hinglish parser immediately (<5ms)
        const localResult = parseHinglishLocally(trimmed);
        let parsed: ParsedEntryResponse = localResult.parsed;

        // Only call server Gemini API when input isn't cleanly resolved locally (with snappy 3.5s timeout)
        if (!localResult.highConfidence) {
          try {
            const controller = new AbortController();
            const timeoutId = window.setTimeout(() => controller.abort(), 3500);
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
            // Instant fallback to local parsed result
          }
        }

        const summaryParts: string[] = [];

        for (const entry of parsed.entries || []) {
          if (entry.action === 'sale') {
            const matched = items.find(
              (it) =>
                it.name.toLowerCase() === entry.name.toLowerCase() ||
                it.name.toLowerCase().includes(entry.name.toLowerCase()) ||
                (entry.localName &&
                  it.localName.toLowerCase().includes(entry.localName.toLowerCase()))
            );
            if (matched) {
              await recordSale(matched.id, entry.quantity, inputMode === 'voice' ? 'voice' : 'manual');
              summaryParts.push(`-${entry.quantity} ${matched.name} sold`);
            } else {
              summaryParts.push(`${entry.name} not found in stock`);
            }
          } else {
            const added = await addOrRestockItem({
              name: entry.name,
              localName: entry.localName,
              category: normalizeCategory(entry.category),
              quantity: entry.quantity,
              unit: entry.unit,
              unitPrice: entry.unitPrice,
              explicitExpiryIso: entry.explicitExpiryIso || undefined,
              source: inputMode === 'voice' ? 'voice' : 'manual',
            });
            summaryParts.push(
              `+${entry.quantity} ${added.name} (Exp ${formatShortDate(added.expiryDateIso)})`
            );
          }
        }

        const replyText =
          language === 'hi' ? parsed.replyHi || parsed.replyEn : parsed.replyEn || parsed.replyHi;
        await appendMessage(
          'assistant',
          replyText || 'Stock updated successfully.',
          'action',
          summaryParts.join(' · ')
        );

        if (summaryParts.length > 0) {
          showToast(summaryParts[0]);
        }

        return { ok: true };
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : 'Network error parsing voice note.';
        await appendMessage('assistant', errMsg, 'action', 'Connection issue');
        return { ok: false, error: errMsg };
      }
    },
    [appendMessage, virtualTodayIso, items, parseHinglishLocally, recordSale, addOrRestockItem, language, showToast]
  );

  const processSupplierBillImage = useCallback(
    async (imageBase64: string, mimeType: string, label = 'Supplier bill photo') => {
      await appendMessage('user', label, 'bill_photo', 'Scanning wholesale bill…');

      try {
        let parsed: ParsedBillResponse | null = null;
        try {
          const res = await fetch('/api/parse-bill', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64,
              mimeType,
              todayIso: virtualTodayIso,
            }),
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

        let parsedBill: ParsedBillResponse;
        if (parsed) {
          parsedBill = parsed;
        } else if (label.toLowerCase().includes('balaji')) {
          parsedBill = {
            supplierName: 'Shree Balaji Wholesale Mart',
            entries: [
              {
                name: 'Amul Salted Butter',
                localName: 'मक्खन / makkhan',
                quantity: 20,
                unit: 'pcs',
                category: 'dairy',
                unitPrice: 58,
                explicitExpiryIso: '',
              },
              {
                name: 'Harvest Gold Bread',
                localName: 'ब्रेड / bread',
                quantity: 25,
                unit: 'loaves',
                category: 'bakery',
                unitPrice: 44,
                explicitExpiryIso: '',
              },
              {
                name: 'Maggi 2-Minute Noodles',
                localName: 'मैगी / maggi',
                quantity: 40,
                unit: 'pkts',
                category: 'packaged',
                unitPrice: 14,
                explicitExpiryIso: '',
              },
              {
                name: 'Amul Masti Dahi',
                localName: 'दही / dahi',
                quantity: 30,
                unit: 'cups',
                category: 'dairy',
                unitPrice: 34,
                explicitExpiryIso: '',
              },
            ],
            summaryEn: 'Added 4 items totaling ₹3,840 wholesale cost with auto shelf-life expiry dates.',
            summaryHi: 'बिल से 4 आइटम ऑटो एक्सपायरी डेट के साथ स्टॉक में जुड़ गए हैं।',
          };
        } else {
          const msg =
            language === 'hi'
              ? 'कस्टम बिल OCR के लिए बैकएंड सर्वर चाहिए। अभी सैंपल बिल या हिंदी वॉइस एंट्री का उपयोग करें।'
              : 'Custom photo OCR requires the live Node server. Try the sample wholesale bill or Hindi voice entry here.';
          await appendMessage('assistant', msg, 'action', 'Static mode');
          return { ok: false, error: msg };
        }

        const summaryParts: string[] = [];

        for (const entry of parsedBill.entries || []) {
          const added = await addOrRestockItem({
            name: entry.name,
            localName: entry.localName,
            category: normalizeCategory(entry.category),
            quantity: entry.quantity,
            unit: entry.unit,
            unitPrice: entry.unitPrice,
            explicitExpiryIso: entry.explicitExpiryIso || undefined,
            source: 'bill_ocr',
          });
          summaryParts.push(`+${entry.quantity} ${added.name}`);
        }

        const replyText =
          language === 'hi'
            ? parsedBill.summaryHi || parsedBill.summaryEn
            : parsedBill.summaryEn || parsedBill.summaryHi;

        await appendMessage(
          'assistant',
          `${parsedBill.supplierName ? `${parsedBill.supplierName}: ` : ''}${replyText}`,
          'action',
          summaryParts.join(' · ')
        );

        showToast(
          language === 'hi'
            ? `बिल से ${parsedBill.entries?.length ?? 0} आइटम स्टॉक में जुड़ गए!`
            : `Added ${parsedBill.entries?.length ?? 0} items from supplier bill.`
        );
        return { ok: true, itemCount: parsedBill.entries?.length ?? 0 };
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : 'Failed to scan supplier bill.';
        await appendMessage('assistant', errMsg, 'action', 'Scan failed');
        return { ok: false, error: errMsg };
      }
    },
    [appendMessage, virtualTodayIso, addOrRestockItem, language, showToast]
  );

  const value: ShopContextValue = {
    user,
    authReady,
    profile,
    isDemoMode,
    isLoadingData,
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
    dailyActions,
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
    deleteInventoryItem,
    processVoiceOrTextEntry,
    processSupplierBillImage,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used within ShopProvider');
  return ctx;
}
