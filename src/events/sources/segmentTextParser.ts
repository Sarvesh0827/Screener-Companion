import type { CompanyFinancials } from '../../parser/types';
import { getCompanyKey } from '../companyKey';
import { createSegmentRevenuePoint, type SegmentRevenuePoint } from '../segments';
import type { SegmentSourceDocument } from './screenerSegmentSources';

function parseAmount(value: string) {
  const parsed = Number.parseFloat(value.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function fiscalYearToPeriod(value: string) {
  return `FY${value.slice(-2)}`;
}

function fiscalYearToDate(value: string) {
  const year = Number.parseInt(value.length === 2 ? `20${value}` : value, 10);
  return Number.isFinite(year) ? `${year}-03-31` : new Date().toISOString().slice(0, 10);
}

function createPoint(
  financials: CompanyFinancials,
  source: SegmentSourceDocument,
  segmentName: string,
  year: string,
  revenue: number | null,
  confidence: number
) {
  return createSegmentRevenuePoint({
    companyKey: getCompanyKey(financials),
    companyName: financials.companyName,
    nseSymbol: financials.nseSymbol,
    bseCode: financials.bseCode,
    screenerUrl: financials.screenerUrl,
    period: fiscalYearToPeriod(year),
    date: fiscalYearToDate(year),
    segmentName,
    revenue,
    source: source.source,
    sourceUrl: source.url,
    confidence,
  });
}

function cleanSegmentName(value: string) {
  return value
    .replace(/\bRevenue contribution\b.*$/i, '')
    .replace(/\bOperating Profit contribution\b.*$/i, '')
    .replace(/\bRevenue \(Crs\).*$/i, '')
    .replace(/^\(?[a-z]\)?\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[^A-Za-z]+/, '')
    .replace(/[^A-Za-z0-9)&/ -]+$/g, '');
}

function inferSegmentName(pageText: string) {
  const division = pageText.match(/([A-Z][A-Za-z0-9&(),/ -]{4,100}?\bDivision)\b/);
  if (division) return cleanSegmentName(division[1]);

  const contribution = pageText.match(/([A-Z][A-Za-z0-9&(),/ -]{4,100}?)\s+Revenue contribution\b/);
  if (contribution) {
    const name = cleanSegmentName(contribution[1]);
    if (!/\bFY\d{2,4}\b/i.test(name)) return name;
  }

  return '';
}

function extractAnnualRevenuePairs(pageText: string) {
  const matches = Array.from(pageText.matchAll(/\bRevenue \(Crs\)/gi));
  const revenueIndex = matches.at(-1)?.index ?? -1;
  if (revenueIndex === -1) return [];

  const before = pageText.slice(Math.max(0, revenueIndex - 260), revenueIndex);
  const after = pageText.slice(revenueIndex, revenueIndex + 260);
  const pairPattern = /₹\s*([0-9,]+)\s+₹\s*([0-9,]+)\s+FY\s*'?(\d{2,4})\s+FY\s*'?(\d{2,4})/gi;

  const beforePairs = Array.from(before.matchAll(pairPattern));
  if (beforePairs.length > 0) return [beforePairs[beforePairs.length - 1]];

  return Array.from(after.matchAll(pairPattern)).slice(0, 1);
}

function inferFiscalYears(pageText: string, source: SegmentSourceDocument, columnCount: number) {
  const explicitYears = Array.from(pageText.matchAll(/\bFY\s*'?(\d{2,4})\b/gi))
    .map((match) => match[1])
    .filter((year, index, years) => years.indexOf(year) === index);

  const sourceYear = source.period?.match(/\bFY\s*'?(\d{2,4})\b/i)?.[1];
  if (sourceYear && !explicitYears.includes(sourceYear)) explicitYears.unshift(sourceYear);

  const years = explicitYears.slice(-columnCount);
  if (years.length >= columnCount) return years;

  const dateYear = Number.parseInt(source.date.slice(0, 4), 10);
  if (!Number.isFinite(dateYear)) return years;

  const fallbackYears = Array.from({ length: columnCount }, (_, index) => String(dateYear - columnCount + index + 1));
  return fallbackYears;
}

function isLikelySegmentName(name: string) {
  if (name.length < 3 || name.length > 90) return false;
  if (!/[A-Za-z]/.test(name)) return false;
  if (/\b(total|revenue|income|sales|operations?|results?|profit|loss|assets?|liabilities|eliminations?|unallocated|particulars|audited|reviewed|standalone|consolidated)\b/i.test(name)) return false;
  return true;
}

function findSegmentRevenueStart(pageText: string) {
  const patterns = [
    /\bsegment\s+revenue\b/i,
    /\brevenue\s+from\s+operations\b/i,
    /\bexternal\s+sales\b/i,
    /\binter\s+segment\s+revenue\b/i,
    /\binformation\s+about\s+operating\s+segments\b/i,
  ];

  return patterns.reduce((bestIndex, pattern) => {
    const index = pageText.search(pattern);
    if (index === -1) return bestIndex;
    return bestIndex === -1 ? index : Math.min(bestIndex, index);
  }, -1);
}

function extractSegmentRevenueTablePoints(
  pageText: string,
  financials: CompanyFinancials,
  source: SegmentSourceDocument
) {
  if (!/\bsegment/i.test(pageText)) return [];

  const tableStart = findSegmentRevenueStart(pageText);
  if (tableStart === -1) return [];
  const tableEndMatch = pageText.slice(tableStart + 15).search(/\b(segment\s+results?|segment\s+profit|total\s+segment|less:|unallocated|capital\s+employed|segment\s+assets?)\b/i);
  const tableText = pageText
    .slice(tableStart, tableEndMatch === -1 ? tableStart + 1800 : tableStart + 15 + tableEndMatch)
    .replace(/\bsegment\s+revenue\b/i, ' ')
    .replace(/\brevenue\s+from\s+operations\b/i, ' ')
    .replace(/\bexternal\s+sales\b/i, ' ')
    .replace(/\binter\s+segment\s+revenue\b/i, ' ')
    .replace(/\binformation\s+about\s+operating\s+segments\b/i, ' ')
    .replace(/\((?:rupees?|rs\.?|inr)\s*(?:in)?\s*(?:crores?|crs?\.?|millions?)\)/gi, ' ')
    .replace(/₹/g, ' ');

  const rowPattern = /([A-Za-z][A-Za-z0-9&(),/ .'-]{2,90}?)\s+(-?\(?[0-9][0-9,]*(?:\.\d+)?\)?)(?:\s+(-?\(?[0-9][0-9,]*(?:\.\d+)?\)?))?(?:\s+(-?\(?[0-9][0-9,]*(?:\.\d+)?\)?))?/g;
  const rows = Array.from(tableText.matchAll(rowPattern));
  if (rows.length === 0) return [];

  const columnCount = Math.max(...rows.map((row) => row.slice(2).filter(Boolean).length));
  const years = inferFiscalYears(pageText, source, columnCount);
  const points: SegmentRevenuePoint[] = [];

  rows.forEach((row) => {
    const segmentName = cleanSegmentName(row[1]);
    if (!isLikelySegmentName(segmentName)) return;

    row.slice(2).filter(Boolean).forEach((value, index) => {
      const year = years[index];
      if (!year) return;
      points.push(createPoint(financials, source, segmentName, year, parseAmount(value.replace(/[()]/g, '')), 0.55));
    });
  });

  return points;
}

export function parseSegmentRevenueFromPdfPages(
  pages: string[],
  financials: CompanyFinancials,
  source: SegmentSourceDocument
): SegmentRevenuePoint[] {
  const pointsById = new Map<string, SegmentRevenuePoint>();

  pages.forEach((pageText) => {
    extractSegmentRevenueTablePoints(pageText, financials, source).forEach((point) => {
      pointsById.set(point.id, point);
    });

    if (!/\bRevenue \(Crs\)/i.test(pageText) || !/\bRevenue contribution\b/i.test(pageText)) return;

    const segmentName = inferSegmentName(pageText);
    if (!segmentName || /consolidated|particulars|statement|analysis/i.test(segmentName)) return;

    extractAnnualRevenuePairs(pageText).forEach((match) => {
      const firstRevenue = parseAmount(match[1]);
      const secondRevenue = parseAmount(match[2]);
      const firstYear = match[3];
      const secondYear = match[4];

      [
        { revenue: firstRevenue, year: firstYear },
        { revenue: secondRevenue, year: secondYear },
      ].forEach(({ revenue, year }) => {
        const point = createPoint(financials, source, segmentName, year, revenue, 0.7);
        pointsById.set(point.id, point);
      });
    });
  });

  return Array.from(pointsById.values()).sort((a, b) => a.date.localeCompare(b.date));
}
