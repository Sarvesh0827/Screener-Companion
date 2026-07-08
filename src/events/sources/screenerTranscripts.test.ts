import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import * as fs from 'fs';
import * as path from 'path';
import type { CompanyFinancials } from '../../parser/types';
import { parseScreenerTranscriptLinksFromDocument } from './screenerTranscripts';

const financials: CompanyFinancials = {
  companyName: 'Dixon Technologies (India) Ltd',
  nseSymbol: 'DIXON',
  bseCode: '540699',
  screenerUrl: 'https://www.screener.in/company/DIXON/',
  periodType: 'quarterly',
  periods: [],
  isConsolidated: true,
  metrics: [],
  scrapedAt: '2026-07-08T00:00:00.000Z',
};

describe('Screener transcript source', () => {
  it('discovers raw transcript links from the Screener concalls section', () => {
    const filePath = path.resolve(__dirname, '../../../tests/fixtures/dixon-quarters.html');
    const html = fs.readFileSync(filePath, 'utf8');
    const dom = new JSDOM(html, { url: financials.screenerUrl });

    const documents = parseScreenerTranscriptLinksFromDocument(dom.window.document, financials);

    expect(documents.length).toBeGreaterThan(5);
    expect(documents[0]).toMatchObject({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      quarter: 'Q1 FY27',
      date: '2026-05-01',
      title: 'Q1 FY27 Concall Transcript',
    });
    expect(documents[0].sourceUrl).toContain('bseindia.com');
    expect(documents[0].extractedText).toContain('Transcript PDF link discovered');
  });
});
