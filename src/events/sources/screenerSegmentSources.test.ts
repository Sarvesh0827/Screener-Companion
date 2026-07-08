import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import * as fs from 'fs';
import * as path from 'path';
import type { CompanyFinancials } from '../../parser/types';
import { parseScreenerSegmentSourcesFromDocument } from './screenerSegmentSources';

const financials: CompanyFinancials = {
  companyName: 'Dixon Technologies (India) Ltd',
  nseSymbol: 'DIXON',
  bseCode: '540699',
  screenerUrl: 'https://www.screener.in/company/DIXON/consolidated/',
  periodType: 'quarterly',
  periods: [],
  isConsolidated: true,
  metrics: [],
  scrapedAt: '2026-07-08T00:00:00.000Z',
};

describe('Screener segment source discovery', () => {
  it('finds segment source PDFs and presentation PDFs from a Screener page', () => {
    const filePath = path.resolve(__dirname, '../../../tests/fixtures/dixon-quarters.html');
    const html = fs.readFileSync(filePath, 'utf8');
    const dom = new JSDOM(html, { url: financials.screenerUrl });

    const sources = parseScreenerSegmentSourcesFromDocument(dom.window.document, financials);

    expect(sources.length).toBeGreaterThan(5);
    expect(sources.some((source) => source.url.includes('EarningPresentation'))).toBe(true);
    expect(sources.some((source) => source.source === 'annual_report')).toBe(true);
  });
});
