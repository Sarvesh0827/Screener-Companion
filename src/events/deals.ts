import { createCompanyEvent } from './eventFactory';
import type { CompanyEvent } from './types';

export interface MarketDeal {
  id: string;
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  date: string;
  dealType: 'bulk' | 'block';
  partyName: string;
  side: 'buy' | 'sell' | 'unknown';
  quantity: number | null;
  price: number | null;
  exchange: 'bse' | 'nse';
  sourceUrl?: string;
  fetchedAt: string;
}

export interface MarketDealInput extends Omit<MarketDeal, 'id' | 'fetchedAt'> {
  fetchedAt?: string;
}

function slugPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export function createMarketDeal(input: MarketDealInput): MarketDeal {
  const id = [
    input.companyKey,
    input.exchange,
    input.dealType,
    input.date.slice(0, 10),
    input.side,
    slugPart(input.partyName),
    input.quantity ?? 'na',
    input.price ?? 'na',
  ].join(':');

  return {
    ...input,
    id,
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
  };
}

export function marketDealToEvent(deal: MarketDeal): CompanyEvent {
  const quantityText = deal.quantity !== null ? `${deal.quantity.toLocaleString('en-IN')} shares` : 'quantity unavailable';
  const priceText = deal.price !== null ? ` at ₹${deal.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '';
  const sideText = deal.side === 'unknown' ? 'reported' : deal.side === 'buy' ? 'bought' : 'sold';

  return createCompanyEvent({
    companyKey: deal.companyKey,
    companyName: deal.companyName,
    nseSymbol: deal.nseSymbol,
    bseCode: deal.bseCode,
    screenerUrl: deal.screenerUrl,
    source: deal.exchange,
    type: deal.dealType === 'bulk' ? 'bulk_deal' : 'block_deal',
    date: deal.date,
    title: `${deal.dealType === 'bulk' ? 'Bulk' : 'Block'} deal: ${deal.partyName}`,
    summary: `${deal.partyName} ${sideText} ${quantityText}${priceText}.`,
    url: deal.sourceUrl,
    tags: [deal.dealType, deal.side, 'market-deal'],
    importance: deal.dealType === 'block' ? 'high' : 'medium',
    confidence: 0.9,
    metadata: {
      dealId: deal.id,
      side: deal.side,
      quantity: deal.quantity,
      price: deal.price,
      exchange: deal.exchange,
    },
  });
}

export function marketDealsToEvents(deals: MarketDeal[]): CompanyEvent[] {
  const eventsById = new Map<string, CompanyEvent>();

  deals.forEach((deal) => {
    const event = marketDealToEvent(deal);
    eventsById.set(event.id, event);
  });

  return Array.from(eventsById.values()).sort((a, b) => b.date.localeCompare(a.date));
}
