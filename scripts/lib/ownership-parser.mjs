import { stripHtmlToText } from './text-extraction.mjs';

const MONTHS = {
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

function parsePercent(value) {
  const cleaned = stripHtmlToText(value).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return cleaned ? Number(cleaned[0]) : null;
}

function parsePeriodDate(period) {
  const match = period.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d{2})\b/i);
  if (!match) return new Date().toISOString();

  const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
  const year = Number(match[2]);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, lastDay)).toISOString();
}

function extractBlock(html, id) {
  const start = html.search(new RegExp(`<div\\s+id=["']${id}["'][^>]*>`, 'i'));
  if (start === -1) return '';

  const nextKnownBlock = html.slice(start + 1).search(/<div\s+id=["'](?:yearly-shp|quarterly-shp)["']/i);
  const sectionEnd = html.slice(start).search(/<\/section>/i);
  const candidates = [nextKnownBlock > -1 ? start + 1 + nextKnownBlock : -1, sectionEnd > -1 ? start + sectionEnd : -1]
    .filter((index) => index > start);
  const end = candidates.length ? Math.min(...candidates) : html.length;
  return html.slice(start, end);
}

function parseCells(rowHtml, tagName) {
  const pattern = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  const cells = [];
  let match;

  while ((match = pattern.exec(rowHtml)) !== null) {
    cells.push(stripHtmlToText(match[1]));
  }

  return cells;
}

function parseRows(tableHtml) {
  const rows = [];
  const rowPattern = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let match;

  while ((match = rowPattern.exec(tableHtml)) !== null) {
    rows.push(match[1]);
  }

  return rows;
}

function rowKey(label) {
  const normalized = label.toLowerCase();
  if (normalized.includes('promoter')) return 'promoterPercent';
  if (normalized.includes('fii') || normalized.includes('foreign')) return 'fiiPercent';
  if (normalized.includes('dii') || normalized.includes('domestic')) return 'diiPercent';
  if (normalized.includes('mutual')) return 'mutualFundPercent';
  if (normalized.includes('public')) return 'publicPercent';
  if (normalized.includes('government') || normalized.includes('other')) return 'otherPercent';
  return '';
}

function parseShareholdingTable(tableHtml, company) {
  const rows = parseRows(tableHtml);
  const headerCells = parseCells(rows[0] || '', 'th').slice(1);
  const points = headerCells.map((period) => ({
    companyKey: company.companyKey,
    period,
    date: parsePeriodDate(period),
    promoterPercent: null,
    fiiPercent: null,
    diiPercent: null,
    mutualFundPercent: null,
    publicPercent: null,
    otherPercent: null,
    source: company.source || 'screener',
    fetchedAt: company.fetchedAt || new Date().toISOString(),
  }));

  rows.slice(1).forEach((row) => {
    const cells = parseCells(row, 'td');
    const key = rowKey(cells[0] || '');
    if (!key) return;

    cells.slice(1).forEach((cell, index) => {
      const point = points[index];
      if (!point) return;
      const value = parsePercent(cell);
      if (key === 'otherPercent') {
        point.otherPercent = (point.otherPercent ?? 0) + (value ?? 0);
        return;
      }
      point[key] = value;
    });
  });

  return points.filter((point) => point.period);
}

export function parseScreenerShareholding(html, company, options = {}) {
  const periodType = options.periodType || 'quarterly';
  const blockId = periodType === 'yearly' ? 'yearly-shp' : 'quarterly-shp';
  const block = extractBlock(html, blockId);
  if (!block) return [];

  const tableMatch = block.match(/<table\b[\s\S]*?<\/table>/i);
  if (!tableMatch) return [];

  return parseShareholdingTable(tableMatch[0], company);
}
