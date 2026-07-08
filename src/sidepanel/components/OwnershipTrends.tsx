import { useEffect, useMemo } from 'react';
import { getCompanyKey } from '../../events/companyKey';
import type { CompanyFinancials } from '../../parser/types';
import type { PledgePoint, ShareholdingPoint } from '../../events/ownership';
import { useComparisonStore } from '../store/comparisonStore';
import { useOwnershipStore } from '../store/ownershipStore';
import { ResearchEmptyState } from './ResearchEmptyState';

const STACK_SEGMENTS: {
  key: keyof Pick<ShareholdingPoint, 'promoterPercent' | 'fiiPercent' | 'diiPercent' | 'mutualFundPercent' | 'publicPercent' | 'otherPercent'>;
  label: string;
  color: string;
}[] = [
  { key: 'promoterPercent', label: 'Promoter', color: '#10b981' },
  { key: 'fiiPercent', label: 'FII', color: '#3b82f6' },
  { key: 'diiPercent', label: 'DII', color: '#a855f7' },
  { key: 'mutualFundPercent', label: 'MF', color: '#f59e0b' },
  { key: 'publicPercent', label: 'Public', color: '#64748b' },
  { key: 'otherPercent', label: 'Other', color: '#52525b' },
];

function groupLatestShareholdingByPeriod(points: ShareholdingPoint[]) {
  const byPeriod = new Map<string, ShareholdingPoint>();
  points.forEach((point) => {
    const existing = byPeriod.get(point.period);
    if (!existing || point.date > existing.date) byPeriod.set(point.period, point);
  });
  return Array.from(byPeriod.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function groupLatestPledgeByPeriod(points: PledgePoint[]) {
  const byPeriod = new Map<string, PledgePoint>();
  points.forEach((point) => {
    const existing = byPeriod.get(point.period);
    if (!existing || point.date > existing.date) byPeriod.set(point.period, point);
  });
  return Array.from(byPeriod.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function formatPercent(value: number | null | undefined): string {
  return value === null || value === undefined ? '-' : `${value.toFixed(2)}%`;
}

function OwnershipBreakdownTooltip({ point, total }: { point: ShareholdingPoint; total: number }) {
  return (
    <div className="pointer-events-none absolute right-0 top-1/2 z-20 hidden w-56 -translate-y-1/2 rounded-lg border border-zinc-700 bg-zinc-950/95 p-3 shadow-2xl shadow-black/50 backdrop-blur group-hover:block group-focus-within:block">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-zinc-800 pb-2">
        <p className="text-[11px] font-bold text-zinc-100">{point.period}</p>
        <p className="text-[10px] font-semibold uppercase text-zinc-500">{point.source}</p>
      </div>
      <div className="space-y-1.5">
        {STACK_SEGMENTS.map((segment) => {
          const value = point[segment.key];
          const shareOfKnownTotal = value !== null && value !== undefined && total > 0
            ? `${((value / total) * 100).toFixed(1)}% of bar`
            : '';

          return (
            <div key={segment.key} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
                <span className="truncate">{segment.label}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[11px] font-bold text-zinc-100">{formatPercent(value)}</span>
                {shareOfKnownTotal && <span className="block text-[9px] font-medium text-zinc-600">{shareOfKnownTotal}</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 border-t border-zinc-800 pt-2 text-right text-[10px] font-semibold text-zinc-500">
        Known total {total.toFixed(2)}%
      </div>
    </div>
  );
}

function PledgeSparkline({ points }: { points: PledgePoint[] }) {
  const values = points
    .map((point) => point.pledgedPromoterHoldingPercent)
    .filter((value): value is number => value !== null);

  if (values.length < 2) {
    return <p className="text-[11px] font-semibold text-zinc-600">No pledge trend yet.</p>;
  }

  const width = 360;
  const height = 90;
  const max = Math.max(30, ...values);
  const step = width / Math.max(1, values.length - 1);
  const d = values
    .map((value, index) => {
      const x = index * step;
      const y = height - (value / max) * (height - 16) - 8;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full overflow-visible">
      <path d={d} fill="none" stroke="#fb7185" strokeWidth="2" />
      {values.map((value, index) => {
        const x = index * step;
        const y = height - (value / max) * (height - 16) - 8;
        return <circle key={`${value}-${index}`} cx={x} cy={y} r="3" fill="#09090b" stroke="#fb7185" strokeWidth="1.5" />;
      })}
    </svg>
  );
}

export function OwnershipTrends() {
  const { companyA, companyB } = useComparisonStore();
  const {
    shareholdingPoints,
    pledgePoints,
    isLoading,
    error,
    loadOwnershipForCompanyKeys,
    clearLoadedOwnership,
  } = useOwnershipStore();

  const selectedFinancials = useMemo(() => [
    companyA?.quarterly ?? null,
    companyB?.quarterly ?? null,
  ].filter((item): item is CompanyFinancials => item !== null), [companyA, companyB]);

  useEffect(() => {
    const companyKeys = selectedFinancials.map((financials) => getCompanyKey(financials));
    if (companyKeys.length === 0) {
      clearLoadedOwnership();
      return;
    }
    loadOwnershipForCompanyKeys(companyKeys);
  }, [clearLoadedOwnership, loadOwnershipForCompanyKeys, selectedFinancials]);

  const visibleShareholding = groupLatestShareholdingByPeriod(shareholdingPoints);
  const visiblePledge = groupLatestPledgeByPeriod(pledgePoints);

  if (!companyA) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-center">
        <p className="text-sm font-semibold text-zinc-500">Select a company to view ownership trends.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Ownership Trends</h3>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
              {isLoading ? 'Loading saved ownership data.' : `${visibleShareholding.length} shareholding periods saved.`}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            {STACK_SEGMENTS.map((segment) => (
              <span key={segment.key} className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: segment.color }} />
                {segment.label}
              </span>
            ))}
          </div>
        </div>
        {error && <p className="mt-2 text-[11px] font-semibold text-amber-400">{error}</p>}
      </div>

      {visibleShareholding.length === 0 ? (
        <ResearchEmptyState
          title="No shareholding data loaded yet."
          detail="Open this extension on the actual Screener company page to auto-read the Shareholding Pattern table, or import a research payload from Settings."
        />
      ) : (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
          <div className="space-y-3">
            {visibleShareholding.map((point) => {
              const total = STACK_SEGMENTS.reduce((sum, segment) => sum + (point[segment.key] ?? 0), 0) || 100;
              return (
                <div key={`${point.companyKey}-${point.period}`} className="group relative grid grid-cols-[72px_1fr] items-center gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-zinc-300">{point.period}</p>
                    <p className="text-[9px] uppercase tracking-wide text-zinc-600">{point.source}</p>
                  </div>
                  <div
                    tabIndex={0}
                    aria-label={`${point.period} ownership breakdown`}
                    className="h-5 overflow-hidden rounded-full border border-zinc-800 bg-zinc-900 outline-none ring-0 transition-colors group-hover:border-zinc-700 focus:border-emerald-700"
                  >
                    <div className="flex h-full">
                      {STACK_SEGMENTS.map((segment) => {
                        const value = point[segment.key] ?? 0;
                        return (
                          <div
                            key={segment.key}
                            style={{ width: `${(value / total) * 100}%`, backgroundColor: segment.color }}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <OwnershipBreakdownTooltip point={point} total={total} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Promoter Pledge</h4>
          <span className="text-[10px] font-semibold text-zinc-500">{visiblePledge.length} periods</span>
        </div>
        <PledgeSparkline points={visiblePledge} />
      </div>
    </div>
  );
}
