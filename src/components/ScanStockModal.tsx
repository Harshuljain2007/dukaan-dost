import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  ImageUp,
  Layers,
  Loader2,
  Minus,
  Plus,
  ScanBarcode,
  Sparkles,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  addDaysIso,
  formatShortDate,
  getTodayIso,
  lookupShelfLife,
} from '../data/shelfLife';
import { defaultGstRate, effectiveCostPrice } from '../lib/analytics';
import { InventoryItem, ItemCategory, normalizeCategory } from '../types/shop';
import { ProductBadge } from './ProductBadge';
import { MagneticButton } from './MotionPrimitives';

interface ScanStockModalProps {
  open: boolean;
  onClose: () => void;
  /** Optional initial barcode passed in (e.g. from Add Modal barcode field) */
  initialBarcode?: string;
}

interface ScannedDraft {
  id: string;
  matchedItemId?: string;
  barcode: string;
  name: string;
  localName: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  unitPrice: number;
  costPrice: number;
  gstRate: number;
  explicitExpiryIso: string;
  note?: string;
}

interface KnownIndianBarcode {
  barcode: string;
  name: string;
  localName: string;
  category: ItemCategory;
  unit: string;
  unitPrice: number;
  gstRate: number;
}

const INDIAN_BARCODE_CATALOG: KnownIndianBarcode[] = [
  {
    barcode: '8901262010012',
    name: 'Amul Taaza Milk',
    localName: 'दूध / doodh',
    category: 'dairy',
    unit: 'pkts',
    unitPrice: 28,
    gstRate: 0,
  },
  {
    barcode: '8901262150145',
    name: 'Amul Masti Dahi',
    localName: 'दही / dahi',
    category: 'dairy',
    unit: 'cups',
    unitPrice: 35,
    gstRate: 5,
  },
  {
    barcode: '8901058851489',
    name: 'Maggi 2-Minute Noodles',
    localName: 'मैगी / maggi',
    category: 'packaged',
    unit: 'pkts',
    unitPrice: 14,
    gstRate: 12,
  },
  {
    barcode: '8901719110016',
    name: 'Parle-G Gold Biscuits',
    localName: 'बिस्कुट / parle-g',
    category: 'packaged',
    unit: 'pkts',
    unitPrice: 10,
    gstRate: 18,
  },
  {
    barcode: '8904043901015',
    name: 'Tata Iodized Salt (1kg)',
    localName: 'नमक / namak',
    category: 'staples',
    unit: 'pkts',
    unitPrice: 28,
    gstRate: 0,
  },
  {
    barcode: '8901725121112',
    name: 'Aashirvaad Shudh Atta (5kg)',
    localName: 'आटा / atta',
    category: 'staples',
    unit: 'bags',
    unitPrice: 245,
    gstRate: 5,
  },
  {
    barcode: '8906009560110',
    name: 'Harvest Gold Bread',
    localName: 'ब्रेड / bread',
    category: 'bakery',
    unit: 'loaves',
    unitPrice: 45,
    gstRate: 0,
  },
  {
    barcode: '8901030865213',
    name: 'Brooke Bond Red Label Tea',
    localName: 'चाय पत्ती / chai',
    category: 'beverages',
    unit: 'boxes',
    unitPrice: 150,
    gstRate: 5,
  },
];

function playScanBeep(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1480, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  } catch {
    // Ignore audio context restrictions
  }
}

