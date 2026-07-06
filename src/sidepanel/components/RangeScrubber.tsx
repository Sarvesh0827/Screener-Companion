import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';

function parsePeriod(p: string): number {
  if (p === 'TTM') return Infinity;
  const parts = p.split(' ');
  if (parts.length === 2) {
    const months: Record<string, number> = {
      jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
      jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
    };
    const month = months[parts[0].toLowerCase()] || 0;
    const year = parseInt(parts[1]) || 0;
    return year * 100 + month;
  }
  return 0;
}

export function RangeScrubber() {
  const { companyA, companyB, dateRange, setDateRange } = useComparisonStore();
  const { periodType } = useSettingsStore();

  const compA = companyA
    ? periodType === 'quarterly' ? companyA.quarterly : companyA.annual
    : null;
  const compB = companyB
    ? periodType === 'quarterly' ? companyB.quarterly : companyB.annual
    : null;

  if (!compA) return null;

  const periodsA = compA.periods || [];
  const periodsB = compB?.periods || [];
  const allPeriods = Array.from(new Set([...periodsA, ...periodsB]))
    .sort((a, b) => parsePeriod(a) - parsePeriod(b));

  if (allPeriods.length < 2) return null;

  const currentStart = dateRange ? dateRange[0] : allPeriods[0];
  const currentEnd = dateRange ? dateRange[1] : allPeriods[allPeriods.length - 1];

  const handleStartChange = (val: string) => {
    if (parsePeriod(val) > parsePeriod(currentEnd)) {
      setDateRange([val, val]);
    } else {
      setDateRange([val, currentEnd]);
    }
  };

  const handleEndChange = (val: string) => {
    if (parsePeriod(val) < parsePeriod(currentStart)) {
      setDateRange([val, val]);
    } else {
      setDateRange([currentStart, val]);
    }
  };

  return (
    <div className="bg-zinc-900/60 border-t border-zinc-800/80 px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <svg className="w-3 h-3 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
            Timeline Filter
          </span>
        </div>
        {dateRange && (
          <button
            onClick={() => setDateRange(null)}
            className="text-[10px] font-semibold text-emerald-500 hover:text-emerald-400 transition-colors cursor-pointer"
          >
            Reset ×
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-semibold text-zinc-600 uppercase tracking-wider">From</span>
          <select
            value={currentStart}
            onChange={(e) => handleStartChange(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 hover:border-zinc-600 rounded-md px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-700 transition-colors cursor-pointer"
          >
            {allPeriods.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-semibold text-zinc-600 uppercase tracking-wider">To</span>
          <select
            value={currentEnd}
            onChange={(e) => handleEndChange(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 hover:border-zinc-600 rounded-md px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-700 transition-colors cursor-pointer"
          >
            {allPeriods.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
