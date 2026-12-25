import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  FileImage,
  Loader2,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { AnimatedTooltip, MagneticButton, TiltCard } from './MotionPrimitives';
import sampleBillImg from '../assets/images/feature_bill_scan_inr_1797007632791.jpg';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const QUICK_PROMPTS = [
  { label: '10 packet maggie add karo', hint: 'Purchase · Editable confirmation card' },
  { label: '2 Amul dahi aur 1 bread bika', hint: 'FEFO sale deduction draft' },
  { label: 'Kaunsa saman expire hone wala hai?', hint: 'Live 3/7/15d expiry check' },
  { label: 'Ramesh ji ka udhaar kitna hai?', hint: 'Live customer Udhaar query' },
  { label: 'Ramesh 250 udhaar likh do', hint: 'Udhaar credit confirmation card' },
];

export const VoiceChatView: React.FC = () => {
  const {
    messages,
    language,
    pendingVoiceActions,
    updatePendingVoiceAction,
    removePendingVoiceAction,
    clearPendingVoiceActions,
    commitPendingVoiceActions,
    processVoiceOrTextEntry,
    processSupplierBillImage,
    setActiveTab,
  } = useShop();

  const copy = t(language);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechLang, setSpeechLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isScanningBill, setIsScanningBill] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const latestSpokenRef = useRef<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSubmitting, isScanningBill]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleSend = async (textOverride?: string, mode: 'voice' | 'text' = 'text') => {
    const payload = (textOverride ?? inputText).trim();
    if (!payload || isSubmitting) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setInputText('');
    latestSpokenRef.current = '';
    setSpeechError(null);
    setIsSubmitting(true);
    try {
      await processVoiceOrTextEntry(payload, mode);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleVoiceRecording = () => {
    setSpeechError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setSpeechError(
        language === 'hi'
          ? 'इस ब्राउज़र में वॉइस रिकॉर्डिंग उपलब्ध नहीं है — कृपया नीचे टाइप करें या सैंपल बटन दबाएं।'
          : 'Live microphone dictation is unavailable in this browser. Type your Hinglish note below or tap a sample command.'
      );
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = speechLang;
      recognition.continuous = false;
      recognition.interimResults = true;

      let finalTranscript = '';
      latestSpokenRef.current = '';

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += piece;
          } else {
            interim += piece;
          }
        }
        const combined = (finalTranscript + interim).trim();
        latestSpokenRef.current = combined;
        setInputText(combined);
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        if (ev.error !== 'aborted') {
          setSpeechError(
            language === 'hi'
              ? `माइक त्रुटि (${ev.error})। कृपया टाइप करें या दोबारा कोशिश करें।`
              : `Microphone issue (${ev.error}). Check mic permission or type below.`
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const spoken = latestSpokenRef.current.trim();
        if (spoken) {
          void handleSend(spoken, 'voice');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setSpeechError('Could not start microphone recognition.');
    }
  };

  const handleBillFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      setSpeechError('Please select a JPG, PNG, or WebP bill image.');
      return;
    }

    setIsScanningBill(true);
    setSpeechError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(',')[1] || '';
      const mimeType =
        file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg';

      await processSupplierBillImage(base64, mimeType, `Uploaded supplier bill: ${file.name}`);
    } catch {
      setSpeechError('Could not process the selected image.');
    } finally {
      setIsScanningBill(false);
    }
  };

  const handleTrySampleBill = async () => {
    if (isScanningBill) return;
    setIsScanningBill(true);
    setSpeechError(null);
    try {
      const response = await fetch(sampleBillImg);
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to load sample bill.'));
        reader.readAsDataURL(blob);
      });
      const base64 = dataUrl.split(',')[1] || '';
      await processSupplierBillImage(
        base64,
        'image/jpeg',
        'Shree Balaji Wholesale Mart bill (Amul Butter, Harvest Bread, Maggi, Amul Dahi — ₹5,580)'
      );
    } catch {
      setSpeechError('Could not load the sample wholesale bill.');
    } finally {
      setIsScanningBill(false);
    }
  };

  return (
    <div className="pb-24 md:pb-12">
      <WorkspaceToolbar
        breadcrumb={language === 'hi' ? 'वॉइस व बिल' : 'Voice & Bill Entry'}
        title={language === 'hi' ? 'हिंदी वॉइस व बिल स्कैनर' : 'Voice & Supplier Bill Entry'}
        subtitle={
          language === 'hi'
            ? 'हिंदी/हिंग्लिश में बोलें या होलसेल बिल की फोटो भेजें — ऑटो एक्सपायरी व ₹ हिसाब'
            : 'Speak Hindi/Hinglish deliveries or scan wholesale ₹ bills for automatic expiry assignment'
        }
        showSearch={false}
      />

      <div className="mx-auto max-w-[1380px] px-4 pt-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Obsidian Voice & Bill Chat Panel (8 cols) */}
          <section className="lg:col-span-8 flex flex-col rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] overflow-hidden min-h-[540px] max-h-[74vh]">
            <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#23272E] px-5 py-3.5 bg-[#F8FAFC] dark:bg-[#191D23]">
              <div>
                <h2 className="font-display text-base font-bold text-[#111418] dark:text-white">
                  {language === 'hi' ? 'वॉइस व बिल असिस्टेंट' : 'Dukaan Dost Assistant'}
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#8E96A4]">
                  {language === 'hi'
                    ? 'सभी तरह की दुकानों और सामान के लिए स्मार्ट ट्रैकिंग चालू'
                    : 'Smart tracking enabled for any type of shop & product'}
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg bg-[#E2E8F0] dark:bg-[#111418] p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSpeechLang('hi-IN')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    speechLang === 'hi-IN'
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#64748B] dark:text-[#8E96A4]'
                  }`}
                >
                  हिन्दी (hi-IN)
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechLang('en-IN')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    speechLang === 'en-IN'
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#64748B] dark:text-[#8E96A4]'
                  }`}
                >
                  EN-IN
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4 bg-[#F4F6F8] dark:bg-[#0F1215]">
              <AnimatePresence initial={false}>
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#0097B2] text-white rounded-br-xs shadow-xs'
                            : 'border border-[#E2E8F0] dark:border-[#252A33] bg-white dark:bg-[#171B20] text-[#111418] dark:text-[#F3F5F7] rounded-bl-xs'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[11px] opacity-75 mb-1">
                          <span>
                            {isUser
                              ? msg.inputMode === 'bill_photo'
                                ? 'Bill Photo'
                                : msg.inputMode === 'voice'
                                  ? 'Voice Note'
                                  : 'You'
                              : 'Dukaan Dost'}
                          </span>
                          {msg.localTime && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{msg.localTime}</span>
                            </>
                          )}
                        </div>

                        <p className="whitespace-pre-wrap">{msg.text}</p>

                        {msg.summaryNote && (
                          <p
                            className={`mt-2 pt-2 border-t text-xs font-mono ${
                              isUser
                                ? 'border-white/20 text-[#C8EA60]'
                                : 'border-[#E2E8F0] dark:border-[#262B34] text-[#0097B2] dark:text-[#1DD3B0] font-semibold'
                            }`}
                          >
                            {msg.summaryNote}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {(isSubmitting || isScanningBill) && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#262B34] bg-white dark:bg-[#171B20] px-4 py-2 text-xs font-semibold text-[#111418] dark:text-[#F3F5F7]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0097B2]" />
                    <span>
                      {isScanningBill
                        ? 'Reading items & ₹ totals from wholesale bill…'
                        : 'Parsing Hindi / Hinglish command into editable confirmation card…'}
                    </span>
                  </div>
                </div>
              )}

              {/* Editable Confirmation Cards before saving */}
              {pendingVoiceActions.length > 0 && (
                <div className="rounded-xl border border-[#0097B2]/45 bg-white dark:bg-[#151A20] p-4 shadow-lg space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#242B34] pb-2.5">
                    <div className="flex items-center gap-2">
                      <Edit3 className="h-4 w-4 text-[#1DD3B0]" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {language === 'hi'
                          ? `सेव करने से पहले जांचें व एडिट करें (${pendingVoiceActions.length})`
                          : `Review & Edit Before Saving (${pendingVoiceActions.length})`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={clearPendingVoiceActions}
                        className="rounded-lg border border-slate-200 dark:border-[#2C333D] px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:text-[#F04452] cursor-pointer"
                      >
                        {language === 'hi' ? 'रद्द करें' : 'Discard All'}
                      </button>
                      <button
                        type="button"
                        disabled={isCommitting}
                        onClick={async () => {
                          setIsCommitting(true);
                          try {
                            await commitPendingVoiceActions();
                          } finally {
                            setIsCommitting(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1DD3B0] px-3 py-1 text-[11px] font-bold text-[#0D0F10] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {isCommitting
                            ? 'Saving…'
                            : language === 'hi'
                              ? 'कन्फर्म व सेव करें'
                              : 'Confirm & Save'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {pendingVoiceActions.map((act) => {
                      const isUdhaar =
                        act.action === 'udhaar_credit' || act.action === 'udhaar_payment';
                      return (
                        <div
                          key={act.id}
                          className="rounded-xl border border-slate-200 dark:border-[#262D37] bg-slate-50/80 dark:bg-[#101419] p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <select
                              value={act.action}
                              onChange={(e) =>
                                updatePendingVoiceAction(act.id, {
                                  action: e.target.value as typeof act.action,
                                })
                              }
                              className="rounded-md border border-slate-200 dark:border-[#2E3540] bg-white dark:bg-[#171C22] px-2 py-1 text-[11px] font-bold text-[#0097B2] dark:text-[#1DD3B0]"
                            >
                              <option value="purchase">+ Restock / Purchase</option>
                              <option value="sale">- Sale (FEFO Deduct)</option>
                              <option value="udhaar_credit">+ Udhaar Credit</option>
                              <option value="udhaar_payment">- Udhaar Payment</option>
                            </select>
                            <span className="text-[10px] text-slate-500 dark:text-[#8E98A4] flex-1 truncate">
                              {act.confidenceNote}
                            </span>
                            <button
                              type="button"
                              onClick={() => removePendingVoiceAction(act.id)}
                              aria-label="Remove draft action"
                              className="text-slate-400 hover:text-[#F04452] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            <input
                              type="text"
                              value={isUdhaar ? act.customerName || act.name : act.name}
                              onChange={(e) =>
                                updatePendingVoiceAction(
                                  act.id,
                                  isUdhaar
                                    ? { customerName: e.target.value, name: e.target.value }
                                    : { name: e.target.value }
                                )
                              }
                              aria-label="Item or customer name"
                              className="col-span-2 rounded-lg border border-slate-200 dark:border-[#2B3138] bg-white dark:bg-[#15181C] px-2.5 py-1.5 font-semibold text-slate-900 dark:text-white"
                            />
                            {isUdhaar ? (
                              <input
                                type="number"
                                min={1}
                                value={act.amount || act.unitPrice || 0}
                                onChange={(e) =>
                                  updatePendingVoiceAction(act.id, {
                                    amount: Math.max(1, Number(e.target.value) || 1),
                                    unitPrice: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                placeholder="₹ Amount"
                                className="col-span-2 rounded-lg border border-slate-200 dark:border-[#2B3138] bg-white dark:bg-[#15181C] px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
                              />
                            ) : (
                              <>
                                <input
                                  type="number"
                                  min={1}
                                  value={act.quantity}
                                  onChange={(e) =>
                                    updatePendingVoiceAction(act.id, {
                                      quantity: Math.max(1, Number(e.target.value) || 1),
                                    })
                                  }
                                  aria-label="Quantity"
                                  className="rounded-lg border border-slate-200 dark:border-[#2B3138] bg-white dark:bg-[#15181C] px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={act.unitPrice}
                                  onChange={(e) =>
                                    updatePendingVoiceAction(act.id, {
                                      unitPrice: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  placeholder="₹ MRP"
                                  aria-label="Unit price in INR"
                                  className="rounded-lg border border-slate-200 dark:border-[#2B3138] bg-white dark:bg-[#15181C] px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            <div className="border-t border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-3.5 sm:p-4">
              {speechError && (
                <p className="mb-2.5 text-xs font-semibold text-[#F04452]">{speechError}</p>
              )}

              {isListening && (
                <div className="mb-3 flex items-center justify-between rounded-lg bg-[#0097B2]/12 border border-[#0097B2]/35 px-4 py-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0097B2] dark:text-[#1DD3B0]">
                    <Volume2 className="h-4 w-4" />
                    <span>{copy.listening}</span>
                  </div>
                  <div className="flex items-center gap-1 h-4">
                    {[0.3, 0.7, 1, 0.5, 0.8].map((h, i) => (
                      <motion.span
                        key={i}
                        animate={{ scaleY: [0.35, h, 0.35] }}
                        transition={{ repeat: Infinity, duration: 0.7, delay: i * 0.1 }}
                        className="w-1 h-full origin-bottom rounded-full bg-[#1DD3B0]"
                      />
                    ))}
                  </div>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend(inputText, isListening ? 'voice' : 'text');
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleBillFileSelected}
                  className="hidden"
                />

                <AnimatedTooltip label={copy.scanBill} side="top">
                  <MagneticButton
                    type="button"
                    disabled={isScanningBill}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={copy.scanBill}
                    className="group inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#1C2027] text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] hover:text-[#0097B2] transition-all cursor-pointer shrink-0"
                  >
                    <Camera className="h-5 w-5 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
                  </MagneticButton>
                </AnimatedTooltip>

                <AnimatedTooltip
                  label={isListening ? 'Stop voice recording' : 'Tap to speak Hindi / Hinglish'}
                  side="top"
                >
                  <MagneticButton
                    type="button"
                    onClick={toggleVoiceRecording}
                    aria-label={isListening ? 'Stop voice recording' : 'Start Hindi voice input'}
                    className={`group inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg transition-all cursor-pointer shrink-0 ${
                      isListening
                        ? 'bg-[#F04452] text-white shadow-[0_0_18px_rgba(240,68,82,0.45)]'
                        : 'bg-[#0097B2] text-white hover:bg-[#00829A] hover:shadow-[0_0_18px_rgba(0,151,178,0.42)]'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-5 w-5 animate-pulse" />
                    ) : (
                      <Mic className="h-5 w-5 transition-transform duration-200 group-hover:scale-110" />
                    )}
                  </MagneticButton>
                </AnimatedTooltip>

                <input
                  type="text"
                  maxLength={500}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={copy.voicePlaceholder}
                  className="flex-1 min-h-[42px] rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#111418] px-4 py-2 text-sm text-[#111418] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-[#6E7785] focus:outline-none focus:border-[#0097B2] focus:ring-2 focus:ring-[#0097B2]/20 transition-all"
                />

                <AnimatedTooltip label={copy.send} side="top">
                  <MagneticButton
                    type="submit"
                    disabled={!inputText.trim() || isSubmitting}
                    className="group inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#0097B2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_16px_rgba(0,151,178,0.4)] disabled:opacity-45 transition-all cursor-pointer shrink-0"
                  >
                    <Send className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    <span className="hidden sm:inline">{copy.send}</span>
                  </MagneticButton>
                </AnimatedTooltip>
              </form>
            </div>
          </section>

          {/* Right: Quick Commands & Bill Scanner (4 cols) */}
          <aside className="lg:col-span-4 space-y-5">
            <TiltCard
              maxTilt={3}
              glowColor="rgba(0, 151, 178, 0.16)"
              className="rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5"
            >
              <h3 className="font-display text-sm font-bold text-[#111418] dark:text-white">
                {language === 'hi' ? '1-टैप वॉइस उदाहरण' : 'One-Tap Hinglish Commands'}
              </h3>
              <p className="mt-1 text-xs text-[#64748B] dark:text-[#8E96A4]">
                {language === 'hi'
                  ? 'बिना माइक के तुरंत टेस्ट करें।'
                  : 'Test instant stock addition, sales deduction, and auto shelf-life expiry.'}
              </p>

              <div className="mt-3.5 space-y-2">
                {QUICK_PROMPTS.map((sample) => (
                  <motion.button
                    key={sample.label}
                    type="button"
                    disabled={isSubmitting}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                    onClick={() => handleSend(sample.label, 'voice')}
                    className="w-full text-left rounded-lg border border-[#E2E8F0] dark:border-[#262B34] bg-[#F8FAFC] dark:bg-[#1B1F26] px-3.5 py-2.5 hover:border-[#0097B2] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <p className="text-sm font-semibold text-[#111418] dark:text-white">
                      “{sample.label}”
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8E96A4]">{sample.hint}</p>
                  </motion.button>
                ))}
              </div>
            </TiltCard>

            <TiltCard
              maxTilt={3}
              glowColor="rgba(200, 234, 96, 0.14)"
              className="rounded-xl border border-[#E2E8F0] dark:border-[#23272E] bg-white dark:bg-[#15181C] p-5"
            >
              <h3 className="font-display text-sm font-bold text-[#111418] dark:text-white">
                {language === 'hi' ? 'सप्लायर बिल फोटो स्कैनर (₹)' : 'Supplier Bill Scanner (₹)'}
              </h3>
              <p className="mt-1 text-xs text-[#64748B] dark:text-[#8E96A4]">
                {language === 'hi'
                  ? 'होलसेल पर्ची की फोटो अपलोड करें या सैंपल बिल स्कैन करें।'
                  : 'Upload a wholesale bill or test with the sample Shree Balaji Mart ₹ invoice.'}
              </p>

              <div className="mt-3.5 overflow-hidden rounded-lg border border-[#E2E8F0] dark:border-[#262B34] bg-[#0D0F10]">
                <img
                  src={sampleBillImg}
                  alt="Sample Shree Balaji Wholesale Mart Indian Rupee delivery bill"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>

              <div className="mt-3.5 flex flex-col gap-2">
                <MagneticButton
                  type="button"
                  disabled={isScanningBill}
                  onClick={handleTrySampleBill}
                  className="w-full inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0097B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_16px_rgba(0,151,178,0.4)] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isScanningBill ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileImage className="h-4 w-4" />
                  )}
                  <span>{copy.trySampleBill}</span>
                </MagneticButton>

                <MagneticButton
                  type="button"
                  disabled={isScanningBill}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-[#2A303B] bg-[#F8FAFC] dark:bg-[#1B1F26] px-4 py-2 text-xs font-semibold text-[#111418] dark:text-[#E2E8F0] hover:border-[#0097B2] hover:text-[#0097B2] transition-all cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>{copy.scanBill}</span>
                </MagneticButton>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="mt-3.5 w-full text-center text-xs font-semibold text-[#0097B2] dark:text-[#1DD3B0] hover:underline cursor-pointer"
              >
                {language === 'hi'
                  ? 'स्टॉक ट्रैकिंग डैशबोर्ड देखें →'
                  : 'Back to Tracking Dashboard →'}
              </button>
            </TiltCard>
          </aside>
        </div>
      </div>
    </div>
  );
};
