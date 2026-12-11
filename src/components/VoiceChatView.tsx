import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  FileImage,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { WorkspaceToolbar } from './WorkspaceToolbar';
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
  {
    label: '15 Amul dahi, 10 bread, 20 Maggi aaye',
    hint: 'Purchase + auto expiry',
  },
  {
    label: '2 dahi aur 1 bread bika',
    hint: 'Sale deduct',
  },
  {
    label: '10 Parle-G, 6 Amul butter aaye',
    hint: 'Restock',
  },
  {
    label: '3 Maggi bika',
    hint: 'Fast sale',
  },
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
          : 'Live microphone dictation is unavailable in this browser. Type your Hindi/English note below or tap a sample command.'
      );
      return;
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = speechLang;
      recognition.continuous = false;
      recognition.interimResults = true;

      let finalTranscript = '';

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
        setInputText((finalTranscript + interim).trim());
      };

      recognition.onerror = (ev) => {
        setIsListening(false);
        if (ev.error !== 'aborted') {
          setSpeechError(
            language === 'hi'
              ? `माइक त्रुटि (${ev.error})। कृपया टाइप करें या दोबारा कोशिश करें।`
              : `Microphone issue (${ev.error}). Check mic permission or type your note below.`
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setSpeechError('Could not start microphone recognition.');
    }
  };

  const handleSend = async (textOverride?: string, mode: 'voice' | 'text' = 'text') => {
    const payload = (textOverride ?? inputText).trim();
    if (!payload || isSubmitting) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setInputText('');
    setSpeechError(null);
    setIsSubmitting(true);
    try {
      await processVoiceOrTextEntry(payload, mode);
    } finally {
      setIsSubmitting(false);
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
      <WorkspaceToolbar />

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Soft Pastel WhatsApp-Style Voice & Bill Chat Panel (8 cols) */}
          <section className="lg:col-span-8 flex flex-col rounded-3xl border border-[#E6E2EE] dark:border-[#292E42] bg-white dark:bg-[#181B27] overflow-hidden min-h-[560px] max-h-[76vh]">
            {/* Chat Header */}
            <div className="flex items-center justify-between gap-4 border-b border-[#E6E2EE] dark:border-[#292E42] px-5 py-4 bg-[#F5FBF8] dark:bg-[#162320]">
              <div>
                <h1 className="font-display text-lg font-bold text-[#1F2430] dark:text-[#F8F7FC]">
                  {language === 'hi' ? 'Dukaan Dost वॉइस व बिल चैट' : 'Dukaan Dost Voice & Bill Assistant'}
                </h1>
                <p className="text-xs text-[#2F5E4D] dark:text-[#9FD6BE]">
                  {language === 'hi'
                    ? 'हिंदी/हिंग्लिश में बोलें या बिल की फोटो भेजें — ऑटो एक्सपायरी के साथ अपडेट'
                    : 'Hindi & Hinglish voice parsing · Automatic shelf-life expiry · Bill OCR'}
                </p>
              </div>

              <div className="inline-flex items-center rounded-xl bg-white dark:bg-[#1E2233] border border-[#CBEAD9] dark:border-[#294A3E] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSpeechLang('hi-IN')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    speechLang === 'hi-IN'
                      ? 'bg-[#EBF7F1] dark:bg-[#234237] text-[#14533C] dark:text-[#8CE0BD]'
                      : 'text-[#5B6070] dark:text-[#A3A7BC]'
                  }`}
                >
                  हिन्दी (hi-IN)
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechLang('en-IN')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    speechLang === 'en-IN'
                      ? 'bg-[#EBF7F1] dark:bg-[#234237] text-[#14533C] dark:text-[#8CE0BD]'
                      : 'text-[#5B6070] dark:text-[#A3A7BC]'
                  }`}
                >
                  EN-IN
                </button>
              </div>
            </div>

            {/* Scrollable Messages Area */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-5 space-y-4 bg-[#FAF9FD] dark:bg-[#131520]">
              <AnimatePresence initial={false}>
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? 'border border-[#BFE4D0] dark:border-[#2C5446] bg-[#DFF3EA] dark:bg-[#1B362D] text-[#144332] dark:text-[#DDF8EB] rounded-br-sm'
                            : 'border border-[#E6E2EE] dark:border-[#292E42] bg-white dark:bg-[#1B1F2E] text-[#1F2430] dark:text-[#F2F1F7] rounded-bl-sm'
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
                                ? 'border-[#A7DABF] dark:border-[#2E5E4E] text-[#14533C] dark:text-[#9BE8C7]'
                                : 'border-[#EFEBF5] dark:border-[#2A3045] text-[#246A52] dark:text-[#8CE0BD]'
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
                  <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#DFD8F7] dark:border-[#343252] bg-[#F5F2FC] dark:bg-[#211E33] px-4 py-3 text-xs font-medium text-[#433378] dark:text-[#DDD6FE]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#5A4899] dark:text-[#C4B5FD]" />
                    <span>
                      {isScanningBill
                        ? language === 'hi'
                          ? 'बिल से आइटम और मात्रा पढ़ रहा है…'
                          : 'Reading items & quantities from wholesale bill…'
                        : language === 'hi'
                          ? 'आपकी बात समझकर स्टॉक अपडेट कर रहा है…'
                          : 'Parsing Hinglish note & assigning shelf-life expiry…'}
                    </span>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Composer Footer */}
            <div className="border-t border-[#E6E2EE] dark:border-[#292E42] bg-white dark:bg-[#181B27] p-3.5 sm:p-4">
              {speechError && (
                <p className="mb-2.5 text-xs font-medium text-[#9F2D3A] dark:text-[#F9A8B4]">
                  {speechError}
                </p>
              )}

              {isListening && (
                <div className="mb-3 flex items-center justify-between rounded-2xl bg-[#EBF7F1] dark:bg-[#172823] border border-[#CBEAD9] dark:border-[#294A3E] px-3.5 py-2">
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-[#14533C] dark:text-[#8CE0BD]">
                    <Volume2 className="h-4 w-4" />
                    <span>{copy.listening}</span>
                  </div>
                  <div className="flex items-center gap-1 h-4">
                    {[0.3, 0.7, 1, 0.5, 0.8].map((h, i) => (
                      <motion.span
                        key={i}
                        animate={{ scaleY: [0.35, h, 0.35] }}
                        transition={{ repeat: Infinity, duration: 0.7, delay: i * 0.1 }}
                        className="w-1 h-full origin-bottom rounded-full bg-[#2D7A5F] dark:bg-[#8CE0BD]"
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

                <button
                  type="button"
                  disabled={isScanningBill}
                  onClick={() => fileInputRef.current?.click()}
                  title={copy.scanBill}
                  aria-label={copy.scanBill}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#DFD8F7] dark:border-[#343252] bg-[#F2EFFB] dark:bg-[#211E33] text-[#433378] dark:text-[#DDD6FE] hover:bg-[#E7E0FA] dark:hover:bg-[#2B2742] transition-colors cursor-pointer shrink-0"
                >
                  <Camera className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  title={isListening ? 'Stop voice recording' : 'Start Hindi voice input'}
                  aria-label={isListening ? 'Stop voice recording' : 'Start Hindi voice input'}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-all cursor-pointer shrink-0 ${
                    isListening
                      ? 'bg-[#C94A58] text-white hover:bg-[#B03C49]'
                      : 'bg-[#2D7A5F] text-white hover:bg-[#24664F]'
                  }`}
                >
                  {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>

                <input
                  type="text"
                  maxLength={500}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={copy.voicePlaceholder}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E6E2EE] dark:border-[#2E344B] bg-[#F9F8FC] dark:bg-[#131520] px-3.5 py-2 text-sm text-[#1F2430] dark:text-[#F2F1F7] placeholder:text-[#8E92A4] focus:outline-none focus:ring-2 focus:ring-[#2D7A5F]"
                />

                <button
                  type="submit"
                  disabled={!inputText.trim() || isSubmitting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2D7A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#24664F] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{copy.send}</span>
                </button>
              </form>
            </div>
          </section>

          {/* Right: Quick Sample Voice Commands & Bill Photo OCR Card (4 cols) */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Soft Lavender One-Tap Hinglish Commands */}
            <div className="rounded-3xl border border-[#DFD8F7] dark:border-[#343252] bg-[#FAF8FE] dark:bg-[#1C1A2B] p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#5A4899] dark:text-[#C4B5FD]" />
                <h2 className="font-display text-base font-semibold text-[#1F2430] dark:text-[#F8F7FC]">
                  {language === 'hi' ? '1-टैप वॉइस उदाहरण' : 'Try One-Tap Hinglish Commands'}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#544A7A] dark:text-[#B9B2D9]">
                {language === 'hi'
                  ? 'बिना माइक के भी तुरंत टेस्ट करें कि AI कैसे स्टॉक और एक्सपायरी समझता है।'
                  : 'Tap any real shopkeeper phrase to watch Gemini parse items, deduct sales, and set auto-expiry.'}
              </p>

              <div className="mt-4 space-y-2">
                {QUICK_PROMPTS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSend(sample.label, 'voice')}
                    className="w-full text-left rounded-2xl border border-[#E6E0F7] dark:border-[#322E4D] bg-white dark:bg-[#181B27] px-3.5 py-2.5 hover:border-[#2D7A5F] dark:hover:border-[#8CE0BD] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <p className="text-sm font-medium text-[#1F2430] dark:text-[#F2F1F7]">
                      “{sample.label}”
                    </p>
                    <p className="mt-0.5 text-xs text-[#6A6F82] dark:text-[#A3A7BC]">
                      {sample.hint}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Soft Sky Mist Supplier Bill Photo OCR Showcase */}
            <div className="rounded-3xl border border-[#D0E4F7] dark:border-[#2C3E57] bg-[#F5F9FE] dark:bg-[#161F2D] p-5">
              <h2 className="font-display text-base font-semibold text-[#1F2430] dark:text-[#F8F7FC]">
                {language === 'hi' ? 'सप्लायर बिल फोटो स्कैनर' : 'Supplier Bill Photo Scanner'}
              </h2>
              <p className="mt-1 text-xs text-[#395575] dark:text-[#A9C7E8]">
                {language === 'hi'
                  ? 'होलसेल पर्ची की फोटो अपलोड करें या नीचे सैंपल बिल से लाइव AI OCR टेस्ट करें।'
                  : 'Upload any paper invoice photo or run our live sample wholesale slip through Gemini Vision OCR.'}
              </p>

              <div className="mt-4 overflow-hidden rounded-2xl border border-[#D0E4F7] dark:border-[#2C3E57] bg-white dark:bg-[#11131C]">
                <img
                  src={sampleBillImg}
                  alt="Sample wholesale delivery bill"
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={isScanningBill}
                  onClick={handleTrySampleBill}
                  className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#2D7A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#24664F] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isScanningBill ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileImage className="h-4 w-4" />
                  )}
                  <span>{copy.trySampleBill}</span>
                </button>

                <button
                  type="button"
                  disabled={isScanningBill}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[#C2DCF5] dark:border-[#334A6B] bg-white dark:bg-[#181B27] px-4 py-2.5 text-sm font-medium text-[#1E4B7A] dark:text-[#93C5FD] hover:bg-[#EBF4FD] dark:hover:bg-[#1E2B40] transition-colors cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>{copy.scanBill}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="mt-4 w-full text-center text-xs font-semibold text-[#1E4B7A] dark:text-[#93C5FD] hover:underline cursor-pointer"
              >
                {language === 'hi'
                  ? 'अपडेट के बाद आज की कार्य-सूची देखें →'
                  : 'Check updated Morning Action Plan →'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
