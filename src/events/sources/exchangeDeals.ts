import type { CompanyFinancials } from '../../parser/types';
import { normalizeMarketDealRows } from './deals';
import type { MarketDeal } from '../deals';
import { getCompanyKey } from '../companyKey';

const NSE_DEALS_ARCHIVE_URL = 'https://www.nseindia.com/report-detail/display-bulk-and-block-deals';
const BSE_BULK_DEALS_URL = 'https://www.bseindia.com/markets/equity/EQReports/bulk_deals';
const BSE_BLOCK_DEALS_URL = 'https://www.bseindia.com/markets/equity/EQReports/block_deals';
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

type UnknownRecord = Record<string, unknown>;

interface FetchExchangeDealsOptions {
  from?: Date;
  to?: Date;
  fetcher?: typeof fetch;
}

export interface ExchangeDealFetchResult {
  deals: MarketDeal[];
  status: 'success' | 'missing-symbol' | 'blocked' | 'http-error' | 'no-data' | 'network-error';
  message: string;
  sourceUrl: string;
  fromDate?: string;
  toDate?: string;
}

export function getOfficialDealSourceLinks() {
  return {
    nse: NSE_DEALS_ARCHIVE_URL,
    bseBulk: BSE_BULK_DEALS_URL,
    bseBlock: BSE_BLOCK_DEALS_URL,
  };
}

function formatNseDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function formatIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getRecords(payload: unknown): UnknownRecord[] {
  if (Array.isArray(payload)) return payload.filter((item): item is UnknownRecord => typeof item === 'object' && item !== null);
  if (!payload || typeof payload !== 'object') return [];

  const record = payload as UnknownRecord;
  const data = record.data;
  if (Array.isArray(data)) return data.filter((item): item is UnknownRecord => typeof item === 'object' && item !== null);

  return [];
}

function normalizeNseDealRows(
  rows: UnknownRecord[],
  financials: CompanyFinancials,
  dealType: MarketDeal['dealType'],
  sourceUrl: string
) {
  return normalizeMarketDealRows(rows, {
    companyKey: getCompanyKey(financials),
    companyName: financials.companyName,
    nseSymbol: financials.nseSymbol,
    bseCode: financials.bseCode,
    screenerUrl: financials.screenerUrl,
    exchange: 'nse',
    fallbackDealType: dealType,
    sourceUrl,
  });
}

function looksLikeBlockedHtml(text: string): boolean {
  return /^<!doctype html>|^<html/i.test(text.trim()) || text.includes('noindex, nofollow');
}

async function fetchNseDealType(
  financials: CompanyFinancials,
  dealType: MarketDeal['dealType'],
  options: FetchExchangeDealsOptions
): Promise<ExchangeDealFetchResult> {
  const to = options.to ?? new Date();
  const from = options.from ?? new Date(to.getTime() - ONE_YEAR_MS);
  const fromDate = formatIsoDay(from);
  const toDate = formatIsoDay(to);

  if (!financials.nseSymbol) {
    return {
      deals: [],
      status: 'missing-symbol',
      message: 'NSE symbol is missing, so NSE bulk/block deals cannot be queried.',
      sourceUrl: NSE_DEALS_ARCHIVE_URL,
      fromDate,
      toDate,
    };
  }

  const fetcher = options.fetcher ?? fetch;
  const url = new URL('https://www.nseindia.com/api/historicalOR/bulk-block-short-deals');
  url.searchParams.set('optionType', dealType === 'bulk' ? 'bulk_deals' : 'block_deals');
  url.searchParams.set('symbol', financials.nseSymbol);
  url.searchParams.set('from', formatNseDate(from));
  url.searchParams.set('to', formatNseDate(to));

  try {
    const response = await fetcher(url.toString(), {
      credentials: 'include',
      headers: {
        Accept: 'application/json, text/plain, */*',
        Referer: NSE_DEALS_ARCHIVE_URL,
      },
    });

    const text = await response.text();

    if (!response.ok) {
      return {
        deals: [],
        status: 'http-error',
        message: `NSE ${dealType} deals request failed with HTTP ${response.status}.`,
        sourceUrl: NSE_DEALS_ARCHIVE_URL,
        fromDate,
        toDate,
      };
    }

    if (looksLikeBlockedHtml(text)) {
      return {
        deals: [],
        status: 'blocked',
        message: `NSE returned an HTML guard page instead of ${dealType} deal JSON. Open the official NSE archive link or use the local ingestion script/Bright Data fallback.`,
        sourceUrl: NSE_DEALS_ARCHIVE_URL,
        fromDate,
        toDate,
      };
    }

    const payload = JSON.parse(text);
    const deals = normalizeNseDealRows(getRecords(payload), financials, dealType, NSE_DEALS_ARCHIVE_URL);
    return {
      deals,
      status: deals.length > 0 ? 'success' : 'no-data',
      message: deals.length > 0
        ? `Loaded ${deals.length} ${dealType} deal${deals.length === 1 ? '' : 's'} from NSE for ${fromDate} to ${toDate}.`
        : `No NSE ${dealType} deals found for ${financials.nseSymbol} from ${fromDate} to ${toDate}.`,
      sourceUrl: NSE_DEALS_ARCHIVE_URL,
      fromDate,
      toDate,
    };
  } catch (error) {
    return {
      deals: [],
      status: 'network-error',
      message: error instanceof Error ? error.message : `Could not fetch NSE ${dealType} deals.`,
      sourceUrl: NSE_DEALS_ARCHIVE_URL,
      fromDate,
      toDate,
    };
  }
}

export async function fetchOfficialExchangeDeals(
  financials: CompanyFinancials,
  options: FetchExchangeDealsOptions = {}
): Promise<ExchangeDealFetchResult> {
  const [bulkResult, blockResult] = await Promise.all([
    fetchNseDealType(financials, 'bulk', options),
    fetchNseDealType(financials, 'block', options),
  ]);

  const dealsById = new Map<string, MarketDeal>();
  [...bulkResult.deals, ...blockResult.deals].forEach((deal) => dealsById.set(deal.id, deal));
  const deals = Array.from(dealsById.values()).sort((a, b) => b.date.localeCompare(a.date));

  if (deals.length > 0) {
    return {
      deals,
      status: 'success',
      message: `Loaded ${deals.length} official NSE bulk/block deal${deals.length === 1 ? '' : 's'} from ${bulkResult.fromDate ?? blockResult.fromDate} to ${bulkResult.toDate ?? blockResult.toDate}.`,
      sourceUrl: NSE_DEALS_ARCHIVE_URL,
      fromDate: bulkResult.fromDate ?? blockResult.fromDate,
      toDate: bulkResult.toDate ?? blockResult.toDate,
    };
  }

  const blocked = [bulkResult, blockResult].find((result) => result.status === 'blocked');
  if (blocked) return blocked;

  return {
    deals: [],
    status: bulkResult.status === 'missing-symbol' && blockResult.status === 'missing-symbol' ? 'missing-symbol' : 'no-data',
    message: `No official NSE bulk/block deals found for ${financials.nseSymbol || financials.companyName} from ${bulkResult.fromDate ?? 'selected start'} to ${bulkResult.toDate ?? 'selected end'}. Use the official links for manual verification or import an exchange-generated payload.`,
    sourceUrl: NSE_DEALS_ARCHIVE_URL,
    fromDate: bulkResult.fromDate ?? blockResult.fromDate,
    toDate: bulkResult.toDate ?? blockResult.toDate,
  };
}
