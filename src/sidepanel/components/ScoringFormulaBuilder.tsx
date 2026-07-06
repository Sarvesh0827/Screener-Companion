import { useState, useMemo } from 'react';
import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';
import { computeCAGR, computeMarginStability } from '../utils/metrics';

interface SliderMetric {
  key: string;
  label: string;
  weight: number; // 0 to 100
  isInverted: boolean; // if lower is better
}

export function ScoringFormulaBuilder() {
  const { savedCompanies } = useComparisonStore();
  const { periodType } = useSettingsStore();

  const [sliders, setSliders] = useState<SliderMetric[]>([
    { key: 'sales_cagr', label: 'Sales CAGR (3 Yr)', weight: 30, isInverted: false },
    { key: 'profit_cagr', label: 'Net Profit CAGR (3 Yr)', weight: 30, isInverted: false },
    { key: 'opm_avg', label: 'OPM % Average', weight: 20, isInverted: false },
    { key: 'margin_stability', label: 'Margin Stability (Lower StdDev = Better)', weight: 10, isInverted: true },
    { key: 'interest_trend', label: 'Debt Proxy (Lower Interest Growth = Better)', weight: 10, isInverted: true }
  ]);

  const pYears = periodType === 'quarterly' ? 4 : 1;

  const handleSliderChange = (key: string, val: number) => {
    setSliders(prev => {
      const updated = prev.map(s => s.key === key ? { ...s, weight: val } : s);
      // Normalize other sliders so they sum up to 100, or let them sum up to 100 dynamically
      const sum = updated.reduce((a, b) => a + b.weight, 0);
      if (sum === 0) return updated;
      return updated.map(s => ({ ...s, weight: Math.round((s.weight / sum) * 100) }));
    });
  };

  // Recalculate ranked companies
  const rankedCompanies = useMemo(() => {
    if (savedCompanies.length === 0) return [];

    const computedList = savedCompanies.map(entry => {
      const financials = periodType === 'quarterly' ? entry.quarterly : entry.annual;
      const getVal = (k: string) => financials.metrics.find(m => m.key === k)?.values || [];

      const sales = getVal('sales');
      const profit = getVal('net_profit');
      const opm = getVal('opm_percent');
      const interest = getVal('interest');

      const sCagr = computeCAGR(sales, pYears, 3) ?? 0;
      const pCagr = computeCAGR(profit, pYears, 3) ?? 0;

      const opmValid = opm.filter((v): v is number => v !== null);
      const opmAvg = opmValid.length > 0 ? opmValid.reduce((a, b) => a + b, 0) / opmValid.length : 0;

      const marginStab = computeMarginStability(opm, 8) ?? 100; // default large if null

      const intGrowth = computeCAGR(interest, pYears, 3) ?? 0; // interest CAGR

      return {
        companyName: financials.companyName,
        screenerUrl: financials.screenerUrl,
        raw: {
          sales_cagr: sCagr,
          profit_cagr: pCagr,
          opm_avg: opmAvg,
          margin_stability: marginStab,
          interest_trend: intGrowth
        } as Record<string, number>
      };
    });

    // Min-Max normalization per metric across all companies
    const minMax: Record<string, { min: number; max: number }> = {};
    sliders.forEach(slider => {
      const vals = computedList.map(c => c.raw[slider.key]);
      minMax[slider.key] = {
        min: Math.min(...vals),
        max: Math.max(...vals)
      };
    });

    const listWithScores = computedList.map(c => {
      let finalScore = 0;

      sliders.forEach(slider => {
        const { min, max } = minMax[slider.key];
        const val = c.raw[slider.key];
        const range = max - min === 0 ? 1 : max - min;
        
        let normalized = (val - min) / range;
        if (slider.isInverted) {
          normalized = 1 - normalized;
        }

        finalScore += normalized * (slider.weight / 100);
      });

      return {
        ...c,
        score: finalScore * 100
      };
    });

    return listWithScores.sort((a, b) => b.score - a.score);
  }, [savedCompanies, sliders, periodType]);

  const totalWeight = sliders.reduce((a, b) => a + b.weight, 0);

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-bold text-zinc-100">Scoring Formula Builder</h3>
        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
          Assign weights to rank all saved companies. Sliders auto-normalize to 100%.
        </p>
      </div>

      {/* Sliders Grid */}
      <div className="bg-zinc-900/50 border border-zinc-800/80 p-4 rounded-xl space-y-4">
        {sliders.map(slider => (
          <div key={slider.key} className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-medium text-zinc-300">{slider.label}</span>
              <span className="text-xs font-bold font-mono text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-900/60">
                {slider.weight}%
              </span>
            </div>
            <div className="relative">
              <input
                type="range"
                min="0"
                max="100"
                value={slider.weight}
                onChange={(e) => handleSliderChange(slider.key, parseInt(e.target.value))}
                className="w-full cursor-pointer h-1.5 rounded-full appearance-none bg-zinc-800"
                style={{ accentColor: '#10b981' }}
              />
            </div>
          </div>
        ))}
        <div className="pt-2 border-t border-zinc-800 text-[10px] text-zinc-600 flex justify-between">
          <span>Weights auto-normalize</span>
          <span className={`font-bold font-mono ${totalWeight === 100 ? 'text-emerald-500' : 'text-amber-500'}`}>
            Total: {totalWeight}%
          </span>
        </div>
      </div>

      {/* Ranked Output */}
      <div>
        <h4 className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mb-3">
          Ranked Companies
        </h4>
        {rankedCompanies.length === 0 ? (
          <div className="text-center py-10 text-xs text-zinc-600 border border-dashed border-zinc-800 rounded-xl">
            <p className="text-3xl mb-2">🏆</p>
            <p>No saved companies yet.</p>
            <p className="text-zinc-700 mt-1">Open screener.in and click Compare on a company page.</p>
          </div>
        ) : (
          <div className="border border-zinc-800/80 rounded-xl overflow-hidden divide-y divide-zinc-800/60 bg-zinc-900/20">
            {rankedCompanies.map((c, idx) => (
              <div key={c.screenerUrl} className={`px-4 py-3 flex justify-between items-center text-xs hover:bg-zinc-800/20 transition-colors ${idx === 0 ? 'bg-emerald-950/20' : ''}`}>
                <div className="flex items-center gap-2.5">
                  <span className="text-base w-5 text-center">{medals[idx] || `#${idx + 1}`}</span>
                  <div>
                    <p className="font-semibold text-zinc-100">{c.companyName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-20 bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${idx === 0 ? 'bg-emerald-500' : idx === 1 ? 'bg-blue-500' : 'bg-zinc-500'}`}
                      style={{ width: `${c.score}%` }}
                    />
                  </div>
                  <span className={`font-bold font-mono w-10 text-right ${idx === 0 ? 'text-emerald-400' : 'text-zinc-400'}`}>
                    {c.score.toFixed(1)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
