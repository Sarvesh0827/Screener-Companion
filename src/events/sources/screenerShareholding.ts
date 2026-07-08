import type { ShareholdingPoint } from '../ownership';
import type { CompanyFinancials } from '../../parser/types';
import { getCompanyKey } from '../companyKey';

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parsePercent(value: string): number | null {
  const match = value.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function parsePeriodDate(period: string): string {
  const match = period.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d{2})\b/i);
  if (!match) return new Date().toISOString();

  const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
  const year = Number(match[2]);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, lastDay)).toISOString();
}

function rowKey(label: string): keyof Pick<ShareholdingPoint, 'promoterPercent' | 'fiiPercent' | 'diiPercent' | 'mutualFundPercent' | 'publicPercent' | 'otherPercent'> | '' {
  const normalized = label.toLowerCase();
  if (normalized.includes('promoter')) return 'promoterPercent';
  if (normalized.includes('fii') || normalized.includes('foreign')) return 'fiiPercent';
  if (normalized.includes('dii') || normalized.includes('domestic')) return 'diiPercent';
  if (normalized.includes('mutual')) return 'mutualFundPercent';
  if (normalized.includes('public')) return 'publicPercent';
  if (normalized.includes('government') || normalized.includes('other')) return 'otherPercent';
  return '';
}

export function parseScreenerShareholdingFromDocument(
  documentRef: Document,
  financials: CompanyFinancials,
  periodType: 'quarterly' | 'yearly' = 'quarterly'
): ShareholdingPoint[] {
  const table = documentRef.querySelector(`#${periodType === 'yearly' ? 'yearly-shp' : 'quarterly-shp'} table`);
  if (!table) return [];

  const periods = Array.from(table.querySelectorAll('thead th'))
    .slice(1)
    .map((cell) => cell.textContent?.trim() ?? '')
    .filter(Boolean);

  const fetchedAt = new Date().toISOString();
  const companyKey = getCompanyKey(financials);
  const points: ShareholdingPoint[] = periods.map((period) => ({
    companyKey,
    period,
    date: parsePeriodDate(period),
    promoterPercent: null,
    fiiPercent: null,
    diiPercent: null,
    mutualFundPercent: null,
    publicPercent: null,
    otherPercent: null,
    source: 'screener',
    fetchedAt,
  }));

  Array.from(table.querySelectorAll('tbody tr')).forEach((row) => {
    const cells = Array.from(row.querySelectorAll('td'));
    const key = rowKey(cells[0]?.textContent?.trim() ?? '');
    if (!key) return;

    cells.slice(1).forEach((cell, index) => {
      const point = points[index];
      if (!point) return;

      const value = parsePercent(cell.textContent ?? '');
      if (key === 'otherPercent') {
        point.otherPercent = (point.otherPercent ?? 0) + (value ?? 0);
        return;
      }

      point[key] = value;
    });
  });

  return points;
}
