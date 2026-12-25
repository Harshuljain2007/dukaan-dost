import React, { useMemo, useState } from 'react';
import { FlaskConical, Info, RotateCcw, Sliders, TrendingUp } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { effectiveCostPrice } from '../lib/analytics';
import { AnimatedCounter, TiltCard } from './MotionPrimitives';

export const ShopSimulatorView: React.FC = () => {
  const { items, language } = useShop();

  const [discountPct, setDiscountPct] = useState(0); // 0 to 30%
  const [priceAdjustPct, setPriceAdjustPct] = useState(0); // -10 to +15%
  const [bulkBuyBoostPct, setBulkBuyBoostPct] = useState(0); // 0 to 50% extra purchase volume
  const [wholesaleNegotiationPct, setWholesaleNegotiationPct] = useState(0); // 0 to 10% lower buy cost

  const activeItems = useMemo(() => items.filter((it) => it.status === 'active'), [items]);

  // Baseline 30-day actual run-rate vs Simulated 30-day Forecast
  const sim = useMemo(() => {
    let baseMonthlyRev = 0;
    let baseMonthlyCost = 0;

    let simMonthlyRev = 0;
    let simMonthlyCost = 0;
    let extraStockSpend = 0;

    for (const item of activeItems) {
      const monthlyUnits = Math.max(1, item.avgDailySales * 30);
      const unitCost = effectiveCostPrice(item);

      baseMonthlyRev += monthlyUnits * item.unitPrice;
      baseMonthlyCost += monthlyUnits * unitCost;

      // Price elasticity model for local Indian kirana demand:
      // Every 10% discount lifts volume ~16%; every 10% price hike trims volume ~12%
      const netPriceChangePct = priceAdjustPct - discountPct;
      const elasticityMultiplier = Math.max(
        0.55,
        Math.min(1.65, 1 - (netPriceChangePct / 100) * 1.45)
      );

      const newUnitPrice = Math.max(1, item.unitPrice * (1 + netPriceChangePct / 100));
      const newUnitCost = Math.max(1, unitCost * (1 - wholesaleNegotiationPct / 100));
      const simUnits = monthlyUnits * elasticityMultiplier;

      simMonthlyRev += simUnits * newUnitPrice;
      simMonthlyCost += simUnits * newUnitCost;
      extraStockSpend += (bulkBuyBoostPct / 100) * (item.quantity * newUnitCost);
    }

    const baseProfit = Math.round(baseMonthlyRev - baseMonthlyCost);
    const simProfit = Math.round(simMonthlyRev - simMonthlyCost);
    const revDelta = Math.round(simMonthlyRev - baseMonthlyRev);
    const profitDelta = simProfit - baseProfit;

    return {
      baseMonthlyRev: Math.round(baseMonthlyRev),
      baseProfit,
      simMonthlyRev: Math.round(simMonthlyRev),
      simProfit,
      revDelta,
      profitDelta,
      extraStockSpend: Math.round(extraStockSpend),
    };
  }, [activeItems, discountPct, priceAdjustPct, bulkBuyBoostPct, wholesaleNegotiationPct]);

  const resetAll = () => {
    setDiscountPct(0);
    setPriceAdjustPct(0);
    setBulkBuyBoostPct(0);
    setWholesaleNegotiationPct(0);
  };

  const maxBar = Math.max(sim.baseMonthlyRev, sim.simMonthlyRev, 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9C846]/40 bg-[#E9C846]/12 px-2.5 py-1 text-[11px] font-bold text-[#B59214] dark:text-[#E9C846] mb-2">
            <FlaskConical className="h-3.5 w-3.5" />
            <span>
              {language === 'hi'
                ? 'सिमुलेशन सैंडबॉक्स — असली स्टॉक या खाते पर कोई बदलाव नहीं'
                : 'FORECAST SANDBOX — SIMULATIONS NEVER ALTER ACTUAL SHOP RECORDS'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'hi' ? 'शॉप बिज़नेस सिमुलेटर (What-If)' : 'Shop What-If Profit Simulator'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#8E98A4]">
            {language === 'hi'
              ? 'डिस्काउंट, कीमत बदलाव और थोक खरीद का 30 दिन की बिक्री व मुनाफे पर असर पहले से जानें।'
              : 'Test festive discounts, price adjustments, and bulk supplier deals to estimate 30-day revenue & profit impact.'}
          </p>
        </div>
        <button
          type="button"
          onClick={resetAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2B3138] bg-white dark:bg-[#15181C] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#0097B2] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Scenario</span>
        </button>
      </div>

      {/* Side-by-Side Actual vs Forecast Banner Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <span className="inline-block rounded-md bg-slate-100 dark:bg-[#22272E] px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:text-[#9AA3AE]">
            Actual Baseline (30d)
          </span>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={sim.baseMonthlyRev} prefix="₹" />
          </div>
          <p className="mt-1 text-xs text-slate-500">Projected revenue at current prices</p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-[#0097B2]/45 bg-[#0097B2]/8 dark:bg-[#0097B2]/12 p-5">
          <span className="inline-block rounded-md bg-[#0097B2] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
            Simulated Forecast (30d)
          </span>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={sim.simMonthlyRev} prefix="₹" />
          </div>
          <p className={`mt-1 text-xs font-semibold ${sim.revDelta >= 0 ? 'text-[#1DD3B0]' : 'text-[#F04452]'}`}>
            {sim.revDelta >= 0 ? '+' : ''}₹{sim.revDelta.toLocaleString('en-IN')} vs baseline
          </p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5">
          <span className="inline-block rounded-md bg-slate-100 dark:bg-[#22272E] px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:text-[#9AA3AE]">
            Actual Est. Profit
          </span>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={sim.baseProfit} prefix="₹" />
          </div>
          <p className="mt-1 text-xs text-slate-500">30-day gross margin run-rate</p>
        </TiltCard>

        <TiltCard className="rounded-2xl border border-[#C8EA60]/40 bg-[#C8EA60]/10 p-5">
          <span className="inline-block rounded-md bg-[#C8EA60] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0D0F10]">
            Forecast Net Profit
          </span>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            <AnimatedCounter value={sim.simProfit} prefix="₹" />
          </div>
          <p className={`mt-1 text-xs font-semibold ${sim.profitDelta >= 0 ? 'text-[#1DD3B0]' : 'text-[#F04452]'}`}>
            {sim.profitDelta >= 0 ? '+' : ''}₹{sim.profitDelta.toLocaleString('en-IN')} impact
          </p>
        </TiltCard>
      </div>

      {/* Controls + Visual Bar Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Sliders */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#0097B2]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === 'hi' ? 'आसान बटन' : 'Quick Controls'}
            </h2>
          </div>

          <div className="space-y-4">
            {[
              {
                label: language === 'hi' ? 'डिस्काउंट / छूट' : 'Promotional / Clearance Discount',
                valueText: `${discountPct}%`,
                accentClass: 'text-[#0097B2]',
                value: discountPct,
                min: 0,
                max: 30,
                step: 5,
                presets: [0, 5, 10, 15, 20],
                formatPreset: (n: number) => `${n}%`,
                onChange: setDiscountPct,
                activeBtnClass: 'bg-[#0097B2] text-white border-[#0097B2]',
              },
              {
                label: language === 'hi' ? 'कीमत में बदलाव' : 'Selling Price Adjustment',
                valueText: priceAdjustPct > 0 ? `+${priceAdjustPct}%` : `${priceAdjustPct}%`,
                accentClass: 'text-[#0B8770] dark:text-[#1DD3B0]',
                value: priceAdjustPct,
                min: -10,
                max: 15,
                step: 1,
                presets: [-5, 0, 5, 10, 15],
                formatPreset: (n: number) => (n > 0 ? `+${n}%` : `${n}%`),
                onChange: setPriceAdjustPct,
                activeBtnClass: 'bg-[#1DD3B0] text-[#0D0F10] border-[#1DD3B0]',
              },
              {
                label: language === 'hi' ? 'थोक खरीद में बचत' : 'Supplier Bulk Cost Savings',
                valueText: `-${wholesaleNegotiationPct}% cost`,
                accentClass: 'text-[#5A7800] dark:text-[#C8EA60]',
                value: wholesaleNegotiationPct,
                min: 0,
                max: 10,
                step: 1,
                presets: [0, 2, 5, 8, 10],
                formatPreset: (n: number) => `-${n}%`,
                onChange: setWholesaleNegotiationPct,
                activeBtnClass: 'bg-[#C8EA60] text-[#0D0F10] border-[#C8EA60]',
              },
              {
                label: language === 'hi' ? 'अतिरिक्त स्टॉक खरीद' : 'Extra Stock Purchase Buffer',
                valueText: `+${bulkBuyBoostPct}% (₹${sim.extraStockSpend.toLocaleString('en-IN')})`,
                accentClass: 'text-[#B59214] dark:text-[#E9C846]',
                value: bulkBuyBoostPct,
                min: 0,
                max: 50,
                step: 5,
                presets: [0, 10, 20, 30, 50],
                formatPreset: (n: number) => `+${n}%`,
                onChange: setBulkBuyBoostPct,
                activeBtnClass: 'bg-[#E9C846] text-[#0D0F10] border-[#E9C846]',
              },
            ].map((ctrl) => (
              <div
                key={ctrl.label}
                className="rounded-xl border border-slate-200 dark:border-[#24292E] bg-slate-50/70 dark:bg-[#111417] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-[#D5DBE3]">
                    {ctrl.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => ctrl.onChange(Math.max(ctrl.min, ctrl.value - ctrl.step))}
                      aria-label={`Decrease ${ctrl.label}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 dark:border-[#2E343E] bg-white dark:bg-[#191D22] font-bold text-slate-700 dark:text-white hover:border-[#0097B2] cursor-pointer"
                    >
                      −
                    </button>
                    <span className={`min-w-[64px] text-center font-mono font-bold tabular-nums ${ctrl.accentClass}`}>
                      {ctrl.valueText}
                    </span>
                    <button
                      type="button"
                      onClick={() => ctrl.onChange(Math.min(ctrl.max, ctrl.value + ctrl.step))}
                      aria-label={`Increase ${ctrl.label}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 dark:border-[#2E343E] bg-white dark:bg-[#191D22] font-bold text-slate-700 dark:text-white hover:border-[#0097B2] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {ctrl.presets.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => ctrl.onChange(p)}
                      className={`rounded-lg border py-1 text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                        ctrl.value === p
                          ? ctrl.activeBtnClass
                          : 'border-slate-200 dark:border-[#262C34] bg-white dark:bg-[#171A1F] text-slate-600 dark:text-[#9AA3B2] hover:border-[#0097B2]/60'
                      }`}
                    >
                      {ctrl.formatPreset(p)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 dark:bg-[#111417] p-3 text-[11px] text-slate-500 dark:text-[#8E98A4]">
            <Info className="h-4 w-4 text-[#0097B2] shrink-0 mt-0.5" />
            <span>
              Simple estimate of how customer demand may respond for your {activeItems.length} active store items.
            </span>
          </div>
        </div>

        {/* Visual Comparison Chart */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-[#24292E] bg-white dark:bg-[#15181C] p-5 flex flex-col justify-between space-y-5">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#C8EA60]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Actual vs Simulated 30-Day Comparison</h2>
          </div>

          <div className="space-y-5">
            {[
              { label: 'Actual Monthly Revenue', val: sim.baseMonthlyRev, color: '#4B5563', tag: 'ACTUAL' },
              { label: 'Forecast Monthly Revenue', val: sim.simMonthlyRev, color: '#0097B2', tag: 'FORECAST' },
              { label: 'Actual Gross Profit', val: sim.baseProfit, color: '#64748B', tag: 'ACTUAL' },
              { label: 'Forecast Gross Profit', val: sim.simProfit, color: '#1DD3B0', tag: 'FORECAST' },
            ].map((bar) => {
              const pct = Math.max(8, Math.round((Math.max(0, bar.val) / maxBar) * 100));
              return (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-[#E2E8F0]">{bar.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          bar.tag === 'FORECAST'
                            ? 'bg-[#0097B2]/20 text-[#0097B2] dark:text-[#1DD3B0]'
                            : 'bg-slate-200 dark:bg-[#232830] text-slate-600 dark:text-[#9AA3AE]'
                        }`}
                      >
                        {bar.tag}
                      </span>
                    </div>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      ₹{bar.val.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 dark:bg-[#1D2228] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
