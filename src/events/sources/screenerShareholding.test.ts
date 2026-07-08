import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { parseScreenerPage } from '../../parser/screener-parser';
import { parseScreenerShareholdingFromDocument } from './screenerShareholding';

describe('screener shareholding source', () => {
  it('parses current page shareholding rows into ownership points', () => {
    const filePath = path.resolve(__dirname, '../../../tests/fixtures/dixon-quarters.html');
    const html = readFileSync(filePath, 'utf8');
    const dom = new JSDOM(html);
    const financials = parseScreenerPage(dom.window.document, 'https://www.screener.in/company/DIXON/consolidated/', 'quarterly');

    const points = parseScreenerShareholdingFromDocument(dom.window.document, financials);

    expect(points).toHaveLength(12);
    expect(points[0]).toMatchObject({
      companyKey: 'DIXON',
      period: 'Jun 2023',
      promoterPercent: 34.04,
      fiiPercent: 15,
      diiPercent: 24.61,
      publicPercent: 26.36,
      source: 'screener',
    });
    expect(points.at(-1)?.date).toBe('2026-03-31T00:00:00.000Z');
  });
});
