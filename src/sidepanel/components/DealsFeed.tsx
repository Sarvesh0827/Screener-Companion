import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCompanyKey } from '../../events/companyKey';
import { fetchOfficialExchangeDeals, getOfficialDealSourceLinks } from '../../events/sources/exchangeDeals';
import type { CompanyFinancials } from '../../parser/types';
import { useComparisonStore } from '../store/comparisonStore';
import { useDealsStore } from '../store/dealsStore';
import { ResearchEmptyState } from './ResearchEmptyState';

type DealFilter = 'all' | 'bulk' | 'block';
type LookbackDays = 30 | 90 | 180 | 365;

const LOOKBACK_OPTIONS: { label: string; days: LookbackDays }[] = [
  { label: '1M', days: 30 },
  { label: '3M', days: 90 },
  { label: '6M', days: 180 },
  { label: '1Y', days: 365 },
];

function formatDealValue(quantity: number | null, price: number | null) {
  if (quantity === null || price === null) return '-';
  const value = quantity * price;
  if (value >= 10_000_000) return `₹${(value / 10_000_000).toFixed(2)} cr`;
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function getWindowRange(lookbackDays: LookbackDays) {
  const to = new Date();
  const from = new Date(to.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  return {
    from,
    to,
    fromIso: from.toISOString().slice(0, 10),
    toIso: to.toISOString().slice(0, 10),
  };
}

async function fetchDealsThroughExtension(financials: CompanyFinancials, from: Date, to: Date) {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'FETCH_OFFICIAL_EXCHANGE_DEALS',
        payload: {
          financials,
          from: from.toISOString(),
          to: to.toISOString(),
        },
      });

      if (response?.success && response.payload) {
        return response.payload;
      }

      if (response?.error) {
        throw new Error(response.error);
      }
    } catch (err) {
      console.warn('[Screener Companion] Background NSE deal fetch failed, falling back to direct fetch:', err);
    }
  }

  return fetchOfficialExchangeDeals(financials, { from, to });
}

