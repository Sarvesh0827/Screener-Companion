import { classifyAnnouncement } from './classify';
import type { CompanyEvent, CreateCompanyEventInput } from './types';

function slugPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export function createCompanyEvent(input: CreateCompanyEventInput): CompanyEvent {
  const classification = input.type
    ? {
        type: input.type,
        tags: input.tags ?? [input.type],
        importance: input.importance ?? 'low',
        confidence: input.confidence ?? 0.7,
      }
    : classifyAnnouncement(`${input.title} ${input.summary ?? ''} ${input.rawText ?? ''}`);

  const id = [
    slugPart(input.companyKey),
    input.source,
    classification.type,
    input.date.slice(0, 10),
    slugPart(input.title),
  ].join(':');

  return {
    id,
    companyKey: input.companyKey,
    companyName: input.companyName,
    nseSymbol: input.nseSymbol,
    bseCode: input.bseCode,
    screenerUrl: input.screenerUrl,
    source: input.source,
    type: classification.type,
    date: input.date,
    period: input.period,
    title: input.title,
    summary: input.summary,
    url: input.url,
    documentUrl: input.documentUrl,
    rawText: input.rawText,
    tags: Array.from(new Set([...(input.tags ?? []), ...classification.tags])),
    importance: input.importance ?? classification.importance,
    confidence: input.confidence ?? classification.confidence,
    fetchedAt: new Date().toISOString(),
    metadata: input.metadata,
  };
}
