import { extractPdfPageTextsFromUrl } from '../../events/sources/pdfText';
import { parseSegmentRevenueFromPdfPages } from '../../events/sources/segmentTextParser';
import type { SegmentSourceDocument } from '../../events/sources/screenerSegmentSources';
import type { SegmentRevenuePoint } from '../../events/segments';
import type { CompanyFinancials } from '../../parser/types';

export interface SegmentExtractionResult {
  points: SegmentRevenuePoint[];
  failed: { title: string; reason: string }[];
}

function summarizeMissingSegmentRevenue(pages: string[]) {
  const text = pages.join(' ').toLowerCase();

  if (/\b(aum|assets under management|deposits|total payment value|tpv|premium facilitated|unique users)\b/.test(text)) {
    return 'Business operating metrics found, but no segment revenue split table disclosed.';
  }

  if (/\b(group structure|subsidiar|joint venture|holding company|business line|product suite)\b/.test(text)) {
    return 'Business lines found, but no segment revenue split table disclosed.';
  }

  if (/\bsegment\b/.test(text)) {
    return 'Segment-like text found, but no chartable revenue table recognized.';
  }

  return 'No segment revenue table recognized.';
}

export async function extractSegmentRevenueFromSources(
  sources: SegmentSourceDocument[],
  financials: CompanyFinancials,
  onProgress?: (message: string) => void
): Promise<SegmentExtractionResult> {
  const pointsById = new Map<string, SegmentRevenuePoint>();
  const failed: { title: string; reason: string }[] = [];

  for (let index = 0; index < sources.length; index += 1) {
    const source = sources[index];
    onProgress?.(`Extracting ${index + 1}/${sources.length}: ${source.title}`);

    try {
      const pages = await extractPdfPageTextsFromUrl(source.url, 40);
      const nextPoints = parseSegmentRevenueFromPdfPages(pages, financials, source);
      if (nextPoints.length === 0) {
        failed.push({ title: source.title, reason: summarizeMissingSegmentRevenue(pages) });
        continue;
      }
      nextPoints.forEach((point) => pointsById.set(point.id, point));
    } catch (error) {
      failed.push({
        title: source.title,
        reason: error instanceof Error ? error.message : 'Could not extract segment data.',
      });
    }
  }

  return {
    points: Array.from(pointsById.values()),
    failed,
  };
}
