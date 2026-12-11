import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { BusinessAdvisorResponse } from '../types/shop';
import { formatShortDate } from '../data/shelfLife';
import { AnimatedCounter, MagneticButton, TiltCard } from './MotionPrimitives';
import { ProductBadge } from './ProductBadge';

type AdvisorSubTab = 'advisor' | 'forecast' | 'anomalies';

export const AIAdvisorView: React.FC = () => {
  const {
    language,
    businessSummary,
    forecasts,
    anomalies,
    auditLogs,
    askBusinessAdvisor,
    setActiveTab,
  } = useShop();

  const [subTab, setSubTab] = useState<AdvisorSubTab>('advisor');
  const [question, setQuestion] = useState('');
  const [loadingQA, setLoadingQA] = useState(false);
  const [qaHistory, setQaHistory] = useState<
    Array<{ q: string; res: BusinessAdvisorResponse }>
  >([]);

  const presetQuestions =
    language === 'hi'
      ? [
          'मेरा कौन सा सामान सबसे ज़्यादा मुनाफा दे रहा है?',
          'उधार और एक्सपायरी से कितना पैसा फंसा है?',
          'अगले 5 दिन में क्या रीऑर्डर करना चाहिए?',
        ]
      : [
          'Which products generate the most revenue and profit?',
          'How much cash is tied up in Udhaar and slow-moving stock?',
          'What should I reorder in the next 5 days?',
        ];

  const handleAsk = async (qText?: string) => {
    const prompt = (qText ?? question).trim();
    if (!prompt || loadingQA) return;
    setLoadingQA(true);
    setQuestion('');
    try {
      const res = await askBusinessAdvisor(prompt);
      setQaHistory((prev) => [{ q: prompt, res }, ...prev]);
    } finally {
      setLoadingQA(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-Tab Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'hi' ? 'AI बिज़नेस एडवाइज़र व इंटेलिजेंस' : 'AI Business Advisor & Retail Intelligence'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#8E98A4]">
            {language === 'hi'
              ? 'मुनाफे का विश्लेषण, मौसमी डिमांड फोरकास्ट और स्टॉक विसंगति ऑडिट — 100% असली दुकान डेटा पर आधारित।'
              : 'Profit insights, predictive demand forecasting & anomaly audit trail — strictly grounded in live shop data.'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-1 text-xs">
          {(
            [
              { id: 'advisor', labelEn: 'AI Advisor', labelHi: 'AI एडवाइज़र', icon: Bot },
              { id: 'forecast', labelEn: 'Predictive Stock', labelHi: 'डिमांड फोरकास्ट', icon: CalendarClock },
              {
                id: 'anomalies',
                labelEn: `Anomalies (${anomalies.length})`,
                labelHi: `अलर्ट (${anomalies.length})`,
                icon: ShieldAlert,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0097B2] text-white shadow-sm'
                    : 'text-slate-600 dark:text-[#9AA3AE] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{language === 'hi' ? t.labelHi : t.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: AI BUSINESS ADVISOR */}
      {subTab === 'advisor' && (
        <div className="space-y-6">
          {/* Financial KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
              <p className="text-xs text-slate-500 dark:text-[#8E98A4]">{language === 'hi' ? 'कुल बिक्री' : 'Recorded Sales'}</p>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedCounter value={businessSummary.totalRevenue} prefix="₹" />
              </div>
              <p className="mt-1 text-[11px] text-[#1DD3B0]">Live POS + voice sales</p>
            </TiltCard>

            <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
              <p className="text-xs text-slate-500 dark:text-[#8E98A4]">{language === 'hi' ? 'स्टॉक खर्च' : 'Purchase Expenses'}</p>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedCounter value={businessSummary.totalExpenses} prefix="₹" />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#7E8792]">Wholesale restocks logged</p>
            </TiltCard>

            <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
              <p className="text-xs text-slate-500 dark:text-[#8E98A4]">{language === 'hi' ? 'अनुमानित ग्रॉस मुनाफा' : 'Est. Gross Profit'}</p>
              <div className="mt-2 text-2xl font-bold text-[#1DD3B0]">
                <AnimatedCounter value={businessSummary.grossProfit} prefix="₹" />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#7E8792]">
                {businessSummary.profitMarginPct}% avg margin
              </p>
            </TiltCard>

            <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
              <p className="text-xs text-slate-500 dark:text-[#8E98A4]">{language === 'hi' ? 'शेल्फ़ स्टॉक मूल्य' : 'Shelf Stock Value'}</p>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedCounter value={businessSummary.inventoryValueAtMrp} prefix="₹" />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#7E8792]">
                Cost basis: ₹{businessSummary.inventoryValueAtCost.toLocaleString('en-IN')}
              </p>
            </TiltCard>
          </div>

          {/* Interactive AI Advisor Q&A */}
          <div className="rounded-2xl border border-[#0097B2]/35 bg-white dark:bg-[#15181C] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#1DD3B0]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'दुकान के प्रदर्शन पर AI से पूछें' : 'Ask AI About Your Shop Performance'}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {presetQuestions.map((pq) => (
                <button
                  key={pq}
                  type="button"
                  onClick={() => handleAsk(pq)}
                  className="rounded-lg border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#1B2026] px-3 py-1.5 text-xs text-slate-700 dark:text-[#D5DBE3] hover:border-[#0097B2] transition-colors cursor-pointer"
                >
                  {pq}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'अपनी बिक्री, मुनाफा, उधार या स्टॉक के बारे में पूछें…'
                    : 'Ask about profit margins, top earners, slow stock, or Udhaar…'
                }
                className="flex-1 rounded-xl border border-slate-200 dark:border-[#2B3138] bg-slate-50 dark:bg-[#111417] px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0097B2]"
              />
              <MagneticButton
                type="submit"
                disabled={loadingQA || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0097B2] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00829A] disabled:opacity-45 cursor-pointer"
              >
                {loadingQA ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span>Ask AI</span>
              </MagneticButton>
            </form>

            {qaHistory.length > 0 && (
              <div className="space-y-3 pt-2">
                {qaHistory.map((entry, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-[#24292E] bg-slate-50/70 dark:bg-[#111417] p-4 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-[#0097B2] dark:text-[#1DD3B0]">Q: {entry.q}</p>
                    <p className="text-sm text-slate-800 dark:text-[#E6ECF2] leading-relaxed">
                      {language === 'hi' ? entry.res.answerHi : entry.res.answerEn}
                    </p>
                    {entry.res.highlights?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {entry.res.highlights.map((h, i) => (
                          <span
                            key={i}
                            className="rounded-lg bg-white dark:bg-[#1A1F25] border border-slate-200 dark:border-[#282F37] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-[#D5DBE3]"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    )}
                    {entry.res.actionTips?.length > 0 && (
                      <ul className="space-y-1 pt-1 text-xs text-slate-600 dark:text-[#9AA3AE]">
                        {entry.res.actionTips.map((tip, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#1DD3B0] shrink-0 mt-0.5" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Best Sellers vs Slow Movers + Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#C8EA60]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'hi' ? 'सबसे ज़्यादा बिकने वाले उत्पाद' : 'Best-Selling Products'}
                </h3>
              </div>
              <div className="space-y-2.5">
                {businessSummary.bestSellers.map((row) => {
                  const maxRev = businessSummary.bestSellers[0]?.revenue || 1;
                  const pct = Math.max(12, Math.round((row.revenue / maxRev) * 100));
                  return (
                    <div key={row.item.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <ProductBadge name={row.item.name} category={row.item.category} size="sm" />
                          <span className="font-semibold text-slate-900 dark:text-white truncate">{row.item.name}</span>
                        </div>
                        <span className="font-bold tabular-nums text-[#C8EA60] shrink-0">
                          ₹{row.revenue.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-[#20252C] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0097B2] to-[#C8EA60]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-[#E9C846]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'hi' ? 'धीमी गति से बिकने वाले उत्पाद' : 'Slow-Moving Stock (Tied Capital)'}
                </h3>
              </div>
              {businessSummary.slowMovers.length === 0 ? (
                <p className="py-6 text-xs text-slate-500">All SKUs are rotating briskly!</p>
              ) : (
                <div className="space-y-2.5">
                  {businessSummary.slowMovers.map((row) => (
                    <div
                      key={row.item.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-[#22272E] bg-slate-50/70 dark:bg-[#111417] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{row.item.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#8E98A4]">
                          ~{row.daysOfCover} days cover · {row.item.quantity} {row.item.unit}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums text-[#E9C846]">
                        ₹{row.tiedCapital.toLocaleString('en-IN')} tied
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actionable Recommendations */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === 'hi' ? 'आज के लिए ठोस बिज़नेस सुझाव' : 'Actionable Business Recommendations'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {businessSummary.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className={`rounded-xl border p-4 space-y-1 ${
                    rec.severity === 'high'
                      ? 'border-[#F04452]/35 bg-[#F04452]/8'
                      : rec.severity === 'medium'
                        ? 'border-[#E9C846]/35 bg-[#E9C846]/8'
                        : 'border-[#1DD3B0]/35 bg-[#1DD3B0]/8'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {language === 'hi' ? rec.titleHi : rec.titleEn}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-[#B5BEC9]">
                    {language === 'hi' ? rec.detailHi : rec.detailEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PREDICTIVE INVENTORY */}
      {subTab === 'forecast' && (
        <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'डिमांड फोरकास्ट और स्टॉक-आउट तारीख' : 'Predictive Demand & Stock-Out Forecast'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8E98A4]">
                Blends historical sales velocity with Indian seasonal demand patterns
              </p>
            </div>
            <MagneticButton
              onClick={() => setActiveTab('suppliers')}
              className="rounded-xl bg-[#0097B2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00829A] cursor-pointer"
            >
              Open Supplier PO Hub →
            </MagneticButton>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-[#22272E] text-slate-500 dark:text-[#8E98A4]">
                <tr>
                  <th className="py-2.5 pr-4">Product</th>
                  <th className="py-2.5 pr-4">On Shelf</th>
                  <th className="py-2.5 pr-4">Est. Daily Demand</th>
                  <th className="py-2.5 pr-4">Seasonal Factor</th>
                  <th className="py-2.5 pr-4">Stock-Out Date</th>
                  <th className="py-2.5 text-right">Recommended Reorder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F242B]">
                {forecasts.map((f) => (
                  <tr key={f.item.id} className="hover:bg-slate-50 dark:hover:bg-[#1A1E24]">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <ProductBadge name={f.item.name} category={f.item.category} size="sm" />
                        <span className="font-semibold text-slate-900 dark:text-white">{f.item.name}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-slate-700 dark:text-[#D5DBE3]">
                      {f.item.quantity} {f.item.unit}
                    </td>
                    <td className="py-3 pr-4 tabular-nums font-semibold text-slate-900 dark:text-white">
                      {f.adjustedDailyDemand} / day
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-md bg-[#0097B2]/12 px-2 py-0.5 text-[11px] font-medium text-[#0097B2] dark:text-[#1DD3B0]">
                        {language === 'hi' ? f.seasonalLabelHi : f.seasonalLabelEn}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`font-bold tabular-nums ${
                          f.priority === 'critical'
                            ? 'text-[#F04452]'
                            : f.priority === 'soon'
                              ? 'text-[#E9C846]'
                              : 'text-[#1DD3B0]'
                        }`}
                      >
                        {formatShortDate(f.stockOutDateIso)} ({f.daysUntilStockOut}d)
                      </span>
                    </td>
                    <td className="py-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                      {f.recommendedReorderQty > 0
                        ? `${f.recommendedReorderQty} ${f.item.unit} (₹${f.estimatedReorderCost})`
                        : 'Healthy'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ANOMALY DETECTION & AUDIT TRAIL */}
      {subTab === 'anomalies' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#F04452]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'hi' ? 'असामान्य स्टॉक विसंगतियां' : 'Flagged Inventory Anomalies'}
              </h2>
            </div>

            {anomalies.length === 0 ? (
              <div className="rounded-xl bg-[#1DD3B0]/10 border border-[#1DD3B0]/30 p-4 text-xs text-[#0B8770] dark:text-[#1DD3B0]">
                No unusual stock discrepancies detected across your inventory and recent transactions.
              </div>
            ) : (
              <div className="space-y-2.5">
                {anomalies.map((flag) => (
                  <div
                    key={flag.id}
                    className={`rounded-xl border p-4 ${
                      flag.severity === 'critical'
                        ? 'border-[#F04452]/40 bg-[#F04452]/10'
                        : 'border-[#E9C846]/40 bg-[#E9C846]/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {flag.itemName} — {language === 'hi' ? flag.titleHi : flag.titleEn}
                      </p>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          flag.severity === 'critical'
                            ? 'bg-[#F04452] text-white'
                            : 'bg-[#E9C846] text-[#0D0F10]'
                        }`}
                      >
                        {flag.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-[#C5CDD7]">
                      {language === 'hi' ? flag.detailHi : flag.detailEn}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Full Audit Trail */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              {language === 'hi' ? 'संपूर्ण स्टॉक ऑडिट ट्रेल' : 'Inventory Audit Trail'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-[#22272E] text-slate-500 dark:text-[#8E98A4]">
                  <tr>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3">Change</th>
                    <th className="py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F242B]">
                  {auditLogs.slice(0, 20).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">{log.dateIso}</td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{log.itemName}</td>
                      <td className="py-2.5 pr-3 uppercase text-[10px] font-bold text-[#0097B2]">
                        {log.eventType.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums font-bold">
                        <span className={log.deltaQty >= 0 ? 'text-[#1DD3B0]' : 'text-[#F04452]'}>
                          {log.deltaQty > 0 ? `+${log.deltaQty}` : log.deltaQty}
                        </span>{' '}
                        <span className="text-[10px] font-normal text-slate-400">
                          ({log.previousQty}→{log.newQty})
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-[#9AA3AE]">{log.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
