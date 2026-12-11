import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  Printer,
  Receipt,
  ScanBarcode,
  Search,
  Send,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { POSInvoice } from '../types/shop';
import { buildWhatsAppUrl, defaultGstRate } from '../lib/analytics';
import { ProductBadge } from './ProductBadge';
import { AnimatedCounter, MagneticButton, TiltCard } from './MotionPrimitives';

interface CartLine {
  itemId: string;
  quantity: number;
}

export const SmartBillingView: React.FC = () => {
  const {
    items,
    customers,
    invoices,
    language,
    profile,
    createPOSInvoice,
    showToast,
  } = useShop();

  const [search, setSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [walkInName, setWalkInName] = useState('Walk-in Customer');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'udhaar'>('upi');
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [completedInvoice, setCompletedInvoice] = useState<POSInvoice | null>(null);

  // Camera barcode scanner modal state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerStatus, setScannerStatus] = useState('');
  const [aiReadingFrame, setAiReadingFrame] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const activeItems = useMemo(
    () => items.filter((it) => it.status === 'active' && it.quantity > 0),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeItems;
    return activeItems.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        (it.localName || '').toLowerCase().includes(q) ||
        (it.barcode || '').toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
    );
  }, [activeItems, search]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const addToCart = (itemId: string) => {
    const item = activeItems.find((it) => it.id === itemId);
    if (!item) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.itemId === itemId);
      if (existing) {
        if (existing.quantity >= item.quantity) {
          showToast(language === 'hi' ? `अधिकतम स्टॉक ${item.quantity} ही है।` : `Max stock (${item.quantity}) reached.`);
          return prev;
        }
        return prev.map((l) => (l.itemId === itemId ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { itemId, quantity: 1 }];
    });
  };

  const updateCartQty = (itemId: string, delta: number) => {
    const item = activeItems.find((it) => it.id === itemId);
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.itemId !== itemId) return l;
          const next = l.quantity + delta;
          if (item && next > item.quantity) return l;
          return { ...l, quantity: next };
        })
        .filter((l) => l.quantity > 0)
    );
  };

  const handleBarcodeLookup = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    const match = activeItems.find(
      (it) => it.barcode === code || it.name.toLowerCase() === code.toLowerCase()
    );
    if (match) {
      addToCart(match.id);
      setBarcodeInput('');
      showToast(language === 'hi' ? `स्कैन हुआ: ${match.name} कार्ट में जुड़ा` : `Scanned: ${match.name} added to bill`);
    } else {
      showToast(language === 'hi' ? `बारकोड ${code} स्टॉक में नहीं मिला।` : `Barcode ${code} not found in stock.`);
    }
  };

  const handleSnapPosFrame = async () => {
    if (!videoRef.current || videoRef.current.readyState < 2 || aiReadingFrame) return;
    setAiReadingFrame(true);
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 960 / Math.max(1, video.videoWidth));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = (canvas.toDataURL('image/jpeg', 0.84).split(',')[1] || '');
      const res = await fetch('/api/scan-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg',
          existingItems: activeItems.slice(0, 40).map((it) => ({
            name: it.name,
            barcode: it.barcode || '',
            unit: it.unit,
            unitPrice: it.unitPrice,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI frame scan failed.');
      const candidate = data.barcode || data.name || '';
      if (candidate) {
        handleBarcodeLookup(candidate);
        setScannerOpen(false);
      } else {
        setScannerStatus(
          language === 'hi'
            ? 'कोई आइटम साफ नहीं दिखा — कृपया दोबारा प्रयास करें।'
            : 'No product clearly recognized — hold steady and try again.'
        );
      }
    } catch (err: unknown) {
      setScannerStatus(err instanceof Error ? err.message : 'AI scan unavailable.');
    } finally {
      setAiReadingFrame(false);
    }
  };

  // Camera BarcodeDetector loop
  useEffect(() => {
    if (!scannerOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setScannerStatus(
            language === 'hi'
              ? 'कैमरा उपलब्ध नहीं है — नीचे बारकोड चुनें या टाइप करें।'
              : 'Camera unavailable in this browser — tap a quick barcode below or enter manually.'
          );
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
        if (!BarcodeDetectorCtor) {
          setScannerStatus(
            language === 'hi'
              ? 'लाइव कैमरा चालू है (ऑटो-डिटेक्टर उपलब्ध नहीं, नीचे त्वरित बारकोड टैप करें)।'
              : 'Camera active (native BarcodeDetector unsupported here — use manual or quick-test buttons below).'
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({ formats: ['ean_13', 'ean_8', 'code_128', 'upc_a'] });
        setScannerStatus(language === 'hi' ? 'बारकोड को कैमरे के सामने रखें…' : 'Point camera at product barcode…');

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              handleBarcodeLookup(codes[0].rawValue);
              setScannerOpen(false);
              return;
            }
          } catch {
            // Keep scanning
          }
          rafId = requestAnimationFrame(scanFrame);
        };
        rafId = requestAnimationFrame(scanFrame);
      } catch {
        setScannerStatus(
          language === 'hi'
            ? 'कैमरा अनुमति नहीं मिली — नीचे किसी आइटम का बारकोड चुनें।'
            : 'Camera permission unavailable — tap any product barcode below to simulate instant scan.'
        );
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [scannerOpen]);

  // Live GST Calculation (Indian MRP GST-inclusive breakdown)
  const totals = useMemo(() => {
    let subtotal = 0;
    let totalTax = 0;
    const detailed = cart
      .map((line) => {
        const item = activeItems.find((i) => i.id === line.itemId);
        if (!item) return null;
        const gstRate = item.gstRate ?? defaultGstRate(item.category);
        const unitEff = +(item.unitPrice * (1 - (item.discountPercent || 0) / 100)).toFixed(2);
        const lineGross = +(unitEff * line.quantity).toFixed(2);
        const base = +(lineGross / (1 + gstRate / 100)).toFixed(2);
        const tax = +(lineGross - base).toFixed(2);
        subtotal += base;
        totalTax += tax;
        return { item, quantity: line.quantity, gstRate, unitEff, lineGross };
      })
      .filter(Boolean) as Array<{
      item: (typeof activeItems)[number];
      quantity: number;
      gstRate: number;
      unitEff: number;
      lineGross: number;
    }>;

    const cgst = +(totalTax / 2).toFixed(2);
    const sgst = +(totalTax / 2).toFixed(2);
    const loyaltyDiscount = Math.max(0, Math.round(redeemPoints * 0.5));
    const grandTotal = Math.max(0, Math.round(subtotal + cgst + sgst - loyaltyDiscount));
    return { detailed, subtotal: +subtotal.toFixed(2), cgst, sgst, loyaltyDiscount, grandTotal };
  }, [cart, activeItems, redeemPoints]);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (paymentMode === 'udhaar' && !selectedCustomer) {
      showToast(
        language === 'hi'
          ? 'उधार बिल के लिए पहले ग्राहक चुनें।'
          : 'Please select a registered customer for Udhaar credit billing.'
      );
      return;
    }

    setIsCheckingOut(true);
    try {
      const inv = await createPOSInvoice({
        cart,
        customerId: selectedCustomer?.id,
        customerName: selectedCustomer ? selectedCustomer.name : walkInName || 'Walk-in Customer',
        customerPhone: selectedCustomer ? selectedCustomer.phone : walkInPhone || undefined,
        paymentMode,
        redeemPoints,
      });
      if (inv) {
        setCompletedInvoice(inv);
        setCart([]);
        setRedeemPoints(0);
      }
    } finally {
      setIsCheckingOut(false);
    }
  };

  const buildReceiptWhatsAppLink = (inv: POSInvoice) => {
    const shopTitle = profile?.shopName || 'Dukaan Dost Smart Store';
    const lines = inv.items
      .map((it) => `• ${it.name} x${it.quantity} = ₹${it.lineTotal} (GST ${it.gstRate}%)`)
      .join('\n');
    const msg =
      `🧾 *${shopTitle}* — GST Digital Receipt\n` +
      `Bill No: ${inv.invoiceNumber} | Date: ${inv.dateIso}\n` +
      `Customer: ${inv.customerName}\n\n` +
      `${lines}\n\n` +
      `Taxable: ₹${inv.subtotal} | CGST: ₹${inv.cgst} | SGST: ₹${inv.sgst}\n` +
      (inv.loyaltyDiscount > 0 ? `Loyalty Discount: -₹${inv.loyaltyDiscount}\n` : '') +
      `*Grand Total: ₹${inv.grandTotal}* (${inv.paymentMode.toUpperCase()})\n` +
      `Thank you for shopping with us! 🙏`;
    return buildWhatsAppUrl(inv.customerPhone, msg);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'hi' ? 'स्मार्ट POS बिलिंग (GST)' : 'Smart POS Billing & GST Invoices'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#8E98A4]">
            {language === 'hi'
              ? 'बारकोड स्कैन करें, GST बिल बनाएं, WhatsApp रसीद भेजें और FEFO स्टॉक अपने आप घटाएं।'
              : 'Fast counter billing with barcode scanning, CGST/SGST slabs, WhatsApp receipts & auto FEFO deduction.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] px-3.5 py-2 text-xs">
            <span className="text-slate-500 dark:text-[#8E98A4]">{language === 'hi' ? 'आज के बिल:' : 'Invoices:'} </span>
            <AnimatedCounter value={invoices.length} className="font-bold text-slate-900 dark:text-white" />
          </div>
          <MagneticButton
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#0097B2]/25 hover:bg-[#00829A] transition-colors cursor-pointer"
          >
            <ScanBarcode className="h-4 w-4" />
            <span>{language === 'hi' ? 'बारकोड स्कैन' : 'Scan Barcode'}</span>
          </MagneticButton>
        </div>
      </div>

      {/* Main Split: Product Picker (left) + Cart & GST Checkout (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Catalog */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={language === 'hi' ? 'सामान या बारकोड खोजें…' : 'Search item name, Hindi alias, or barcode…'}
                className="w-full rounded-xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#6E7781] focus:outline-none focus:border-[#0097B2]"
              />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleBarcodeLookup(barcodeInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="EAN / Barcode…"
                className="w-40 rounded-xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] px-3 py-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0097B2]"
              />
              <button
                type="submit"
                className="rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-100 dark:bg-[#1C2127] px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#0097B2] transition-colors cursor-pointer"
              >
                {language === 'hi' ? 'जोड़ें' : 'Add'}
              </button>
            </form>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const inCart = cart.find((c) => c.itemId === item.id)?.quantity || 0;
              const gst = item.gstRate ?? defaultGstRate(item.category);
              const effPrice = Math.round(item.unitPrice * (1 - (item.discountPercent || 0) / 100));
              return (
                <TiltCard
                  key={item.id}
                  asButton
                  onClick={() => addToCart(item.id)}
                  className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    inCart > 0
                      ? 'border-[#0097B2] bg-[#0097B2]/8 dark:bg-[#0097B2]/12'
                      : 'border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] hover:border-[#0097B2]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <ProductBadge name={item.name} category={item.category} size="sm" />
                    <span className="rounded-md bg-slate-100 dark:bg-[#1F242B] px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-[#9AA3AE]">
                      GST {gst}%
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#7E8792] truncate">
                      {item.quantity} {item.unit} {language === 'hi' ? 'उपलब्ध' : 'in stock'}
                      {item.barcode ? ` · ${item.barcode.slice(-4)}` : ''}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                        ₹{effPrice}
                      </span>
                      {item.discountPercent > 0 && (
                        <span className="text-[10px] font-semibold text-[#1DD3B0]">-{item.discountPercent}%</span>
                      )}
                    </div>
                    {inCart > 0 ? (
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-[#0097B2] px-2 text-xs font-bold text-white">
                        {inCart}
                      </span>
                    ) : (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 dark:bg-[#22272E] text-slate-600 dark:text-[#9AA3AE]">
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                </TiltCard>
              );
            })}
          </div>
        </div>

        {/* Right Bill & Checkout Panel */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#22272D] pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[#0097B2]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'चालू बिल (GST Ready)' : 'Current POS Bill'}
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs text-[#F04452] hover:underline cursor-pointer"
              >
                {language === 'hi' ? 'खाली करें' : 'Clear'}
              </button>
            )}
          </div>

          {/* Customer Selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#8E98A4]">
              {language === 'hi' ? 'ग्राहक चुनें (उधार / लॉयल्टी)' : 'Customer (Loyalty & Udhaar)'}
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                setSelectedCustomerId(e.target.value);
                setRedeemPoints(0);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0097B2]"
            >
              <option value="">{language === 'hi' ? 'वॉक-इन ग्राहक (Walk-in)' : 'Walk-in Customer'}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.loyaltyPoints} pts {c.udhaarBalance > 0 ? `(Due ₹${c.udhaarBalance})` : ''}
                </option>
              ))}
            </select>

            {!selectedCustomer && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Customer name"
                  className="rounded-lg border border-slate-200 dark:border-[#262C33] bg-slate-50 dark:bg-[#111417] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="tel"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="WhatsApp (optional)"
                  className="rounded-lg border border-slate-200 dark:border-[#262C33] bg-slate-50 dark:bg-[#111417] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
            )}

            {selectedCustomer && selectedCustomer.loyaltyPoints >= 20 && (
              <div className="flex items-center justify-between rounded-xl border border-[#1DD3B0]/30 bg-[#1DD3B0]/10 px-3 py-2 text-xs">
                <span className="text-[#0B8770] dark:text-[#1DD3B0] font-medium">
                  <UserCheck className="inline h-3.5 w-3.5 mr-1" />
                  {selectedCustomer.loyaltyPoints} pts (= ₹{Math.floor(selectedCustomer.loyaltyPoints * 0.5)})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRedeemPoints(redeemPoints > 0 ? 0 : Math.min(selectedCustomer.loyaltyPoints, 100))
                  }
                  className="rounded-lg bg-[#1DD3B0] px-2.5 py-1 text-[11px] font-bold text-[#0D0F10] cursor-pointer"
                >
                  {redeemPoints > 0 ? 'Remove' : `Redeem ${Math.min(selectedCustomer.loyaltyPoints, 100)} pts`}
                </button>
              </div>
            )}
          </div>

          {/* Cart Items */}
          {totals.detailed.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#282E35] py-10 text-center">
              <Receipt className="mx-auto h-7 w-7 text-slate-300 dark:text-[#3A414A]" />
              <p className="mt-2 text-xs text-slate-500 dark:text-[#8E98A4]">
                {language === 'hi'
                  ? 'बिल बनाने के लिए बाईं ओर से आइटम टैप करें या बारकोड स्कैन करें।'
                  : 'Tap products on the left or scan a barcode to start billing.'}
              </p>
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {totals.detailed.map(({ item, quantity, gstRate, lineGross }) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-[#22272E] bg-slate-50/70 dark:bg-[#111417] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-500 dark:text-[#7E8792]">
                      ₹{item.unitPrice} · GST {gstRate}%
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, -1)}
                      className="h-6 w-6 rounded-md bg-slate-200 dark:bg-[#232830] flex items-center justify-center text-slate-700 dark:text-white cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, 1)}
                      className="h-6 w-6 rounded-md bg-[#0097B2]/20 flex items-center justify-center text-[#0097B2] dark:text-[#1DD3B0] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="w-16 text-right text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                    ₹{Math.round(lineGross)}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, -quantity)}
                    className="text-slate-400 hover:text-[#F04452] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* GST Summary */}
          <div className="rounded-xl bg-slate-50 dark:bg-[#111417] p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-500 dark:text-[#8E98A4]">
              <span>Taxable Subtotal</span>
              <span className="tabular-nums font-medium">₹{totals.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-500 dark:text-[#8E98A4]">
              <span>CGST + SGST (Included)</span>
              <span className="tabular-nums font-medium">
                ₹{totals.cgst.toFixed(2)} + ₹{totals.sgst.toFixed(2)}
              </span>
            </div>
            {totals.loyaltyDiscount > 0 && (
              <div className="flex justify-between text-[#1DD3B0] font-medium">
                <span>Loyalty Reward Discount</span>
                <span className="tabular-nums">-₹{totals.loyaltyDiscount}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 dark:border-[#24292E] pt-2 text-base font-bold text-slate-900 dark:text-white">
              <span>{language === 'hi' ? 'कुल राशि' : 'Grand Total'}</span>
              <span className="tabular-nums text-[#0097B2] dark:text-[#1DD3B0]">₹{totals.grandTotal}</span>
            </div>
          </div>

          {/* Payment Mode */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'upi', label: 'UPI', icon: CreditCard },
                { id: 'cash', label: 'Cash', icon: Wallet },
                { id: 'udhaar', label: 'Udhaar', icon: Receipt },
              ] as const
            ).map((pm) => {
              const Icon = pm.icon;
              const active = paymentMode === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMode(pm.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'border-[#0097B2] bg-[#0097B2]/15 text-[#0097B2] dark:text-[#1DD3B0]'
                      : 'border-slate-200 dark:border-[#282E35] text-slate-600 dark:text-[#9AA3AE]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{pm.label}</span>
                </button>
              );
            })}
          </div>

          <MagneticButton
            disabled={cart.length === 0 || isCheckingOut}
            onClick={handleCheckout}
            className="w-full rounded-xl bg-[#0097B2] py-3 text-sm font-bold text-white shadow-lg shadow-[#0097B2]/25 hover:bg-[#00829A] disabled:opacity-45 transition-all cursor-pointer"
          >
            {isCheckingOut
              ? 'Generating Invoice…'
              : language === 'hi'
                ? `GST बिल बनाएं · ₹${totals.grandTotal}`
                : `Generate GST Invoice · ₹${totals.grandTotal}`}
          </MagneticButton>
        </div>
      </div>

      {/* Recent Invoices List */}
      {invoices.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
            {language === 'hi' ? 'हाल के डिजिटल GST बिल' : 'Recent Digital GST Invoices'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-[#22272E] text-slate-500 dark:text-[#8E98A4]">
                <tr>
                  <th className="py-2 pr-4">Invoice #</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 pr-4">GST</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F242B]">
                {invoices.slice(0, 8).map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-[#1A1E24]">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 dark:text-white">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700 dark:text-[#D5DBE3]">{inv.customerName}</td>
                    <td className="py-2.5 pr-4 uppercase text-[11px] font-semibold text-[#0097B2]">
                      {inv.paymentMode}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-slate-500 dark:text-[#8E98A4]">
                      ₹{(inv.cgst + inv.sgst).toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-4 font-bold tabular-nums text-slate-900 dark:text-white">
                      ₹{inv.grandTotal}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setCompletedInvoice(inv)}
                        className="rounded-lg border border-slate-200 dark:border-[#2B3138] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-white hover:border-[#0097B2] cursor-pointer"
                      >
                        View / Share
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Camera Barcode Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#24292E] bg-[#15181C] p-5 text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-[#1DD3B0]" />
                <h3 className="text-sm font-bold">{language === 'hi' ? 'बारकोड स्कैनर' : 'POS Barcode Scanner'}</h3>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="rounded-lg p-1 text-[#8E98A4] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-video overflow-hidden rounded-xl bg-[#0D0F10] border border-[#24292E]">
              <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-[#1DD3B0]/70 rounded-lg" />
              <button
                type="button"
                disabled={aiReadingFrame}
                onClick={handleSnapPosFrame}
                className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#1DD3B0] px-3 py-1.5 text-xs font-bold text-[#0D0F10] hover:bg-[#17BE9E] disabled:opacity-60 cursor-pointer"
              >
                {aiReadingFrame ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{language === 'hi' ? 'AI से स्कैन करें' : 'Snap & AI Read'}</span>
              </button>
            </div>
            <p className="text-xs text-[#9AA3AE]">{scannerStatus}</p>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7E8792] mb-2">
                {language === 'hi' ? 'त्वरित बारकोड टेस्ट स्कैन' : 'Quick Barcode Tap-to-Scan'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeItems
                  .filter((it) => it.barcode)
                  .slice(0, 6)
                  .map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        handleBarcodeLookup(it.barcode || '');
                        setScannerOpen(false);
                      }}
                      className="rounded-lg border border-[#2B3138] bg-[#1B2026] px-2.5 py-1.5 text-[11px] hover:border-[#1DD3B0] cursor-pointer"
                    >
                      {it.name} <span className="font-mono text-[#1DD3B0]">({it.barcode?.slice(-4)})</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Digital GST Receipt Modal */}
      {completedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#1DD3B0]">
                <CheckCircle2 className="h-5 w-5" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {language === 'hi' ? 'डिजिटल GST रसीद तैयार' : 'GST Digital Receipt'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompletedInvoice(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#282E35] bg-slate-50 dark:bg-[#111417] p-4 font-mono text-xs space-y-2 text-slate-800 dark:text-[#D5DBE3]">
              <div className="text-center border-b border-dashed border-slate-300 dark:border-[#2E343D] pb-2">
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  {profile?.shopName || 'Dukaan Dost Smart Store'}
                </p>
                <p className="text-[10px] text-slate-500">TAX INVOICE · {completedInvoice.invoiceNumber}</p>
                <p className="text-[10px] text-slate-500">
                  {completedInvoice.dateIso} · {completedInvoice.customerName}
                </p>
              </div>
              <div className="space-y-1">
                {completedInvoice.items.map((it) => (
                  <div key={it.itemId} className="flex justify-between">
                    <span className="truncate pr-2">
                      {it.name} ×{it.quantity} ({it.gstRate}%)
                    </span>
                    <span className="shrink-0">₹{Math.round(it.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-dashed border-slate-300 dark:border-[#2E343D] pt-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Taxable Value</span>
                  <span>₹{completedInvoice.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST / SGST</span>
                  <span>
                    ₹{completedInvoice.cgst.toFixed(2)} / ₹{completedInvoice.sgst.toFixed(2)}
                  </span>
                </div>
                {completedInvoice.loyaltyDiscount > 0 && (
                  <div className="flex justify-between text-[#1DD3B0]">
                    <span>Loyalty Discount</span>
                    <span>-₹{completedInvoice.loyaltyDiscount}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-slate-900 dark:text-white pt-1">
                  <span>TOTAL ({completedInvoice.paymentMode.toUpperCase()})</span>
                  <span>₹{completedInvoice.grandTotal}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildReceiptWhatsAppLink(completedInvoice)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1DD3B0] py-2.5 text-xs font-bold text-[#0D0F10] hover:opacity-90 transition-opacity"
              >
                <Send className="h-3.5 w-3.5" />
                <span>WhatsApp Receipt</span>
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-100 dark:bg-[#1D2228] py-2.5 text-xs font-bold text-slate-800 dark:text-white hover:border-[#0097B2] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print GST Bill</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
