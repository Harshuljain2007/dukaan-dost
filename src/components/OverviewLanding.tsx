import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  Camera,
  CheckCircle2,
  Mic,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { t } from '../data/translations';
import { SHELF_LIFE_TABLE } from '../data/shelfLife';
import { WorkspaceToolbar } from './WorkspaceToolbar';
import { MagneticButton, TiltCard } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';
import heroImg from '../assets/images/hero_kirana_counter_1797004904816.jpg';
import billImg from '../assets/images/feature_bill_scan_inr_1797007632791.jpg';
import avatarImg from '../assets/images/avatar_shopkeeper_1797004909295.jpg';

const easeOutExpo = [0.16, 1, 0.3, 1] as const;

export const OverviewLanding: React.FC = () => {
  const {
    user,
    language,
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
    <div className="pb-24 md:pb-12">
      <WorkspaceToolbar
        breadcrumb={language === 'hi' ? 'होम' : 'Home'}
        title={language === 'hi' ? 'Dukaan Dost परिचय' : 'Dukaan Dost Overview'}
        subtitle={
          language === 'hi'
            ? 'हिंदी वॉइस एंट्री · ₹ बिल फोटो OCR · रोज़ सुबह की कार्य-सूची'
            : 'Hindi voice entry · ₹ supplier bill OCR · Proactive morning action plan'
        }
        showSearch={false}
      />

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: easeOutExpo }}
            className="lg:col-span-6 flex flex-col justify-center rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-6 sm:p-8"
          >
            <p className="text-xs font-semibold text-[#0097B2]">
              {language === 'hi'
                ? 'वॉइस एंट्री · बिल OCR · रोज़ की कार्य-सूची'
                : 'Hindi voice entry · Supplier bill OCR · Daily action plan'}
            </p>

            <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#14171A] dark:text-white">
              {copy.heroTitle}
            </h2>

            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
              {copy.heroSub}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <MagneticButton
                type="button"
                onClick={() => setActiveTab('plan')}
                className="group inline-flex items-center gap-2 rounded-xl bg-[#0097B2] px-5 py-3 text-sm font-semibold text-white hover:bg-[#00829A] hover:shadow-[0_0_20px_rgba(0,151,178,0.4)] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{copy.openShop}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </MagneticButton>

              <MagneticButton
                type="button"
                onClick={() => setActiveTab('chat')}
                className="group inline-flex items-center gap-2 rounded-xl border border-[#D8DCE2] dark:border-[#2C3036] bg-[#F8F9FA] dark:bg-[#121417] px-5 py-3 text-sm font-semibold text-[#14171A] dark:text-[#E5E7EB] hover:border-[#C8E051] hover:shadow-[0_0_16px_rgba(200,224,81,0.2)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Mic className="h-4 w-4 text-[#C8E051] transition-transform duration-200 group-hover:scale-110" />
                <span>{copy.tryVoice}</span>
              </MagneticButton>
            </div>

            {!user && (
              <p className="mt-5 text-xs text-[#6B7280] dark:text-[#8E95A2]">
                {language === 'hi' ? 'तुरंत डेमो आज़माएं, या ' : 'Explore the live demo now, or '}
                <button
                  type="button"
                  onClick={loginWithGoogle}
                  className="font-semibold text-[#0097B2] hover:underline cursor-pointer"
                >
                  {language === 'hi'
                    ? 'Google से साइन इन करके अपना डेटा सेव करें'
                    : 'sign in with Google to sync across devices'}
                </button>
                .
              </p>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: easeOutExpo }}
            className="lg:col-span-6 relative overflow-hidden rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-[#191B1E] min-h-[280px] sm:min-h-[340px]"
          >
            {!heroImgErr ? (
              <img
                src={heroImg}
                alt="Sunlit Indian neighborhood kirana and dairy store counter"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgErr(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[300px] w-full flex-col items-center justify-center bg-[#191B1E] p-8 text-center">
                <CalendarClock className="h-10 w-10 text-[#0097B2] mb-3" />
                <p className="font-display text-lg font-semibold text-white">Dukaan Dost</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E10]/92 via-[#0D0E10]/30 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6">
              <p className="text-xs font-semibold text-[#C8E051]">
                {language === 'hi' ? 'सुबह 7:30 की रिपोर्ट · 3 काम तैयार' : '7:30 AM Morning Plan · 3 clear actions'}
              </p>
              <p className="mt-1 text-sm sm:text-base font-medium text-white leading-snug">
                {language === 'hi'
                  ? '“12 अमूल दही 2 दिन में एक्सपायर होंगे — आगे रखें और 10% छूट लगाएं।”'
                  : '“Amul Dahi (12 cups) expires in 2 days — move to the front counter and offer 10% off.”'}
              </p>
            </div>
          </motion.div>
        </section>

        {/* 4-Column Metric Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <TiltCard
            maxTilt={4.5}
            glowColor="rgba(239, 68, 68, 0.16)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#EF4444]/40 transition-colors"
          >
            <p className="font-mono text-2xl font-bold text-[#EF4444] tabular-nums">2–6 days</p>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Fresh shelf window for milk, curd, bread &amp; paneer
            </p>
          </TiltCard>
          <TiltCard
            maxTilt={4.5}
            glowColor="rgba(0, 151, 178, 0.18)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#0097B2]/45 transition-colors"
          >
            <p className="font-mono text-2xl font-bold text-[#0097B2] tabular-nums">15 sec</p>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              To log a full delivery by Hindi voice or ₹ bill photo
            </p>
          </TiltCard>
          <TiltCard
            maxTilt={4.5}
            glowColor="rgba(200, 224, 81, 0.16)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#C8E051]/45 transition-colors"
          >
            <p className="font-mono text-2xl font-bold text-[#C8E051] tabular-nums">24+ items</p>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Pre-mapped Indian kirana items with auto expiry
            </p>
          </TiltCard>
          <TiltCard
            maxTilt={4.5}
            glowColor="rgba(42, 212, 165, 0.16)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#2AD4A5]/45 transition-colors"
          >
            <p className="font-mono text-2xl font-bold text-[#2AD4A5] tabular-nums">0 typing</p>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              No barcode scanner or heavy GST billing setup
            </p>
          </TiltCard>
        </section>

        {/* 3-Step Workflow Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 01 */}
          <TiltCard
            maxTilt={3.5}
            glowColor="rgba(0, 151, 178, 0.14)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] hover:border-[#0097B2]/45 transition-colors"
          >
            <div className="flex flex-col h-full">
              <div className="relative aspect-[4/3] w-full bg-[#121417] overflow-hidden">
                {!billImgErr ? (
                  <img
                    src={billImg}
                    alt="Indian Rupee wholesale grocery bill"
                    referrerPolicy="no-referrer"
                    onError={() => setBillImgErr(true)}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Camera className="h-8 w-8 text-[#7E8592]" />
                  </div>
                )}
              </div>
              <div className="p-5 flex flex-1 flex-col justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#14171A] dark:text-white">
                    01. {language === 'hi' ? 'हिंदी में बोलें या बिल फोटो लें' : 'Speak in Hindi or snap the bill'}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                    Say “10 packet maggie add karo” or photograph a ₹ wholesale invoice to log stock instantly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0097B2] hover:underline cursor-pointer"
                >
                  <span>Open Voice &amp; Bill Chat</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </TiltCard>

          {/* Card 02 */}
          <TiltCard
            maxTilt={3.5}
            glowColor="rgba(200, 224, 81, 0.14)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#C8E051]/45 transition-colors"
          >
            <div className="flex flex-col justify-between h-full">
              <div>
                <h3 className="font-display text-base font-semibold text-[#14171A] dark:text-white">
                  02. {language === 'hi' ? 'ऑटो शेल्फ-लाइफ टेबल' : 'Auto shelf-life expiry table'}
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                  Expiry dates are automatically assigned on arrival for perishable retail categories.
                </p>

                <div className="mt-4 divide-y divide-[#EEF0F3] dark:divide-[#24272D] border-t border-b border-[#EEF0F3] dark:border-[#24272D]">
                  {shelfLifeHighlights.map((item) => (
                    <div key={item.canonicalName} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ProductBadge
                          name={item.canonicalName}
                          category={item.category}
                          size="sm"
                        />
                        <span className="font-medium text-[#14171A] dark:text-[#E5E7EB] truncate">
                          {item.canonicalName}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-[#C8E051] tabular-nums shrink-0">
                        {item.shelfLifeDays} days
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('stock')}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0097B2] hover:underline cursor-pointer"
              >
                <span>Inspect Stock Ledger</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </TiltCard>

          {/* Card 03 */}
          <TiltCard
            maxTilt={3.5}
            glowColor="rgba(42, 212, 165, 0.14)"
            className="rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-5 hover:border-[#2AD4A5]/45 transition-colors"
          >
            <div className="flex flex-col justify-between h-full">
              <div>
                <h3 className="font-display text-base font-semibold text-[#14171A] dark:text-white">
                  03. {language === 'hi' ? 'सुबह की सीधी कार्य-सूची' : 'Prioritized morning actions'}
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                  Clear discount and reorder cues so nothing expires on the back shelf.
                </p>

                <div className="mt-4 space-y-2.5">
                  {previewActions.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center gap-2.5 rounded-xl border border-[#E2E5EA] dark:border-[#2B2F36] bg-[#F8F9FA] dark:bg-[#121417] p-3"
                    >
                      <ProductBadge
                        name={act.item.name}
                        category={act.item.category}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-[11px] font-semibold ${
                            act.urgency === 'urgent'
                              ? 'text-[#EF4444]'
                              : act.urgency === 'reorder'
                                ? 'text-[#E8C947]'
                                : 'text-[#2AD4A5]'
                          }`}
                        >
                          {act.urgency === 'urgent'
                            ? copy.urgentExpiry
                            : act.urgency === 'reorder'
                              ? copy.reorderSoon
                              : copy.movingWell}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-[#14171A] dark:text-white truncate">
                          {language === 'hi' ? act.titleHi : act.titleEn}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0097B2] hover:underline cursor-pointer"
              >
                <span>Open Tracking Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </TiltCard>
        </section>

        {/* Shopkeeper Testimonial */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center rounded-2xl border border-[#E2E5EA] dark:border-[#26292F] bg-white dark:bg-[#191B1E] p-6 sm:p-8">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold text-[#E8C947]">
              {language === 'hi' ? 'दुकानदार का अनुभव' : 'Field validation'}
            </p>
            <blockquote className="mt-2 font-display text-lg sm:text-xl font-semibold text-[#14171A] dark:text-white leading-snug">
              “We used to lose ₹600 to ₹800 every week on curd, paneer, and bread simply because batches got pushed behind fresh stock. Now a 10% front-shelf prompt clears them before evening.”
            </blockquote>
            <div className="mt-4 flex items-center gap-3">
              {!avatarImgErr ? (
                <img
                  src={avatarImg}
                  alt="Ravi Sharma"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgErr(true)}
                  className="h-11 w-11 rounded-full object-cover border border-[#2B2F36]"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0097B2]/20 text-[#0097B2] font-semibold">
                  RS
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-[#14171A] dark:text-white">Ravi Sharma</p>
                <p className="text-xs text-[#6B7280] dark:text-[#8E95A2]">
                  Proprietor · Sharma Dairy &amp; Kirana, Indore · 450+ SKUs
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-2.5 lg:border-l lg:border-[#E5E7EB] dark:lg:border-[#26292F] lg:pl-6 text-xs sm:text-sm text-[#4B5563] dark:text-[#C4C9D2]">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#2AD4A5] shrink-0 mt-0.5" />
              <span>10%–20% discount cues 2 days before expiry</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#2AD4A5] shrink-0 mt-0.5" />
              <span>Early reorder alerts before fast movers run out</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#2AD4A5] shrink-0 mt-0.5" />
              <span>Real-time Firebase sync across devices</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
