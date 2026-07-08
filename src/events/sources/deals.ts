import { createMarketDeal, type MarketDeal } from '../deals';

type UnknownRecord = Record<string, unknown>;

function getText(record: UnknownRecord, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number') return String(value);
  }
  return '';
}

function getNumber(record: UnknownRecord, keys: string[]): number | null {
  const text = getText(record, keys).replace(/,/g, '');
  if (!text) return null;
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value : null;
}

function parseSide(value: string): MarketDeal['side'] {
  const normalized = value.toLowerCase();
  if (normalized.includes('buy') || normalized.includes('purchase') || normalized === 'b') return 'buy';
  if (normalized.includes('sell') || normalized.includes('sale') || normalized === 's') return 'sell';
  return 'unknown';
}

function parseDealType(value: string): MarketDeal['dealType'] {
  return value.toLowerCase().includes('block') ? 'block' : 'bulk';
}

function normalizeDate(value: string): string {
  const trimmed = value.trim();
  const isoDay = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDay) return `${isoDay[1]}-${isoDay[2]}-${isoDay[3]}`;

  const monthMap: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12',
  };
  const dayMonthYear = trimmed.match(/^(\d{1,2})[-/\s]([A-Za-z]{3,})[-/\s](\d{4})$/);
  if (dayMonthYear) {
    const day = dayMonthYear[1].padStart(2, '0');
    const month = monthMap[dayMonthYear[2].slice(0, 3).toLowerCase()];
    if (month) return `${dayMonthYear[3]}-${month}-${day}`;
  }

  const numericDayMonthYear = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (numericDayMonthYear) {
    return `${numericDayMonthYear[3]}-${numericDayMonthYear[2].padStart(2, '0')}-${numericDayMonthYear[1].padStart(2, '0')}`;
  }

  return trimmed;
}

export interface MarketDealRowContext {
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  exchange: MarketDeal['exchange'];
  fallbackDealType?: MarketDeal['dealType'];
  sourceUrl?: string;
}

export function normalizeMarketDealRows(
  rows: UnknownRecord[],
  context: MarketDealRowContext
): MarketDeal[] {
  const dealsById = new Map<string, MarketDeal>();

  rows.forEach((row) => {
    const date = getText(row, ['date', 'Date', 'BD_DT', 'BD_DT_DATE', 'BD_DT_ORDER', 'DealDate', 'dealDate', 'Deal Date']);
    const partyName = getText(row, ['clientName', 'CLIENT_NAME', 'BD_CLIENT_NAME', 'Client Name', 'partyName', 'name', 'Name', 'Investor', 'Entity']);
    if (!date || !partyName) return;

    const deal = createMarketDeal({
      companyKey: context.companyKey,
      companyName: context.companyName,
      nseSymbol: context.nseSymbol,
      bseCode: context.bseCode,
      screenerUrl: context.screenerUrl,
      date: normalizeDate(date),
      dealType: parseDealType(getText(row, ['dealType', 'Deal Type', 'type', 'Type', 'Deal']) || context.fallbackDealType || 'bulk'),
      partyName,
      side: parseSide(getText(row, ['side', 'BUY_SELL', 'BD_BUY_SELL', 'Buy/Sell', 'buySell', 'Transaction', 'Action'])),
      quantity: getNumber(row, ['quantity', 'QTY_TRD', 'BD_QTY_TRD', 'Quantity Traded', 'qty', 'Qty', 'Shares']),
      price: getNumber(row, ['price', 'TRADE_PRICE', 'BD_TP_WATP', 'Trade Price / Wght. Avg. Price', 'avgPrice', 'Average Price', 'Avg. Price']),
      exchange: context.exchange,
      sourceUrl: context.sourceUrl,
    });

    dealsById.set(deal.id, deal);
  });

  return Array.from(dealsById.values()).sort((a, b) => b.date.localeCompare(a.date));
}
