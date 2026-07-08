import type { CompanyFinancials } from '../parser/types';
import { getCompanyKey } from './companyKey';
import { createCompanyEvent } from './eventFactory';
import { findNearestPeriodForDate } from './date';
import type { CompanyEvent, CompanyEventType } from './types';

export type DiscoveredDocumentKind =
  | 'concall_transcript'
  | 'investor_presentation'
  | 'annual_report'
  | 'other';

export interface DiscoveredDocumentInput {
  companyKey?: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  date: string;
  title: string;
  url: string;
  kind: DiscoveredDocumentKind;
  sourceName: string;
  snippet?: string;
  query?: string;
}

function eventTypeForDocument(kind: DiscoveredDocumentKind): CompanyEventType {
  if (kind === 'concall_transcript') return 'concall';
  if (kind === 'investor_presentation' || kind === 'annual_report') return 'segment_revenue';
  return 'announcement';
}

export function normalizeDocumentEvent(
  input: DiscoveredDocumentInput,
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
    source: 'brightdata',
    type: eventTypeForDocument(input.kind),
    date: input.date,
    period: findNearestPeriodForDate(input.date, periods),
    title: input.title,
    summary: input.snippet,
    url: input.url,
    documentUrl: input.url,
    rawText: input.snippet,
    tags: ['document', input.kind, input.sourceName],
    importance: input.kind === 'annual_report' || input.kind === 'investor_presentation' ? 'medium' : 'low',
    confidence: 0.65,
    metadata: {
      documentKind: input.kind,
      sourceName: input.sourceName,
      query: input.query ?? null,
    },
  });
}

export function normalizeDocumentEvents(
  items: DiscoveredDocumentInput[],
  financials?: CompanyFinancials
): CompanyEvent[] {
  const eventsByUrl = new Map<string, CompanyEvent>();

  items.forEach((item) => {
    const event = normalizeDocumentEvent(item, financials);
    eventsByUrl.set(item.url || event.id, event);
  });

  return Array.from(eventsByUrl.values()).sort((a, b) => b.date.localeCompare(a.date));
}
