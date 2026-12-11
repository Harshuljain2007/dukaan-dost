import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  Mic,
  Moon,
  Sun,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { SHELF_LIFE_TABLE } from '../data/shelfLife';

const HERO_IMG = '/src/assets/images/hero_kirana_counter_1797004904816.jpg';
const BILL_IMG = '/src/assets/images/feature_bill_scan_1797004903443.jpg';
const AVATAR_IMG = '/src/assets/images/avatar_shopkeeper_1797004909295.jpg';

const easeOutExpo = [0.16, 1, 0.3, 1] as const;

export const OverviewLanding: React.FC = () => {
  const {
    user,
    language,
    setLanguage,
    theme,
    toggleTheme,
    setActiveTab,
    dailyActions,
    loginWithGoogle,
  } = useShop();

  const copy = t(language);
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [billImgErr, setBillImgErr] = useState(false);
  const [avatarImgErr, setAvatarImgErr] = useState(false);

  const previewActions = dailyActions.slice(0, 3);
  const shelfLifeHighlights = SHELF_LIFE_TABLE.slice(0, 6);

  return (
    <div className="pb-24 md:pb-16">
      {/* Compact Workspace Preferences Ribbon (Below Header) */}
      <div className="border-b border-slate-200/70 dark:border-slate-800/80 bg-white/60 dark:bg-[#0D1424]/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>{language === 'hi' ? 'किराना, डेयरी और बेकरी दुकानों के लिए' : 'Built for Indian kirana, dairy & bakery stores'}</span>
            <span aria-hidden="true">·</span>
            <span>{user ? copy.cloudSynced : copy.demoSandbox}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800/90 p-0.5">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === 'hi'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                हिन्दी
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 1: Editorial 2-Column Hero Split */}
      <section className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6 lg:px-8 lg:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: easeOutExpo }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
              {language === 'hi'
                ? 'वॉइस एंट्री · बिल फोटो OCR · रोज़ की कार्य-सूची'
                : 'Hindi voice entry · Supplier bill OCR · Daily action plan'}
            </p>

            <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.08] text-slate-950 dark:text-slate-50 max-w-2xl">
              {copy.heroTitle}
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
              {copy.heroSub}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-emerald-700 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{copy.openShop}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C2B] px-5 py-3.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Mic className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>{copy.tryVoice}</span>
              </button>
            </div>

            {!user && (
              <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
                {language === 'hi' ? 'तुरंत डेमो आज़माएं, या ' : 'Explore the live demo now, or '}
                <button
                  type="button"
                  onClick={loginWithGoogle}
                  className="font-medium text-emerald-700 dark:text-emerald-400 underline underline-offset-2 hover:text-emerald-800 cursor-pointer"
                >
                  {language === 'hi' ? 'Google से साइन इन करके अपना डेटा सेव करें' : 'sign in with Google to sync your shop across devices'}
                </button>
                .
              </p>
            )}
          </motion.div>

          {/* Right Documentary Media Anchor */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, delay: 0.08, ease: easeOutExpo }}
            className="lg:col-span-6 relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[290px] sm:min-h-[360px]"
          >
            {!heroImgErr ? (
              <img
                src={HERO_IMG}
                alt="Sunlit Indian neighborhood kirana and dairy store counter stocked with fresh bread, milk, yogurt, and packaged groceries"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgErr(true)}
                className="h-full w-full object-cover lg:h-full"
              />
            ) : (
              <div className="flex h-full min-h-[320px] w-full flex-col items-center justify-center bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 p-8 text-center">
                <CalendarClock className="h-10 w-10 text-emerald-400 mb-3" />
                <p className="font-display text-lg font-semibold text-white">Dukaan Dost</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6">
              <p className="text-xs font-medium text-emerald-300">
                {language === 'hi' ? 'सुबह 7:30 की रिपोर्ट · 3 काम तैयार' : '7:30 AM Morning Plan · 3 clear actions'}
              </p>
              <p className="mt-1 text-sm sm:text-base font-medium text-white leading-snug">
                {language === 'hi'
                  ? '“12 अमूल दही 2 दिन में एक्सपायर होंगे — आगे रखें और 10% छूट लगाएं।”'
                  : '“Amul Dahi (12 cups) expires in 2 days — move to the front counter and offer 10% off.”'}
              </p>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Economics Strip Directly Below Hero Split */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B]">
          <div className="p-5 sm:p-6">
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white tabular-nums">
              2–6 days
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'hi' ? 'दूध, दही, ब्रेड व पनीर की शेल्फ-लाइफ' : 'Fresh shelf window for milk, curd, bread & paneer'}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white tabular-nums">
              15 sec
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'hi' ? 'बोलकर या बिल फोटो से स्टॉक एंट्री' : 'To log an entire delivery by voice or bill photo'}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-950 dark:text-white tabular-nums">
              24+ items
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'hi' ? 'किराना आइटम के लिए ऑटो एक्सपायरी' : 'Pre-mapped Indian retail items with auto expiry'}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="font-mono text-2xl sm:text-3xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              0 typing
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'hi' ? 'न बारकोड स्कैनर, न भारी GST बिलिंग' : 'No barcode scanner or heavy billing setup required'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Mechanism-to-Outcome 3-Step Workflow */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
            {language === 'hi'
              ? 'डेटा एंट्री का झंझट खत्म, सीधे फ़ैसले पाएं'
              : 'Why shopkeepers actually stick with Dukaan Dost'}
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            {language === 'hi'
              ? 'बाकी ऐप सिर्फ चार्ट और अलर्ट दिखाते हैं। हम एक्सपायरी खुद भरते हैं और सीधे बताते हैं कि आज क्या करना है।'
              : 'Most inventory software fails on day three because nobody wants to type 50 expiry dates. We remove manual entry completely.'}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Step 01: Voice & Bill OCR */}
          <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] overflow-hidden">
            <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
              {!billImgErr ? (
                <img
                  src={BILL_IMG}
                  alt="Overhead photo of a wholesale grocery delivery slip next to butter, bread, and noodles"
                  referrerPolicy="no-referrer"
                  onError={() => setBillImgErr(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Camera className="h-8 w-8 text-slate-400" />
                </div>
              )}
            </div>
            <div className="p-6 flex flex-1 flex-col justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-slate-50">
                  01. {language === 'hi' ? 'हिंदी में बोलें या बिल फोटो लें' : 'Speak in Hindi or snap the bill'}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {language === 'hi'
                    ? '“15 अमूल दही, 10 ब्रेड आए” बोलें या होलसेल पर्ची की फोटो खींचें — हर आइटम अपने आप दर्ज हो जाएगा।'
                    : 'Say “15 Amul dahi, 10 bread aaye” or photograph a supplier slip. Gemini extracts every item, unit, and quantity instantly.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
              >
                <span>{language === 'hi' ? 'वॉइस व बिल चैट खोलें' : 'Open Voice & Bill Chat'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Step 02: Built-in Auto Shelf-Life Table */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-slate-50">
                02. {language === 'hi' ? 'ऑटो शेल्फ-लाइफ टेबल' : 'Expiry dates fill automatically'}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {language === 'hi'
                  ? 'ताज़े सामान की तारीख टाइप करने की ज़रूरत नहीं। हमारी बिल्ट-इन टेबल अपने आप अनुमानित एक्सपायरी सेट कर देती है।'
                  : 'No batch numbers to type for daily fresh stock. Our built-in shelf-life table sets expiry automatically from arrival day.'}
              </p>

              <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800/90 border-t border-b border-slate-100 dark:border-slate-800/90">
                {shelfLifeHighlights.map((item) => (
                  <div
                    key={item.canonicalName}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.canonicalName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.localName}</p>
                    </div>
                    <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                      {item.shelfLifeDays} days
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
            >
              <span>{language === 'hi' ? 'पूरा स्टॉक रजिस्टर देखें' : 'Inspect live stock ledger'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Step 03: Live Morning Action List Preview */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-slate-50">
                03. {language === 'hi' ? 'सुबह की सीधी कार्य-सूची' : 'One morning action list'}
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {language === 'hi'
                  ? 'चार्ट पढ़ने की बजाय 3 स्पष्ट कदम: किस पर छूट लगाएं, क्या आज ऑर्डर करें, और शाम को क्या बिका।'
                  : 'Instead of reading spreadsheets, get prioritized shelf moves: what to discount upfront and what to reorder before customers leave.'}
              </p>

              <div className="mt-5 space-y-3">
                {previewActions.map((act) => {
                  const statusTone =
                    act.urgency === 'urgent'
                      ? 'text-rose-600 dark:text-rose-400'
                      : act.urgency === 'reorder'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400';
                  const statusLabel =
                    act.urgency === 'urgent'
                      ? copy.urgentExpiry
                      : act.urgency === 'reorder'
                        ? copy.reorderSoon
                        : copy.movingWell;

                  return (
                    <div
                      key={act.id}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5"
                    >
                      <p className={`text-xs font-semibold ${statusTone}`}>{statusLabel}</p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                        {language === 'hi' ? act.titleHi : act.titleEn}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {language === 'hi' ? act.recommendationHi : act.recommendationEn}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
            >
              <span>{language === 'hi' ? 'आज की पूरी योजना खोलें' : 'Open today’s live plan'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Attributable Shopkeeper Proof (Claim-to-Proof Adjacency) */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C2B] p-6 sm:p-8 lg:p-10">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {language === 'hi' ? 'दुकानदार का अनुभव' : 'Field validation insight'}
            </p>
            <blockquote className="mt-3 font-display text-xl sm:text-2xl font-semibold text-slate-950 dark:text-slate-50 leading-snug">
              {language === 'hi'
                ? '“दही, पनीर और ब्रेड में हर हफ्ते ₹600–₹800 का नुकसान होता था क्योंकि आखिरी दिन तक याद नहीं रहता था। अब सुबह 2 मिनट में पता चल जाता है किस पर 10% छूट देनी है।”'
                : '“We used to lose ₹600 to ₹800 every week on curd, paneer, and bread simply because batches got pushed behind fresh stock. Now a 10% front-shelf prompt clears them before evening.”'}
            </blockquote>
            <div className="mt-5 flex items-center gap-3.5">
              {!avatarImgErr ? (
                <img
                  src={AVATAR_IMG}
                  alt="Ravi Sharma, Proprietor at Sharma Dairy and Kirana"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgErr(true)}
                  className="h-12 w-12 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-semibold">
                  RS
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Ravi Sharma
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Proprietor · Sharma Dairy &amp; Kirana, Indore · 450+ SKUs
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-8">
            <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {language === 'hi'
                  ? 'बचे हुए दही और ब्रेड पर समय से 10% छूट'
                  : 'Automated front-shelf discount prompts 2 days before expiry'}
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {language === 'hi'
                  ? 'स्टॉक खत्म होने से पहले रीऑर्डर अलर्ट ताकि ग्राहक न जाए'
                  : 'Early reorder cues so regulars do not switch to instant-delivery apps'}
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {language === 'hi'
                  ? 'रियल-टाइम क्लाउड सिंक के साथ हर फोन पर उपलब्ध'
                  : 'Real-time cloud sync across owner & helper phones'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
