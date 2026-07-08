import type { CompanyFinancials } from '../../parser/types';

export interface SegmentSourceDocument {
  title: string;
  url: string;
  period?: string;
  date: string;
  source: 'investor_presentation' | 'annual_report';
}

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
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  };
  const month = monthMap[match[1].slice(0, 3).toLowerCase()] || '01';
  return `${match[2]}-${month}-01`;
}

function nearestTextBlock(element: Element) {
  const container = element.closest('li, p, div') ?? element;
  return container.textContent?.trim().replace(/\s+/g, ' ') || '';
}

function sourceFromLinkText(text: string): SegmentSourceDocument['source'] {
  const lower = text.toLowerCase();
  return lower.includes('annual') || lower.includes('financial year') ? 'annual_report' : 'investor_presentation';
}

export function parseScreenerSegmentSourcesFromDocument(
  documentRef: Document,
  financials: CompanyFinancials
): SegmentSourceDocument[] {
  const baseUrl = financials.screenerUrl || documentRef.location?.href || 'https://www.screener.in/';
  const sourcesByUrl = new Map<string, SegmentSourceDocument>();

  const businessSegmentAnchors = Array.from(documentRef.querySelectorAll<HTMLAnchorElement>('#top a[href*=".pdf"], .company-info a[href*=".pdf"]'))
    .filter((anchor) => /segment|business|product|division/i.test(nearestTextBlock(anchor)));

  businessSegmentAnchors.forEach((anchor, index) => {
    const rawUrl = anchor.getAttribute('href') || anchor.href;
    const url = absoluteUrl(rawUrl, baseUrl);
    sourcesByUrl.set(url, {
      title: `Segment source ${index + 1}`,
      url,
      date: new Date().toISOString().slice(0, 10),
      source: sourceFromLinkText(nearestTextBlock(anchor)),
    });
  });

  documentRef.querySelectorAll('#documents .concalls li, .documents.concalls li').forEach((item) => {
    const period = item.querySelector('div')?.textContent?.trim().replace(/\s+/g, ' ') || '';
    Array.from(item.querySelectorAll<HTMLAnchorElement>('a.concall-link[href]')).forEach((anchor) => {
      const label = `${anchor.textContent || ''} ${anchor.title || ''} ${anchor.href || ''}`.toLowerCase();
      if (!label.includes('ppt') && !label.includes('presentation')) return;

      const rawUrl = anchor.getAttribute('href') || anchor.href;
      const url = absoluteUrl(rawUrl, baseUrl);
      sourcesByUrl.set(url, {
        title: `${period || 'Latest'} Investor Presentation`,
        url,
        period,
        date: monthYearToIsoDay(period),
        source: 'investor_presentation',
      });
    });
  });

  documentRef.querySelectorAll('.annual-reports a[href*=".pdf"], #documents a[href*="AnnualReport"], #documents a[href*="AttachHis"]').forEach((link) => {
    const anchor = link as HTMLAnchorElement;
    const label = nearestTextBlock(anchor);
    if (!/financial year|annual report/i.test(label)) return;

    const rawUrl = anchor.getAttribute('href') || anchor.href;
    const url = absoluteUrl(rawUrl, baseUrl);
    const year = label.match(/\b(20\d{2})\b/)?.[1];
    sourcesByUrl.set(url, {
      title: year ? `Annual Report FY${year.slice(-2)}` : 'Annual Report',
      url,
      period: year ? `FY${year.slice(-2)}` : undefined,
      date: year ? `${year}-03-31` : new Date().toISOString().slice(0, 10),
      source: 'annual_report',
    });
  });

  return Array.from(sourcesByUrl.values()).sort((a, b) => b.date.localeCompare(a.date));
}
