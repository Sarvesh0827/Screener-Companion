import type { CompanyFinancials } from '../../parser/types';
import { normalizeAnnouncementEvents, type ExchangeAnnouncementInput } from './announcements';
import type { CompanyEvent } from '../types';

interface FetchAnnouncementsOptions {
  from?: Date;
  to?: Date;
  fetcher?: typeof fetch;
}

type UnknownRecord = Record<string, unknown>;

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function getText(record: UnknownRecord, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number') return String(value);
  }
  return '';
}

function getRecords(payload: unknown): UnknownRecord[] {
  if (Array.isArray(payload)) return payload.filter((item): item is UnknownRecord => typeof item === 'object' && item !== null);
  if (!payload || typeof payload !== 'object') return [];

  const record = payload as UnknownRecord;
  const candidateKeys = ['Table', 'table', 'data', 'announcements'];
  for (const key of candidateKeys) {
    const value = record[key];
    if (Array.isArray(value)) {
      return value.filter((item): item is UnknownRecord => typeof item === 'object' && item !== null);
    }
  }

  return [];
}

function toIsoDate(value: string): string {
  if (!value) return new Date().toISOString();

  const directDate = new Date(value);
  if (!Number.isNaN(directDate.getTime())) return directDate.toISOString();

  const dmy = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    const [, day, month, year] = dmy;
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toISOString();
  }

  return new Date().toISOString();
}

function formatBseDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function formatNseDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function buildDateWindow(options: FetchAnnouncementsOptions) {
  const to = options.to ?? new Date();
  const from = options.from ?? new Date(to.getTime() - ONE_YEAR_MS);
  return { from, to };
}

async function fetchJson(url: URL, fetcher: typeof fetch) {
  const response = await fetcher(url.toString(), {
    credentials: 'include',
    headers: {
      Accept: 'application/json, text/plain, */*',
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed ${response.status}: ${url.hostname}`);
  }

  return response.json();
}

export function parseNseAnnouncementRows(
  rows: UnknownRecord[],
  financials: CompanyFinancials
): ExchangeAnnouncementInput[] {
  return rows
    .map((row): ExchangeAnnouncementInput | null => {
      const title = getText(row, ['desc', 'subject', 'sm_name', 'headline']);
      const date = getText(row, ['an_dt', 'sort_date', 'date', 'announcementDate']);
      const attachment = getText(row, ['attchmntFile', 'attachment', 'fileUrl']);

      if (!title || !date) return null;

      return {
        source: 'nse' as const,
        companyName: financials.companyName,
        nseSymbol: financials.nseSymbol,
        bseCode: financials.bseCode,
        screenerUrl: financials.screenerUrl,
        date: toIsoDate(date),
        title,
        summary: getText(row, ['attchmntText', 'details', 'summary']),
        documentUrl: attachment || undefined,
        rawText: JSON.stringify(row),
        category: getText(row, ['category', 'desc']) || undefined,
      };
    })
    .filter((item): item is ExchangeAnnouncementInput => item !== null);
}

export function parseBseAnnouncementRows(
  rows: UnknownRecord[],
  financials: CompanyFinancials
): ExchangeAnnouncementInput[] {
  return rows
    .map((row): ExchangeAnnouncementInput | null => {
      const title = getText(row, ['HEADLINE', 'headline', 'NEWSSUB', 'NEWS_SUB']);
      const date = getText(row, ['NEWS_DT', 'DissemDT', 'date', 'announcementDate']);
      const attachmentName = getText(row, ['ATTACHMENTNAME', 'attachmentName']);
      const documentUrl = attachmentName
        ? `https://www.bseindia.com/xml-data/corpfiling/AttachLive/${attachmentName}`
        : getText(row, ['NSURL', 'url', 'documentUrl']);

      if (!title || !date) return null;

      return {
        source: 'bse' as const,
        companyName: financials.companyName,
        nseSymbol: financials.nseSymbol,
        bseCode: financials.bseCode,
        screenerUrl: financials.screenerUrl,
        date: toIsoDate(date),
        title,
        summary: getText(row, ['MORE', 'more', 'summary']),
        documentUrl: documentUrl || undefined,
        rawText: JSON.stringify(row),
        category: getText(row, ['CATEGORYNAME', 'categoryName', 'category']) || undefined,
      };
    })
    .filter((item): item is ExchangeAnnouncementInput => item !== null);
}

export async function fetchNseAnnouncements(
  financials: CompanyFinancials,
  options: FetchAnnouncementsOptions = {}
): Promise<CompanyEvent[]> {
  if (!financials.nseSymbol) return [];

  const fetcher = options.fetcher ?? fetch;
  const { from, to } = buildDateWindow(options);
  const url = new URL('https://www.nseindia.com/api/corporate-announcements');
  url.searchParams.set('index', 'equities');
  url.searchParams.set('symbol', financials.nseSymbol);
  url.searchParams.set('from_date', formatNseDate(from));
  url.searchParams.set('to_date', formatNseDate(to));

  const payload = await fetchJson(url, fetcher);
  return normalizeAnnouncementEvents(parseNseAnnouncementRows(getRecords(payload), financials), financials);
}

export async function fetchBseAnnouncements(
  financials: CompanyFinancials,
  options: FetchAnnouncementsOptions = {}
): Promise<CompanyEvent[]> {
  if (!financials.bseCode) return [];

  const fetcher = options.fetcher ?? fetch;
  const { from, to } = buildDateWindow(options);
  const url = new URL('https://api.bseindia.com/BseIndiaAPI/api/AnnGetData/w');
  url.searchParams.set('strCat', '-1');
  url.searchParams.set('strPrevDate', formatBseDate(from));
  url.searchParams.set('strScrip', financials.bseCode);
  url.searchParams.set('strSearch', 'P');
  url.searchParams.set('strToDate', formatBseDate(to));
  url.searchParams.set('strType', 'C');

  const payload = await fetchJson(url, fetcher);
  return normalizeAnnouncementEvents(parseBseAnnouncementRows(getRecords(payload), financials), financials);
}

export async function fetchExchangeAnnouncements(
  financials: CompanyFinancials,
  options: FetchAnnouncementsOptions = {}
): Promise<CompanyEvent[]> {
  const requests: Promise<CompanyEvent[]>[] = [];
  if (financials.nseSymbol) requests.push(fetchNseAnnouncements(financials, options));
  if (financials.bseCode) requests.push(fetchBseAnnouncements(financials, options));

  if (requests.length === 0) return [];

  const results = await Promise.allSettled(requests);

  const eventsById = new Map<string, CompanyEvent>();
  let failedRequests = 0;

  results.forEach((result) => {
    if (result.status !== 'fulfilled') {
      failedRequests += 1;
      return;
    }
    result.value.forEach((event) => eventsById.set(event.id, event));
  });

  if (failedRequests === requests.length) {
    throw new Error('Could not refresh announcements from NSE/BSE.');
  }

  return Array.from(eventsById.values()).sort((a, b) => b.date.localeCompare(a.date));
}
