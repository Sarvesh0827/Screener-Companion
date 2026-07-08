import type { MarketDealInput } from './deals';
import { createMarketDeal, type MarketDeal } from './deals';
import type { DiscoveredDocumentInput } from './documents';
import { normalizeDocumentEvents } from './documents';
import type { NewsItemInput } from './news';
import { normalizeNewsEvents } from './news';
import type { PledgePoint, ShareholdingPoint } from './ownership';
import { createSegmentRevenuePoint, type SegmentRevenuePoint } from './segments';
import type { SegmentRevenuePointInput } from './segments';
import type { CompanyEvent } from './types';
import { createTranscriptDocument, type TranscriptDocument } from './transcripts';
import type { TranscriptDocumentInput } from './transcripts';
import type { CompanyFinancials } from '../parser/types';

export interface CompanyResearchImportPayload {
  version: 1;
  companyKey: string;
  generatedAt: string;
  news?: NewsItemInput[];
  shareholding?: ShareholdingPoint[];
  pledge?: PledgePoint[];
  deals?: MarketDealInput[];
  documents?: DiscoveredDocumentInput[];
  transcripts?: TranscriptDocumentInput[];
  segments?: SegmentRevenuePointInput[];
}

export function parseResearchImportPayload(json: string): CompanyResearchImportPayload | null {
  try {
    const payload = JSON.parse(json) as Partial<CompanyResearchImportPayload>;

    if (payload.version !== 1) return null;
    if (!payload.companyKey || typeof payload.companyKey !== 'string') return null;
    if (!payload.generatedAt || typeof payload.generatedAt !== 'string') return null;

    return {
      version: 1,
      companyKey: payload.companyKey,
      generatedAt: payload.generatedAt,
      news: payload.news ?? [],
      shareholding: payload.shareholding ?? [],
      pledge: payload.pledge ?? [],
      deals: payload.deals ?? [],
      documents: payload.documents ?? [],
      transcripts: payload.transcripts ?? [],
      segments: payload.segments ?? [],
    };
  } catch {
    return null;
  }
}

export interface MaterializedResearchImport {
  newsEvents: CompanyEvent[];
  documentEvents: CompanyEvent[];
  shareholdingPoints: ShareholdingPoint[];
  pledgePoints: PledgePoint[];
  deals: MarketDeal[];
  transcriptDocuments: TranscriptDocument[];
  segmentPoints: SegmentRevenuePoint[];
}

export function materializeResearchImportPayload(
  payload: CompanyResearchImportPayload,
  financials?: CompanyFinancials
): MaterializedResearchImport {
  return {
    newsEvents: normalizeNewsEvents(payload.news ?? [], financials),
    documentEvents: normalizeDocumentEvents(payload.documents ?? [], financials),
    shareholdingPoints: payload.shareholding ?? [],
    pledgePoints: payload.pledge ?? [],
    deals: (payload.deals ?? []).map((deal) => createMarketDeal(deal)),
    transcriptDocuments: (payload.transcripts ?? []).map((document) => createTranscriptDocument(document)),
    segmentPoints: (payload.segments ?? []).map((point) => createSegmentRevenuePoint(point)),
  };
}
