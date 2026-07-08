import type { CompanyFinancials } from '../../parser/types';
import { getCompanyKey } from '../companyKey';
import { createTranscriptDocument, type TranscriptDocument } from '../transcripts';

function absoluteUrl(value: string, baseUrl: string) {
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return value;
  }
}

function monthYearToIsoDay(value: string) {
  const match = value.trim().match(/^([A-Za-z]{3,})\s+(\d{4})$/);
  if (!match) return new Date().toISOString().slice(0, 10);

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
  const month = monthMap[match[1].slice(0, 3).toLowerCase()];
  return month ? `${match[2]}-${month}-01` : `${match[2]}-01-01`;
}

function inferQuarter(monthYear: string) {
  const match = monthYear.trim().match(/^([A-Za-z]{3,})\s+(\d{4})$/);
  if (!match) return monthYear.trim() || 'Unknown period';

  const monthIndex: Record<string, number> = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
  };
  const month = monthIndex[match[1].slice(0, 3).toLowerCase()];
  const calendarYear = Number.parseInt(match[2], 10);
  if (!month || !Number.isFinite(calendarYear)) return monthYear.trim();

  const quarter = month <= 3 ? 4 : month <= 6 ? 1 : month <= 9 ? 2 : 3;
  const fiscalYearEnd = month <= 3 ? calendarYear : calendarYear + 1;
  return `Q${quarter} FY${String(fiscalYearEnd).slice(-2)}`;
}

function extractConcallPeriod(item: Element) {
  const firstBlock = item.querySelector('div');
  return firstBlock?.textContent?.trim().replace(/\s+/g, ' ') || 'Unknown period';
}

export function parseScreenerTranscriptLinksFromDocument(
  documentRef: Document,
  financials: CompanyFinancials
): TranscriptDocument[] {
  const baseUrl = financials.screenerUrl || documentRef.location?.href || 'https://www.screener.in/';
  const companyKey = getCompanyKey(financials);
  const documentsByUrl = new Map<string, TranscriptDocument>();
  const items = documentRef.querySelectorAll('#documents .concalls li, .documents.concalls li');

  items.forEach((item) => {
    const transcriptLink = Array.from(item.querySelectorAll<HTMLAnchorElement>('a.concall-link[href]'))
      .find((link) => {
        const label = `${link.textContent || ''} ${link.title || ''} ${link.href || ''}`.toLowerCase();
        return label.includes('transcript');
      });

    if (!transcriptLink) return;

    const sourceUrl = absoluteUrl(transcriptLink.getAttribute('href') || transcriptLink.href, baseUrl);
    if (!sourceUrl) return;

    const period = extractConcallPeriod(item);
    const quarter = inferQuarter(period);
    const title = `${quarter} Concall Transcript`;
    const date = monthYearToIsoDay(period);

    documentsByUrl.set(sourceUrl, createTranscriptDocument({
      companyKey,
      companyName: financials.companyName,
      nseSymbol: financials.nseSymbol,
      bseCode: financials.bseCode,
      screenerUrl: financials.screenerUrl,
      quarter,
      date,
      title,
      sourceUrl,
      pdfUrl: sourceUrl,
      extractedText: [
        title,
        financials.companyName,
        financials.nseSymbol || '',
        period,
        'Transcript PDF link discovered from the Screener documents section.',
      ].filter(Boolean).join(' '),
    }));
  });

  return Array.from(documentsByUrl.values()).sort((a, b) => b.date.localeCompare(a.date));
}