export const ScanStockModal: React.FC<ScanStockModalProps> = ({
  open,
  onClose,
  initialBarcode = '',
}) => {
  const { items, language, addOrRestockItem, showToast } = useShop();

  const [mode, setMode] = useState<'camera' | 'photo'>('camera');
  const [soundOn, setSoundOn] = useState(true);
  const [manualCode, setManualCode] = useState(initialBarcode);
  const [cameraStatus, setCameraStatus] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  // Active editable draft currently on screen
  const [activeDraft, setActiveDraft] = useState<ScannedDraft | null>(null);
  // Multi-scan delivery queue for rapid batch restocking
  const [queue, setQueue] = useState<ScannedDraft[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });

  const activeItems = useMemo(() => items.filter((it) => it.status === 'active'), [items]);

  const buildDraftFromBarcode = useCallback(
    (rawCode: string): ScannedDraft => {
      const code = rawCode.trim();
      const existing: InventoryItem | undefined = activeItems.find(
        (it) => it.barcode && it.barcode.toLowerCase() === code.toLowerCase()
      );
      if (existing) {
        const shelf = lookupShelfLife(existing.name, existing.localName, existing.category);
        return {
          id: `scan_${Date.now().toString(36)}`,
          matchedItemId: existing.id,
          barcode: code,
          name: existing.name,
          localName: existing.localName,
          category: existing.category,
          quantity: 10,
          unit: existing.unit,
          unitPrice: existing.unitPrice,
          costPrice: existing.costPrice || Math.max(1, Math.round(existing.unitPrice * 0.84)),
          gstRate: existing.gstRate ?? defaultGstRate(existing.category),
          explicitExpiryIso: addDaysIso(getTodayIso(0), shelf.shelfLifeDays),
          note:
            language === 'hi'
              ? `मौजूदा स्टॉक मिला (${existing.quantity} ${existing.unit} पहले से हैं)`
              : `Matched existing SKU (${existing.quantity} ${existing.unit} currently in stock)`,
        };
      }

      const preset = INDIAN_BARCODE_CATALOG.find((p) => p.barcode === code);
      if (preset) {
        const shelf = lookupShelfLife(preset.name, preset.localName, preset.category);
        return {
          id: `scan_${Date.now().toString(36)}`,
          barcode: code,
          name: preset.name,
          localName: preset.localName,
          category: preset.category,
          quantity: 10,
          unit: preset.unit,
          unitPrice: preset.unitPrice,
          costPrice: Math.max(1, Math.round(preset.unitPrice * 0.84)),
          gstRate: preset.gstRate,
          explicitExpiryIso: addDaysIso(getTodayIso(0), shelf.shelfLifeDays),
          note:
            language === 'hi'
              ? 'भारतीय प्रोडक्ट बारकोड से ऑटो-फ़िल हुआ — जांच कर सेव करें'
              : 'Auto-filled from Indian retail barcode catalog — verify & save',
        };
      }

      return {
        id: `scan_${Date.now().toString(36)}`,
        barcode: code,
        name: '',
        localName: '',
        category: 'packaged',
        quantity: 10,
        unit: 'pkts',
        unitPrice: 40,
        costPrice: 34,
        gstRate: 12,
        explicitExpiryIso: '',
        note:
          language === 'hi'
            ? 'नया बारकोड स्कैन हुआ — नाम, मात्रा और MRP भरें'
            : 'New barcode captured — enter product name, quantity & MRP',
      };
    },
    [activeItems, language]
  );

  const handleDetectedBarcode = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      const now = Date.now();
      if (lastScannedRef.current.code === code && now - lastScannedRef.current.ts < 1800) {
        return;
      }
      lastScannedRef.current = { code, ts: now };
      playScanBeep(soundOn);
      setScanError(null);
      setManualCode(code);

      // If already in the active draft with the same barcode, bump qty by +1 for fast multi-tap scanning
      setActiveDraft((prev) => {
        if (prev && prev.barcode === code) {
          return { ...prev, quantity: prev.quantity + 1 };
        }
        return buildDraftFromBarcode(code);
      });
    },
    [buildDraftFromBarcode, soundOn]
  );

  // Reset state cleanly when modal opens/closes
  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraReady(false);
      setScanError(null);
      return;
    }
    if (initialBarcode.trim()) {
      setManualCode(initialBarcode.trim());
      setActiveDraft(buildDraftFromBarcode(initialBarcode.trim()));
    } else {
      setActiveDraft(null);
      setManualCode('');
    }
    setQueue([]);
  }, [open, initialBarcode, buildDraftFromBarcode]);

  // Camera + native BarcodeDetector loop when modal is open in camera mode
  useEffect(() => {
    if (!open || mode !== 'camera') {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraReady(false);
      return;
    }

    let cancelled = false;
    let rafId = 0;

    const startCamera = async () => {
      setCameraStatus(
        language === 'hi' ? 'कैमरा शुरू हो रहा है…' : 'Starting rear camera…'
      );
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraReady(false);
          setCameraStatus(
            language === 'hi'
              ? 'इस ब्राउज़र में लाइव कैमरा उपलब्ध नहीं है — नीचे बारकोड स्कैनर/टाइप या फोटो अपलोड उपयोग करें।'
              : 'Live camera unavailable here — use a USB/Bluetooth scanner, quick barcode tap, or Pack Photo Scan.'
          );
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats: string[] }) => {
              detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setCameraStatus(
            language === 'hi'
              ? 'कैमरा तैयार है — पैकेट दिखाएं और "फ्रेम AI से स्कैन करें" दबाएं।'
              : 'Camera live — point at product or barcode and tap "Snap & AI Read Frame".'
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'],
        });
        setCameraStatus(
          language === 'hi'
            ? 'लाइव बारकोड स्कैनर सक्रिय — पैकेट का बारकोड सामने लाएं'
            : 'Live barcode scanner active — align EAN/UPC barcode inside frame'
        );

        const scanLoop = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const detected = await detector.detect(videoRef.current);
              if (detected.length > 0 && detected[0].rawValue) {
                handleDetectedBarcode(detected[0].rawValue);
              }
            }
          } catch {
            // Keep scanning smoothly
          }
          rafId = requestAnimationFrame(scanLoop);
        };
        rafId = requestAnimationFrame(scanLoop);
      } catch {
        setCameraReady(false);
        setCameraStatus(
          language === 'hi'
            ? 'कैमरा अनुमति नहीं मिली — नीचे किसी प्रोडक्ट बारकोड पर टैप करें या फोटो अपलोड करें।'
            : 'Camera permission blocked — tap a quick barcode below, enter manually, or switch to Photo Scan.'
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
  }, [open, mode, language, handleDetectedBarcode]);

  const scanImageWithAI = async (base64: string, mimeType: string) => {
    setIsScanningPhoto(true);
    setScanError(null);
    try {
      const res = await fetch('/api/scan-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          todayIso: getTodayIso(0),
          existingItems: activeItems.slice(0, 40).map((it) => ({
            name: it.name,
            barcode: it.barcode || '',
            unit: it.unit,
            unitPrice: it.unitPrice,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not analyze product photo.');
      }

      if (!data.detected && !data.name && !data.barcode) {
        setScanError(
          language === 'hi'
            ? 'फोटो में कोई साफ प्रोडक्ट या बारकोड नहीं दिखा। कृपया रोशनी में दोबारा स्कैन करें।'
            : 'No clear product label or barcode detected. Try a clearer well-lit photo.'
        );
        return;
      }

      playScanBeep(soundOn);
      const scannedBarcode = String(data.barcode || '').trim();
      const matched = activeItems.find(
        (it) =>
          (scannedBarcode && it.barcode && it.barcode === scannedBarcode) ||
          (data.name && it.name.toLowerCase() === String(data.name).toLowerCase())
      );

      const cat = normalizeCategory(data.category || matched?.category || 'packaged');
      const shelf = lookupShelfLife(String(data.name || matched?.name || ''), String(data.localName || ''), cat);
      const resolvedMrp =
        Number(data.unitPrice) > 0
          ? Math.round(Number(data.unitPrice))
          : matched?.unitPrice || shelf.unitPrice;
      const validExpiry =
        typeof data.explicitExpiryIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.explicitExpiryIso)
          ? data.explicitExpiryIso
          : addDaysIso(getTodayIso(0), shelf.shelfLifeDays);

      setManualCode(scannedBarcode || matched?.barcode || '');
      setActiveDraft({
        id: `scan_${Date.now().toString(36)}`,
        matchedItemId: matched?.id,
        barcode: scannedBarcode || matched?.barcode || '',
        name: String(data.name || matched?.name || ''),
        localName: String(data.localName || matched?.localName || shelf.localName),
        category: matched?.category || cat,
        quantity: 10,
        unit: String(data.unit || matched?.unit || shelf.unit),
        unitPrice: resolvedMrp,
        costPrice: matched?.costPrice || Math.max(1, Math.round(resolvedMrp * 0.84)),
        gstRate: [0, 5, 12, 18].includes(Number(data.gstRate))
          ? Number(data.gstRate)
          : matched?.gstRate ?? defaultGstRate(cat),
        explicitExpiryIso: validExpiry,
        note: language === 'hi' ? data.confidenceNoteHi : data.confidenceNoteEn,
      });
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Scan failed. Please try again.');
    } finally {
      setIsScanningPhoto(false);
    }
  };

  const handleCaptureCameraFrame = () => {
    if (!videoRef.current || !cameraReady) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const maxW = 960;
    const scale = Math.min(1, maxW / Math.max(1, video.videoWidth));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    const base64 = dataUrl.split(',')[1] || '';
    if (base64.length > 32) {
      void scanImageWithAI(base64, 'image/jpeg');
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setScanError('Please upload a JPG, PNG, or WebP photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] || '';
      if (base64.length > 32) {
        void scanImageWithAI(base64, file.type);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddDraftToQueue = () => {
    if (!activeDraft || !activeDraft.name.trim()) {
      setScanError(
        language === 'hi' ? 'कृपया प्रोडक्ट का नाम दर्ज करें।' : 'Please enter a product name before queueing.'
      );
      return;
    }
    setQueue((prev) => {
      const existingIdx = prev.findIndex(
        (q) =>
          (activeDraft.barcode && q.barcode === activeDraft.barcode) ||
          q.name.toLowerCase() === activeDraft.name.trim().toLowerCase()
      );
      if (existingIdx >= 0) {
        return prev.map((q, idx) =>
          idx === existingIdx ? { ...q, quantity: q.quantity + activeDraft.quantity } : q
        );
      }
      return [{ ...activeDraft, name: activeDraft.name.trim() }, ...prev];
    });
    setActiveDraft(null);
    setManualCode('');
    setScanError(null);
    showToast(
      language === 'hi'
        ? `${activeDraft.name} (+${activeDraft.quantity}) स्कैन कतार में जुड़ा`
        : `Queued +${activeDraft.quantity} ${activeDraft.name}`
    );
    barcodeInputRef.current?.focus();
  };

  const handleCommitSingleDraft = async () => {
    if (!activeDraft || !activeDraft.name.trim() || savingAll) return;
    setSavingAll(true);
    try {
      const matchedBefore = activeDraft.matchedItemId
        ? activeItems.find((i) => i.id === activeDraft.matchedItemId)
        : undefined;
      const prevCost = matchedBefore ? effectiveCostPrice(matchedBefore) : 0;
      const willTriggerHikeToast = Boolean(matchedBefore && activeDraft.costPrice > prevCost);

      const added = await addOrRestockItem({
        name: activeDraft.name.trim(),
        localName: activeDraft.localName.trim() || undefined,
        category: activeDraft.category,
        quantity: Math.max(1, Math.round(activeDraft.quantity)),
        unit: activeDraft.unit.trim() || 'pkts',
        unitPrice: Math.max(1, Math.round(activeDraft.unitPrice)),
        costPrice: Math.max(1, Math.round(activeDraft.costPrice)),
        gstRate: activeDraft.gstRate,
        barcode: activeDraft.barcode.trim() || undefined,
        explicitExpiryIso: activeDraft.explicitExpiryIso || undefined,
        source: 'bill_ocr',
      });
      if (!willTriggerHikeToast) {
        showToast(
          language === 'hi'
            ? `स्कैन से स्टॉक जुड़ा: +${activeDraft.quantity} ${added.name} (Exp ${formatShortDate(added.expiryDateIso)})`
            : `Added +${activeDraft.quantity} ${added.name} via scan (FEFO Exp ${formatShortDate(added.expiryDateIso)})`
        );
      }
      setActiveDraft(null);
      setManualCode('');
      if (queue.length === 0) {
        onClose();
      }
    } finally {
      setSavingAll(false);
    }
  };

  const handleCommitQueue = async () => {
    const entriesToSave = [...queue];
    if (activeDraft && activeDraft.name.trim()) {
      entriesToSave.unshift(activeDraft);
    }
    if (entriesToSave.length === 0 || savingAll) return;

    setSavingAll(true);
    try {
      for (const entry of entriesToSave) {
        await addOrRestockItem({
          name: entry.name.trim(),
          localName: entry.localName.trim() || undefined,
          category: entry.category,
          quantity: Math.max(1, Math.round(entry.quantity)),
          unit: entry.unit.trim() || 'pkts',
          unitPrice: Math.max(1, Math.round(entry.unitPrice)),
          costPrice: Math.max(1, Math.round(entry.costPrice)),
          gstRate: entry.gstRate,
          barcode: entry.barcode.trim() || undefined,
          explicitExpiryIso: entry.explicitExpiryIso || undefined,
          source: 'bill_ocr',
        });
      }
      const totalUnits = entriesToSave.reduce((s, e) => s + e.quantity, 0);
      showToast(
        language === 'hi'
          ? `${entriesToSave.length} आइटम (${totalUnits} यूनिट) FEFO स्टॉक में जुड़े!`
          : `Restocked ${entriesToSave.length} scanned items (${totalUnits} units) into FEFO ledger!`
      );
      setQueue([]);
      setActiveDraft(null);
      onClose();
    } finally {
      setSavingAll(false);
    }
  };

  const quickBarcodes = useMemo(() => {
    const existingWithCodes = activeItems
      .filter((it) => it.barcode)
      .slice(0, 5)
      .map((it) => ({ barcode: it.barcode!, label: it.name, inShop: true }));
    const existingSet = new Set(existingWithCodes.map((e) => e.barcode));
    const extras = INDIAN_BARCODE_CATALOG.filter((p) => !existingSet.has(p.barcode))
      .slice(0, Math.max(0, 6 - existingWithCodes.length))
      .map((p) => ({ barcode: p.barcode, label: p.name, inShop: false }));
    return [...existingWithCodes, ...extras];
  }, [activeItems]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] dark:border-[#262B33] bg-white dark:bg-[#15181C] shadow-2xl"
          >
            {/* Header */}
            <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#23272E] bg-white/95 dark:bg-[#15181C]/95 backdrop-blur-sm px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0097B2]/15 text-[#0097B2] dark:text-[#1DD3B0]">
                  <ScanBarcode className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#111418] dark:text-white truncate">
                    {language === 'hi' ? 'स्कैन कर स्टॉक जोड़ें' : 'Scan to Add Stock'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#8E96A4] truncate">
                    {language === 'hi'
                      ? 'लाइव बारकोड · USB स्कैनर · पैकेट फोटो AI रीडर'
                      : 'Live barcode · USB/Bluetooth wedge · AI pack & expiry reader'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSoundOn((s) => !s)}
                  aria-label={soundOn ? 'Mute scanner beep' : 'Enable scanner beep'}
                  title={soundOn ? 'Beep On' : 'Beep Muted'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#282E38] bg-[#F8FAFC] dark:bg-[#1C2128] text-[#64748B] dark:text-[#9AA3B2] hover:text-[#0097B2] cursor-pointer"
                >
                  {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close scanner"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F1F5F9] dark:bg-[#1E222A] text-[#64748B] hover:text-[#111418] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#252A33] bg-[#F8FAFC] dark:bg-[#111417] p-1">
                <button
                  type="button"
                  onClick={() => setMode('camera')}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'camera'
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#64748B] dark:text-[#9AA3B2] hover:text-[#111418] dark:hover:text-white'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{language === 'hi' ? 'लाइव कैमरा / बारकोड' : 'Live Camera & Barcode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('photo')}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'photo'
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#64748B] dark:text-[#9AA3B2] hover:text-[#111418] dark:hover:text-white'
                  }`}
                >
                  <ImageUp className="h-3.5 w-3.5" />
                  <span>{language === 'hi' ? 'पैकेट फोटो स्कैन (AI)' : 'Pack Photo AI Scan'}</span>
                </button>
              </div>

              {/* Camera Viewfinder OR Photo Upload Zone */}
              {mode === 'camera' ? (
                <div className="space-y-3">
                  <div className="relative aspect-[16/9] max-h-56 w-full overflow-hidden rounded-xl border border-[#262B33] bg-[#0D0F10]">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                    {/* Viewfinder Corner Frame */}
                    <div className="pointer-events-none absolute inset-5 rounded-lg border border-white/25">
                      <span className="absolute -top-0.5 -left-0.5 h-5 w-5 border-t-2 border-l-2 border-[#1DD3B0] rounded-tl-md" />
                      <span className="absolute -top-0.5 -right-0.5 h-5 w-5 border-t-2 border-r-2 border-[#1DD3B0] rounded-tr-md" />
                      <span className="absolute -bottom-0.5 -left-0.5 h-5 w-5 border-b-2 border-l-2 border-[#1DD3B0] rounded-bl-md" />
                      <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 border-b-2 border-r-2 border-[#1DD3B0] rounded-br-md" />
                      {cameraReady && (
                        <motion.div
                          initial={{ y: 0 }}
                          animate={{ y: [6, 120, 6] }}
                          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                          className="mx-3 h-0.5 bg-gradient-to-r from-transparent via-[#1DD3B0] to-transparent opacity-85"
                        />
                      )}
                    </div>

                    {!cameraReady && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D0F10]/85 px-6 text-center">
                        <ScanBarcode className="h-8 w-8 text-[#0097B2]" />
                        <p className="mt-2 text-xs text-[#C4CBD6] max-w-sm">{cameraStatus}</p>
                      </div>
                    )}

                    {cameraReady && (
                      <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
                        <span className="rounded-md bg-black/70 px-2.5 py-1 text-[11px] text-[#E2E8F0] backdrop-blur-xs truncate">
                          {cameraStatus}
                        </span>
                        <button
                          type="button"
                          disabled={isScanningPhoto}
                          onClick={handleCaptureCameraFrame}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1DD3B0] px-3 py-1.5 text-xs font-bold text-[#0D0F10] hover:bg-[#18BA9B] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                        >
                          {isScanningPhoto ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>{language === 'hi' ? 'फ्रेम AI से पढ़ें' : 'Snap & AI Read'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Manual / Hardware USB Scanner Wedge Input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleDetectedBarcode(manualCode);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      ref={barcodeInputRef}
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      placeholder={
                        language === 'hi'
                          ? 'बारकोड स्कैन करें या EAN नंबर टाइप कर Enter दबाएं…'
                          : 'Scan with USB/Bluetooth gun or type EAN barcode & press Enter…'
                      }
                      className="flex-1 min-h-[42px] rounded-xl border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-3.5 font-mono text-xs text-[#111418] dark:text-white focus:outline-none focus:border-[#0097B2]"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] rounded-xl bg-[#0097B2] px-4 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer whitespace-nowrap"
                    >
                      {language === 'hi' ? 'खोजें' : 'Lookup'}
                    </button>
                  </form>

                  {/* Quick Tap-to-Scan Strip */}
                  <div>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#8E96A4] mb-2">
                      {language === 'hi'
                        ? 'त्वरित बारकोड टैप-टू-स्कैन (तुरंत टेस्ट या रीस्टॉक करें)'
                        : 'Quick barcode tap-to-scan (instant test or rapid restock)'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {quickBarcodes.map((qb) => (
                        <button
                          key={qb.barcode}
                          type="button"
                          onClick={() => handleDetectedBarcode(qb.barcode)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#282E38] bg-[#F8FAFC] dark:bg-[#1A1E24] px-2.5 py-1.5 text-xs text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] hover:text-[#0097B2] dark:hover:text-[#1DD3B0] transition-colors cursor-pointer"
                        >
                          <span className="truncate max-w-[130px]">{qb.label}</span>
                          <span className="font-mono text-[10px] text-[#64748B] dark:text-[#8E96A4]">
                            {qb.barcode.slice(-4)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#2E3540] bg-[#F8FAFC] dark:bg-[#111417] p-6 text-center space-y-3">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0097B2]/15 text-[#0097B2] dark:text-[#1DD3B0]">
                    {isScanningPhoto ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Camera className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#111418] dark:text-white">
                      {isScanningPhoto
                        ? language === 'hi'
                          ? 'AI पैकेट, MRP और एक्सपायरी पढ़ रहा है…'
                          : 'Reading product pack, barcode, MRP & expiry…'
                        : language === 'hi'
                          ? 'किसी भी पैकेट, बोतल या दवाई की फोटो लें'
                          : 'Capture or upload any product pack, bottle, or barcode label'}
                    </p>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-[#8E96A4]">
                      {language === 'hi'
                        ? 'AI नाम, बारकोड, प्रिंटेड MRP और एक्सपायरी तारीख ऑटो-फ़िल करेगा — सेव करने से पहले एडिट करें।'
                        : 'Extracts product name, printed EAN barcode, MRP (₹), and printed expiry date into an editable card.'}
                    </p>
                  </div>
                  <MagneticButton
                    type="button"
                    disabled={isScanningPhoto}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0097B2] px-5 py-2 text-xs font-semibold text-white hover:bg-[#00829A] disabled:opacity-50 cursor-pointer"
                  >
                    <ImageUp className="h-4 w-4" />
                    <span>{language === 'hi' ? 'फोटो चुनें / कैमरा खोलें' : 'Take Photo / Upload Image'}</span>
                  </MagneticButton>
                </div>
              )}

              {scanError && (
                <div className="rounded-xl border border-[#F04452]/40 bg-[#F04452]/10 px-3.5 py-2.5 text-xs font-medium text-[#F04452]">
                  {scanError}
                </div>
              )}

              {/* Editable Confirmation Card for Active Scanned Item */}
              {activeDraft && (
                <div className="rounded-xl border border-[#0097B2]/45 bg-[#F8FAFC] dark:bg-[#111417] p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductBadge
                        name={activeDraft.name || 'New Item'}
                        category={activeDraft.category}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0097B2] dark:text-[#1DD3B0]">
                          {activeDraft.matchedItemId
                            ? language === 'hi'
                              ? 'मौजूदा आइटम — नया FEFO बैच जोड़ें'
                              : 'Existing Stock Match — Add Fresh FEFO Batch'
                            : language === 'hi'
                              ? 'नया आइटम — जांच कर सेव करें'
                              : 'New Product Scanned — Review & Save'}
                        </p>
                        {activeDraft.note && (
                          <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8E96A4]">
                            {activeDraft.note}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveDraft(null)}
                      aria-label="Discard scanned draft"
                      className="text-[#64748B] hover:text-[#F04452] p-1 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Quick Quantity Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#E2E8F0] dark:border-[#23272E] py-3">
                    <span className="text-xs font-semibold text-[#475569] dark:text-[#B6C0CE]">
                      {language === 'hi' ? 'मात्रा जोड़ें (Add Qty)' : 'Quantity to Add'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 5, 10, 20, 50].map((presetQty) => (
                        <button
                          key={presetQty}
                          type="button"
                          onClick={() =>
                            setActiveDraft((d) => (d ? { ...d, quantity: presetQty } : d))
                          }
                          className={`h-8 rounded-lg px-2.5 font-mono text-xs font-bold transition-colors cursor-pointer ${
                            activeDraft.quantity === presetQty
                              ? 'bg-[#0097B2] text-white'
                              : 'border border-[#CBD5E1] dark:border-[#2B313B] bg-white dark:bg-[#191D23] text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2]'
                          }`}
                        >
                          +{presetQty}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1">
                        {language === 'hi' ? 'सामान का नाम' : 'Product Name'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={activeDraft.name}
                        onChange={(e) =>
                          setActiveDraft((d) => (d ? { ...d, name: e.target.value } : d))
                        }
                        placeholder="e.g. Amul Taaza Milk, Maggi Noodles"
                        className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 text-sm text-[#111418] dark:text-white focus:outline-none focus:border-[#0097B2]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1">
                        {language === 'hi' ? 'मात्रा और यूनिट' : 'Quantity & Unit'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={activeDraft.quantity}
                          onChange={(e) =>
                            setActiveDraft((d) =>
                              d ? { ...d, quantity: Math.max(1, Number(e.target.value) || 1) } : d
                            )
                          }
                          className="w-24 min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 font-mono text-sm text-[#111418] dark:text-white"
                        />
                        <input
                          type="text"
                          maxLength={24}
                          value={activeDraft.unit}
                          onChange={(e) =>
                            setActiveDraft((d) => (d ? { ...d, unit: e.target.value } : d))
                          }
                          className="flex-1 min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 text-sm text-[#111418] dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1">
                        {language === 'hi'
                          ? 'खरीद मूल्य (Purchase ₹) / बिक्री MRP (₹)'
                          : 'Purchase Price (₹) / Selling MRP (₹)'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={1}
                          max={99999}
                          value={activeDraft.costPrice}
                          onChange={(e) =>
                            setActiveDraft((d) =>
                              d ? { ...d, costPrice: Math.max(1, Number(e.target.value) || 1) } : d
                            )
                          }
                          aria-label="Purchase price in Rupees"
                          placeholder="Purchase ₹"
                          className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 font-mono text-sm text-[#111418] dark:text-white"
                        />
                        <input
                          type="number"
                          min={1}
                          max={99999}
                          value={activeDraft.unitPrice}
                          onChange={(e) =>
                            setActiveDraft((d) =>
                              d ? { ...d, unitPrice: Math.max(1, Number(e.target.value) || 1) } : d
                            )
                          }
                          aria-label="Selling MRP in Rupees"
                          placeholder="MRP ₹"
                          className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 font-mono text-sm text-[#111418] dark:text-white"
                        />
                      </div>
                    </div>

                    {(() => {
                      const matchedExisting = activeDraft.matchedItemId
                        ? activeItems.find((i) => i.id === activeDraft.matchedItemId)
                        : undefined;
                      if (!matchedExisting) return null;
                      const prevCost = effectiveCostPrice(matchedExisting);
                      if (activeDraft.costPrice <= prevCost) return null;
                      const diff = +(activeDraft.costPrice - prevCost).toFixed(2);
                      const pct = Math.round((diff / prevCost) * 100);
                      return (
                        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F04452]/40 bg-[#F04452]/10 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2 font-semibold text-[#F04452]">
                            <TrendingUp className="h-4 w-4 shrink-0" />
                            <span>
                              {language === 'hi'
                                ? `खरीद कीमत बढ़ी! ₹${prevCost} → ₹${activeDraft.costPrice} (+₹${diff} / +${pct}%)`
                                : `Purchase Price Hike! ₹${prevCost} → ₹${activeDraft.costPrice} (+₹${diff} / +${pct}%)`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveDraft((d) =>
                                d
                                  ? { ...d, unitPrice: Math.ceil(matchedExisting.unitPrice + diff) }
                                  : d
                              )
                            }
                            className="rounded-md bg-[#F04452] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90 cursor-pointer whitespace-nowrap"
                          >
                            {language === 'hi' ? `MRP +₹${diff} करें` : `Match MRP +₹${diff}`}
                          </button>
                        </div>
                      );
                    })()}

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1">
                        {language === 'hi' ? 'कैटेगरी व GST' : 'Category & GST'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={activeDraft.category}
                          onChange={(e) =>
                            setActiveDraft((d) =>
                              d ? { ...d, category: e.target.value as ItemCategory } : d
                            )
                          }
                          className="min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-2.5 text-xs text-[#111418] dark:text-white"
                        >
                          <option value="dairy">Dairy</option>
                          <option value="bakery">Bakery</option>
                          <option value="packaged">Packaged</option>
                          <option value="staples">Staples</option>
                          <option value="beverages">Beverages</option>
                          <option value="medical">Medical</option>
                        </select>
                        <select
                          value={activeDraft.gstRate}
                          onChange={(e) =>
                            setActiveDraft((d) =>
                              d ? { ...d, gstRate: Number(e.target.value) } : d
                            )
                          }
                          className="min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-2.5 text-xs font-mono text-[#111418] dark:text-white"
                        >
                          <option value={0}>0% GST</option>
                          <option value={5}>5% GST</option>
                          <option value={12}>12% GST</option>
                          <option value={18}>18% GST</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1">
                        {language === 'hi' ? 'एक्सपायरी तारीख (FEFO)' : 'Batch Expiry Date (FEFO)'}
                      </label>
                      <input
                        type="date"
                        value={activeDraft.explicitExpiryIso}
                        onChange={(e) =>
                          setActiveDraft((d) =>
                            d ? { ...d, explicitExpiryIso: e.target.value } : d
                          )
                        }
                        className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 font-mono text-xs text-[#111418] dark:text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#475569] dark:text-[#A9B2C0] mb-1">
                        Barcode / EAN
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={activeDraft.barcode}
                        onChange={(e) =>
                          setActiveDraft((d) => (d ? { ...d, barcode: e.target.value } : d))
                        }
                        placeholder="8901262010012"
                        className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-white dark:bg-[#15181C] px-3 font-mono text-xs text-[#111418] dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleAddDraftToQueue}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#2D333E] bg-white dark:bg-[#1A1F26] px-4 text-xs font-semibold text-[#111418] dark:text-white hover:border-[#0097B2] cursor-pointer whitespace-nowrap"
                    >
                      <Layers className="h-3.5 w-3.5 text-[#0097B2]" />
                      <span>{language === 'hi' ? 'कतार में जोड़ें और अगला स्कैन करें' : 'Queue & Scan Next'}</span>
                    </button>
                    <MagneticButton
                      type="button"
                      disabled={savingAll || !activeDraft.name.trim()}
                      onClick={handleCommitSingleDraft}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0097B2] px-5 text-xs font-bold text-white hover:bg-[#00829A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {savingAll
                          ? 'Saving…'
                          : language === 'hi'
                            ? `+${activeDraft.quantity} स्टॉक में सेव करें`
                            : `Save +${activeDraft.quantity} to Stock`}
                      </span>
                    </MagneticButton>
                  </div>
                </div>
              )}

              {/* Multi-Scan Batch Queue Tray */}
              {queue.length > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#252A33] bg-[#F8FAFC] dark:bg-[#111417] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#111418] dark:text-white">
                      <Layers className="h-4 w-4 text-[#0097B2]" />
                      <span>
                        {language === 'hi'
                          ? `स्कैन बैच कतार (${queue.length} आइटम)`
                          : `Batch Scan Queue (${queue.length} items)`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQueue([])}
                      className="text-xs text-[#F04452] hover:underline cursor-pointer"
                    >
                      {language === 'hi' ? 'सब हटाएं' : 'Clear Queue'}
                    </button>
                  </div>

                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {queue.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] px-3 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#111418] dark:text-white truncate">
                            {entry.name}
                          </p>
                          <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8E96A4] tabular-nums">
                            ₹{entry.unitPrice} · {entry.barcode ? `EAN ${entry.barcode.slice(-4)} · ` : ''}
                            {entry.explicitExpiryIso ? `Exp ${formatShortDate(entry.explicitExpiryIso)}` : 'Auto Exp'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setQueue((prev) =>
                                prev.map((q) =>
                                  q.id === entry.id
                                    ? { ...q, quantity: Math.max(1, q.quantity - 1) }
                                    : q
                                )
                              )
                            }
                            className="h-7 w-7 rounded-md border border-[#CBD5E1] dark:border-[#2B313B] flex items-center justify-center text-[#111418] dark:text-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs font-bold tabular-nums text-[#111418] dark:text-white">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQueue((prev) =>
                                prev.map((q) =>
                                  q.id === entry.id ? { ...q, quantity: q.quantity + 1 } : q
                                )
                              )
                            }
                            className="h-7 w-7 rounded-md bg-[#0097B2]/15 flex items-center justify-center text-[#0097B2] dark:text-[#1DD3B0] cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setQueue((prev) => prev.filter((q) => q.id !== entry.id))}
                            aria-label={`Remove ${entry.name} from queue`}
                            className="p-1 text-[#64748B] hover:text-[#F04452] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <MagneticButton
                    type="button"
                    disabled={savingAll}
                    onClick={handleCommitQueue}
                    className="w-full min-h-[42px] rounded-xl bg-[#1DD3B0] py-2.5 text-xs font-bold text-[#0D0F10] hover:bg-[#17BE9E] disabled:opacity-50 cursor-pointer"
                  >
                    {savingAll
                      ? 'Saving Batch…'
                      : language === 'hi'
                        ? `सभी ${queue.length + (activeDraft?.name.trim() ? 1 : 0)} स्कैन आइटम स्टॉक में जोड़ें`
                        : `Commit All ${queue.length + (activeDraft?.name.trim() ? 1 : 0)} Scanned Items to Stock`}
                  </MagneticButton>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