export function DealsFeed() {
  const { companyA, companyB } = useComparisonStore();
  const { deals, isLoading, error, loadDealsForCompanyKeys, importDeals, clearLoadedDeals } = useDealsStore();
  const [filter, setFilter] = useState<DealFilter>('all');
  const [lookbackDays, setLookbackDays] = useState<LookbackDays>(365);
  const [refreshing, setRefreshing] = useState(false);
  const [tradeStatus, setTradeStatus] = useState('');
  const [attemptedKey, setAttemptedKey] = useState('');

  const selectedFinancials = useMemo(() => [
    companyA?.quarterly ?? null,
    companyB?.quarterly ?? null,
  ].filter((item): item is CompanyFinancials => item !== null), [companyA, companyB]);

  useEffect(() => {
    const companyKeys = selectedFinancials.map((financials) => getCompanyKey(financials));
    if (companyKeys.length === 0) {
      clearLoadedDeals();
      return;
    }
    loadDealsForCompanyKeys(companyKeys);
  }, [clearLoadedDeals, loadDealsForCompanyKeys, selectedFinancials]);

  const primaryFinancials = companyA?.quarterly ?? null;
  const primaryKey = primaryFinancials ? getCompanyKey(primaryFinancials) : '';

  const refreshOfficialDeals = useCallback(async (financials: CompanyFinancials | null) => {
    if (!financials) return;

    setRefreshing(true);
    setTradeStatus(`Checking official NSE bulk/block deals for the last ${lookbackDays === 365 ? '1Y' : `${lookbackDays}D`}...`);

    try {
      const { from, to } = getWindowRange(lookbackDays);
      const result = await fetchDealsThroughExtension(financials, from, to);

      if (result.deals.length > 0) {
        await importDeals(result.deals);
      }

      setTradeStatus(result.message);
    } catch (err) {
      setTradeStatus(err instanceof Error ? err.message : 'Could not refresh official exchange deals.');
    } finally {
      setRefreshing(false);
    }
  }, [importDeals, lookbackDays]);

  useEffect(() => {
    if (!primaryFinancials || !primaryKey || attemptedKey === primaryKey || deals.length > 0) return;
    setAttemptedKey(primaryKey);
    refreshOfficialDeals(primaryFinancials);
  }, [attemptedKey, deals.length, primaryFinancials, primaryKey, refreshOfficialDeals]);

  useEffect(() => {
    setTradeStatus('');
  }, [lookbackDays, primaryKey]);

  const activeWindow = useMemo(() => getWindowRange(lookbackDays), [lookbackDays]);
  const visibleDeals = deals.filter((deal) => {
    const dealDate = deal.date.slice(0, 10);
    const matchesWindow = dealDate >= activeWindow.fromIso && dealDate <= activeWindow.toIso;
    const matchesType = filter === 'all' || deal.dealType === filter;
    return matchesWindow && matchesType;
  });
  const officialLinks = getOfficialDealSourceLinks();

  if (!companyA) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-center">
        <p className="text-sm font-semibold text-zinc-500">Select a company to view bulk and block deals.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Bulk / Block Deals</h3>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
              {isLoading ? 'Loading saved deal feed.' : `${visibleDeals.length} deals shown · official NSE window ${LOOKBACK_OPTIONS.find((option) => option.days === lookbackDays)?.label ?? '1Y'}.`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              {LOOKBACK_OPTIONS.map((option) => (
                <button
                  key={option.days}
                  onClick={() => setLookbackDays(option.days)}
                  className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                    lookbackDays === option.days ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => refreshOfficialDeals(primaryFinancials)}
              disabled={refreshing || !primaryFinancials}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-[10px] font-bold uppercase text-zinc-400 transition-colors hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {refreshing ? 'Checking' : 'Refresh'}
            </button>
            <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              {(['all', 'bulk', 'block'] as const).map((nextFilter) => (
                <button
                  key={nextFilter}
                  onClick={() => setFilter(nextFilter)}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase transition-colors ${
                    filter === nextFilter ? 'bg-emerald-700 text-white' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {nextFilter}
                </button>
              ))}
            </div>
          </div>
        </div>
        {error && <p className="mt-2 text-[11px] font-semibold text-amber-400">{error}</p>}
        {tradeStatus && <p className="mt-2 text-[11px] font-semibold text-zinc-500">{tradeStatus}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={officialLinks.nse} target="_blank" rel="noopener noreferrer" className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[10px] font-bold uppercase text-zinc-500 hover:text-zinc-200">
            NSE Archive
          </a>
          <a href={officialLinks.bseBulk} target="_blank" rel="noopener noreferrer" className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[10px] font-bold uppercase text-zinc-500 hover:text-zinc-200">
            BSE Bulk
          </a>
          <a href={officialLinks.bseBlock} target="_blank" rel="noopener noreferrer" className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[10px] font-bold uppercase text-zinc-500 hover:text-zinc-200">
            BSE Block
          </a>
        </div>
      </div>

      {visibleDeals.length === 0 ? (
        <ResearchEmptyState
          title="No bulk/block deals loaded yet."
          detail={tradeStatus || "This tab uses official NSE/BSE exchange sources, not Screener's locked Trades modal. If direct exchange fetch is blocked, open the official links or import an exchange-generated research payload from Settings."}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/40">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-900/70 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="p-3 font-bold">Date</th>
                <th className="p-3 font-bold">Type</th>
                <th className="p-3 font-bold">Party</th>
                <th className="p-3 font-bold">Side</th>
                <th className="p-3 text-right font-bold">Qty</th>
                <th className="p-3 text-right font-bold">Price</th>
                <th className="p-3 text-right font-bold">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-850">
              {visibleDeals.map((deal) => (
                <tr key={deal.id} className="hover:bg-zinc-900/40">
                  <td className="p-3 font-mono text-[11px] text-zinc-400">{deal.date.slice(0, 10)}</td>
                  <td className="p-3">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      deal.dealType === 'block'
                        ? 'border-rose-800/70 bg-rose-950/30 text-rose-300'
                        : 'border-amber-800/70 bg-amber-950/30 text-amber-300'
                    }`}>
                      {deal.dealType}
                    </span>
                  </td>
                  <td className="max-w-[180px] truncate p-3 font-semibold text-zinc-200">{deal.partyName}</td>
                  <td className={`p-3 font-bold uppercase ${
                    deal.side === 'buy' ? 'text-emerald-400' : deal.side === 'sell' ? 'text-rose-400' : 'text-zinc-500'
                  }`}>
                    {deal.side}
                  </td>
                  <td className="p-3 text-right font-mono text-zinc-400">{deal.quantity?.toLocaleString('en-IN') ?? '-'}</td>
                  <td className="p-3 text-right font-mono text-zinc-400">
                    {deal.price !== null ? `₹${deal.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '-'}
                  </td>
                  <td className="p-3 text-right font-mono font-semibold text-zinc-200">{formatDealValue(deal.quantity, deal.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
