import type { CompanyFinancials } from '../../parser/types';
import { getCompanyKey } from '../companyKey';
import { createCompanyEvent } from '../eventFactory';
import { findNearestPeriodForDate } from '../date';
import type { CompanyEvent, CompanyEventSource } from '../types';

export interface ExchangeAnnouncementInput {
  source: Extract<CompanyEventSource, 'bse' | 'nse'>;
  companyName: string;
  date: string;
  title: string;
  summary?: string;
  url?: string;
  documentUrl?: string;
  rawText?: string;
  category?: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
}

export function normalizeAnnouncementEvent(
  input: ExchangeAnnouncementInput,
  financials?: CompanyFinancials
): CompanyEvent {
  const companyKey = financials ? getCompanyKey(financials) : input.nseSymbol || input.bseCode || input.screenerUrl || input.companyName;
  const periods = financials?.periods ?? [];

  return createCompanyEvent({
    companyKey,
    companyName: financials?.companyName ?? input.companyName,
    nseSymbol: financials?.nseSymbol ?? input.nseSymbol,
    bseCode: financials?.bseCode ?? input.bseCode,
    screenerUrl: financials?.screenerUrl ?? input.screenerUrl,
    source: input.source,
    date: input.date,
    period: findNearestPeriodForDate(input.date, periods),
    title: input.title,
    summary: input.summary,
    url: input.url,
    documentUrl: input.documentUrl,
    rawText: input.rawText,
    tags: input.category ? [input.category] : undefined,
    metadata: {
      category: input.category ?? null,
    },
  });
}

export function normalizeAnnouncementEvents(
  inputs: ExchangeAnnouncementInput[],
  financials?: CompanyFinancials
): CompanyEvent[] {
  const eventsById = new Map<string, CompanyEvent>();

  inputs.forEach((input) => {
    const event = normalizeAnnouncementEvent(input, financials);
    eventsById.set(event.id, event);
  });

  return Array.from(eventsById.values()).sort((a, b) => b.date.localeCompare(a.date));
}
