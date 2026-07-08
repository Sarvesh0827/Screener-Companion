import type { CompanyFinancials } from '../parser/types';
import { getCompanyKey } from './companyKey';
import { createCompanyEvent } from './eventFactory';
import { findNearestPeriodForDate } from './date';
import type { CompanyEvent } from './types';

export interface NewsItemInput {
  companyKey?: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  date: string;
  title: string;
  sourceName: string;
  url: string;
  snippet?: string;
  query?: string;
}

export function normalizeNewsEvent(
  input: NewsItemInput,
  financials?: CompanyFinancials
): CompanyEvent {
  const companyKey = financials ? getCompanyKey(financials) : input.companyKey || input.nseSymbol || input.bseCode || input.screenerUrl || input.companyName;
  const periods = financials?.periods ?? [];

  return createCompanyEvent({
    companyKey,
    companyName: financials?.companyName ?? input.companyName,
    nseSymbol: financials?.nseSymbol ?? input.nseSymbol,
    bseCode: financials?.bseCode ?? input.bseCode,
    screenerUrl: financials?.screenerUrl ?? input.screenerUrl,
    source: 'news',
    type: 'news',
    date: input.date,
    period: findNearestPeriodForDate(input.date, periods),
    title: input.title,
    summary: input.snippet,
    url: input.url,
    rawText: input.snippet,
    tags: ['news', input.sourceName],
    importance: 'low',
    confidence: 0.6,
    metadata: {
      sourceName: input.sourceName,
      query: input.query ?? null,
    },
  });
}

export function normalizeNewsEvents(
  items: NewsItemInput[],
  financials?: CompanyFinancials
): CompanyEvent[] {
  const eventsByUrl = new Map<string, CompanyEvent>();

  items.forEach((item) => {
    const event = normalizeNewsEvent(item, financials);
    eventsByUrl.set(item.url || event.id, event);
  });

  return Array.from(eventsByUrl.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export function filterNewsEvents(events: CompanyEvent[]) {
  return events
    .filter((event) => event.type === 'news')
    .sort((a, b) => b.date.localeCompare(a.date));
}
