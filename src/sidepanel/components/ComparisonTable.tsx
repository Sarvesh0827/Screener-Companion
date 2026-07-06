import { useState } from 'react';
import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';
import { computeYoYGrowth, computeQoQGrowth } from '../utils/metrics';
import { Sparkline } from './Sparkline';
import { METRIC_KEY_MAP } from '../../parser/selectors';

function parsePeriod(p: string): number {
  if (p === 'TTM') return Infinity;
  const parts = p.split(' ');
  if (parts.length === 2) {
    const months: Record<string, number> = {
      jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
      jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
    };
    const month = months[parts[0].toLowerCase()] || 0;
    const year = parseInt(parts[1]) || 0;
    return year * 100 + month;
  }
  return 0;
}

export function ComparisonTable() {
  const { companyA, companyB } = useComparisonStore();
  const { periodType } = useSettingsStore();

  const [heatmapMode, setHeatmapMode] = useState<'none' | 'yoy' | 'qoq'>('none');

  if (!companyA) {
    return (
      <div className="text-center py-12 text-zinc-500">
        <p className="text-sm">Select at least Company A to view financials.</p>
      </div>
    );
  }

  const financialsA = periodType === 'quarterly' ? companyA.quarterly : companyA.annual;
  const financialsB = companyB ? (periodType === 'quarterly' ? companyB.quarterly : companyB.annual) : null;

  // Align periods
  const periodsA = financialsA.periods || [];
  const periodsB = financialsB?.periods || [];
  const allPeriods = Array.from(new Set([...periodsA, ...periodsB])).sort((a, b) => parsePeriod(a) - parsePeriod(b));

  const getHeatmapClass = (val: number | null) => {
    if (val === null) return 'bg-transparent text-white';
    if (val > 20) return 'bg-emerald-950/80 text-emerald-300 font-semibold';
    if (val > 5) return 'bg-emerald-900/30 text-emerald-400';
    if (val < -20) return 'bg-rose-950/80 text-rose-300 font-semibold';
    if (val < -5) return 'bg-rose-900/30 text-rose-400';
    return 'bg-transparent text-white';
  };

  const getMetricRowData = (key: string) => {
    const rowA = financialsA.metrics.find(m => m.key === key);
    const rowB = financialsB?.metrics.find(m => m.key === key);

    const pYears = periodType === 'quarterly' ? 4 : 1;
    const yoyA = rowA ? computeYoYGrowth(rowA.values, pYears) : [];
    const yoyB = rowB ? computeYoYGrowth(rowB.values, pYears) : [];
    const qoqA = rowA ? computeQoQGrowth(rowA.values) : [];
    const qoqB = rowB ? computeQoQGrowth(rowB.values) : [];

    const getFormattedValueAndClass = (
      periodsList: string[],
      values: (number | null)[],
      yoyVals: (number | null)[],
      qoqVals: (number | null)[],
      period: string
    ) => {
      const idx = periodsList.indexOf(period);
      if (idx === -1) return { display: '-', bgClass: 'text-zinc-600' };
      const val = values[idx];
      if (val === null) return { display: '-', bgClass: 'text-zinc-600' };

      let bgClass = '';
      if (heatmapMode === 'yoy') {
        bgClass = getHeatmapClass(yoyVals[idx]);
      } else if (heatmapMode === 'qoq') {
        bgClass = getHeatmapClass(qoqVals[idx]);
      }

      const formattedVal = val.toLocaleString('en-IN', {
        maximumFractionDigits: 1
      });

      return { display: formattedVal, bgClass };
    };

    return {
      label: rowA?.label || key,
      rowAValues: rowA?.values || [],
      rowBValues: rowB?.values || [],
      getCellDataA: (period: string) => getFormattedValueAndClass(periodsA, rowA?.values || [], yoyA, qoqA, period),
      getCellDataB: (period: string) => getFormattedValueAndClass(periodsB, rowB?.values || [], yoyB, qoqB, period),
    };
  };

  const metricKeys = Object.values(METRIC_KEY_MAP).map(m => m.key);

  return (
    <div className="flex flex-col gap-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-zinc-400">
          Financials Table ({periodType === 'quarterly' ? 'Quarterly' : 'Annual'})
        </h3>
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 p-0.5 rounded-lg">
          {(['none', 'yoy', 'qoq'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => setHeatmapMode(mode)}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer uppercase tracking-wider
                ${heatmapMode === mode
                  ? 'bg-zinc-800 text-green-400 border border-zinc-700/80 shadow-md shadow-black/20'
                  : 'text-zinc-500 hover:text-zinc-300'
                }`}
            >
              {mode === 'none' ? 'Plain' : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Table Wrapper */}
      <div className="overflow-x-auto border border-zinc-800/80 rounded-xl max-w-full shadow-lg shadow-black/20">
        <table className="min-w-full border-collapse text-left text-xs bg-zinc-900/20">
          <thead>
            <tr className="bg-zinc-900/70 border-b border-zinc-800 text-[10px] text-zinc-500 font-bold uppercase tracking-wider">
              <th className="p-3 font-semibold sticky left-0 bg-zinc-900 border-r border-zinc-850 z-10 min-w-[130px]">
                Metric
              </th>
              {companyB && (
                <th className="p-1 text-center border-r border-zinc-850 bg-zinc-900/80 font-bold text-zinc-400">
                  Ref
                </th>
              )}
              {allPeriods.map((period) => (
                <th key={period} className="p-3 text-right font-semibold min-w-[80px] text-zinc-400">
                  {period}
                </th>
              ))}
              <th className="p-3 text-center font-semibold min-w-[95px] text-zinc-400">
                Trend
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {metricKeys.map((key) => {
              const rowData = getMetricRowData(key);

              return (
                <optgroup key={key} label={rowData.label} className="contents">
                  {/* Company A row */}
                  <tr className="hover:bg-zinc-800/20 transition-colors">
                    <td className="p-3 font-medium text-zinc-200 sticky left-0 bg-zinc-900 border-r border-zinc-850 z-10">
                      {rowData.label}
                    </td>
                    {companyB && (
                      <td className="p-1 text-center font-bold text-emerald-400 border-r border-zinc-850 bg-zinc-900/40">
                        A
                      </td>
                    )}
                    {allPeriods.map((period) => {
                      const { display, bgClass } = rowData.getCellDataA(period);
                      return (
                        <td key={period} className={`p-3 text-right font-mono transition-colors ${bgClass}`}>
                          {display}
                        </td>
                      );
                    })}
                    <td className="p-2 text-center bg-zinc-900/10">
                      <Sparkline values={rowData.rowAValues} />
                    </td>
                  </tr>

                  {/* Company B row if present */}
                  {companyB && (
                    <tr className="hover:bg-zinc-800/25 transition-colors border-b border-zinc-800/60 bg-zinc-950/10">
                      <td className="p-3 text-zinc-400 pl-5 sticky left-0 bg-zinc-900 border-r border-zinc-800 z-10 italic">
                        ↳ <span className="text-[10px] text-zinc-500">vs B</span>
                      </td>
                      <td className="p-1 text-center font-bold text-blue-400 border-r border-zinc-850 bg-zinc-900/40">
                        B
                      </td>
                      {allPeriods.map((period) => {
                        const { display, bgClass } = rowData.getCellDataB(period);
                        return (
                          <td key={period} className={`p-3 text-right font-mono transition-colors ${bgClass}`}>
                            {display}
                          </td>
                        );
                      })}
                      <td className="p-2 text-center bg-zinc-900/10">
                        <Sparkline values={rowData.rowBValues} />
                      </td>
                    </tr>
                  )}
                </optgroup>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
