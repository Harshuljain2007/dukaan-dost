import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  FileImage,
  Loader2,
  Mic,
  MicOff,
  Send,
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
  { label: '10 packet maggie add karo', hint: 'Clean name + qty 10' },
  { label: '15 Amul dahi, 10 bread aaye', hint: 'Purchase + auto expiry' },
  { label: '2 dahi aur 1 bread bika', hint: 'Instant sale log' },
  { label: '10 Parle-G, 6 Amul butter aaye', hint: 'Restock batch' },
];

export const VoiceChatView: React.FC = () => {
  const {
    messages,
    language,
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

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Dark Obsidian Chat Panel (8 cols) */}
          <section className="lg:col-span-8 flex flex-col rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] overflow-hidden min-h-[540px] max-h-[74vh]">
            <div className="flex items-center justify-between gap-4 border-b border-[#E5E7EB] dark:border-[#26292F] px-5 py-3.5 bg-[#F8F9FA] dark:bg-[#1C1F22]">
              <div>
                <h2 className="font-display text-base font-semibold text-[#14171A] dark:text-white">
                  {language === 'hi' ? 'वॉइस व बिल असिस्टेंट' : 'Dukaan Dost Assistant'}
                </h2>
                <p className="text-xs text-[#6B7280] dark:text-[#8E95A2]">
                  {language === 'hi'
                    ? '24+ किराना आइटम के लिए ऑटो एक्सपायरी चालू'
                    : 'Auto shelf-life expiry enabled for 24+ Indian retail items'}
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg bg-white dark:bg-[#121417] border border-[#D8DCE2] dark:border-[#2B2F36] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSpeechLang('hi-IN')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    speechLang === 'hi-IN'
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#6B7280] dark:text-[#8E95A2]'
                  }`}
                >
                  हिन्दी (hi-IN)
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechLang('en-IN')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    speechLang === 'en-IN'
                      ? 'bg-[#0097B2] text-white'
                      : 'text-[#6B7280] dark:text-[#8E95A2]'
                  }`}
                >
                  EN-IN
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4 bg-[#F4F5F7] dark:bg-[#121417]">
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
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#0097B2] text-white rounded-br-sm'
                            : 'border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#1C1F22] text-[#14171A] dark:text-[#F3F4F6] rounded-bl-sm'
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
                                ? 'border-white/20 text-white/90'
                                : 'border-[#E5E7EB] dark:border-[#2B2F36] text-[#0097B2] dark:text-[#C8E051]'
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
                  <div className="inline-flex items-center gap-2.5 rounded-xl border border-[#2B2F36] bg-white dark:bg-[#1C1F22] px-4 py-2.5 text-xs font-medium text-[#14171A] dark:text-[#E5E7EB]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#0097B2]" />
                    <span>
                      {isScanningBill
                        ? 'Reading items & ₹ totals from wholesale bill…'
                        : 'Parsing Hinglish note & assigning shelf-life expiry…'}
                    </span>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            <div className="border-t border-[#E5E7EB] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-3.5 sm:p-4">
              {speechError && (
                <p className="mb-2.5 text-xs font-medium text-[#EF4444]">{speechError}</p>
              )}

              {isListening && (
                <div className="mb-3 flex items-center justify-between rounded-xl bg-[#0097B2]/15 border border-[#0097B2]/40 px-3.5 py-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0097B2] dark:text-[#38BDF8]">
                    <Volume2 className="h-4 w-4" />
                    <span>{copy.listening}</span>
                  </div>
                  <div className="flex items-center gap-1 h-4">
                    {[0.3, 0.7, 1, 0.5, 0.8].map((h, i) => (
                      <motion.span
                        key={i}
                        animate={{ scaleY: [0.35, h, 0.35] }}
                        transition={{ repeat: Infinity, duration: 0.7, delay: i * 0.1 }}
                        className="w-1 h-full origin-bottom rounded-full bg-[#C8E051]"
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
                    className="group inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#D8DCE2] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#121417] text-[#4B5563] dark:text-[#D1D5DB] hover:border-[#0097B2] hover:text-[#0097B2] hover:shadow-[0_0_14px_rgba(0,151,178,0.22)] transition-all cursor-pointer shrink-0"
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
                    className={`group inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl transition-all cursor-pointer shrink-0 ${
                      isListening
                        ? 'bg-[#EF4444] text-white shadow-[0_0_18px_rgba(239,68,68,0.45)] hover:bg-[#DC2626]'
                        : 'bg-[#0097B2] text-white hover:bg-[#00829A] hover:shadow-[0_0_18px_rgba(0,151,178,0.4)]'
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
                  className="flex-1 min-h-[42px] rounded-xl border border-[#D8DCE2] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#121417] px-3.5 py-2 text-sm text-[#14171A] dark:text-white placeholder:text-[#7E8592] focus:outline-none focus:border-[#0097B2] focus:shadow-[0_0_0_3px_rgba(0,151,178,0.14)] transition-all"
                />

                <AnimatedTooltip label={copy.send} side="top">
                  <MagneticButton
                    type="submit"
                    disabled={!inputText.trim() || isSubmitting}
                    className="group inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#C8E051] px-4 py-2 text-sm font-semibold text-[#111315] hover:bg-[#b8d142] hover:shadow-[0_0_16px_rgba(200,224,81,0.35)] disabled:opacity-45 transition-all cursor-pointer shrink-0"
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
              glowColor="rgba(0, 151, 178, 0.14)"
              className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5"
            >
              <h3 className="font-display text-sm font-semibold text-[#14171A] dark:text-white">
                {language === 'hi' ? '1-टैप वॉइस उदाहरण' : 'One-Tap Hinglish Commands'}
              </h3>
              <p className="mt-1 text-xs text-[#6B7280] dark:text-[#8E95A2]">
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
                    className="w-full text-left rounded-xl border border-[#E2E5EA] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#121417] px-3.5 py-2.5 hover:border-[#0097B2] hover:shadow-[0_0_12px_rgba(0,151,178,0.16)] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <p className="text-sm font-medium text-[#14171A] dark:text-[#F3F4F6]">
                      “{sample.label}”
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#8E95A2]">{sample.hint}</p>
                  </motion.button>
                ))}
              </div>
            </TiltCard>

            <TiltCard
              maxTilt={3}
              glowColor="rgba(200, 224, 81, 0.12)"
              className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5"
            >
              <h3 className="font-display text-sm font-semibold text-[#14171A] dark:text-white">
                {language === 'hi' ? 'सप्लायर बिल फोटो स्कैनर (₹)' : 'Supplier Bill Scanner (₹)'}
              </h3>
              <p className="mt-1 text-xs text-[#6B7280] dark:text-[#8E95A2]">
                {language === 'hi'
                  ? 'होलसेल पर्ची की फोटो अपलोड करें या सैंपल बिल स्कैन करें।'
                  : 'Upload a wholesale bill or test with the sample Shree Balaji Mart ₹ invoice.'}
              </p>

              <div className="mt-3.5 overflow-hidden rounded-xl border border-[#E2E5EA] dark:border-[#2B2F36] bg-[#121417]">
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
                  className="w-full inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_16px_rgba(0,151,178,0.35)] disabled:opacity-50 transition-all cursor-pointer"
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
                  className="w-full inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#D8DCE2] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#121417] px-4 py-2 text-xs font-medium text-[#374151] dark:text-[#D1D5DB] hover:border-[#0097B2] transition-all cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>{copy.scanBill}</span>
                </MagneticButton>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="mt-3.5 w-full text-center text-xs font-semibold text-[#0097B2] hover:underline cursor-pointer"
              >
                {language === 'hi'
                  ? 'स्टॉक ट्रैकिंग डैशबोर्ड देखें →'
                  : 'Back to Inventory Tracking Dashboard →'}
              </button>
            </TiltCard>
          </aside>
        </div>
      </div>
    </div>
  );
};
