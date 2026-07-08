import { describe, expect, it } from 'vitest';
import type { CompanyFinancials } from '../parser/types';
import { normalizeDocumentEvents } from './documents';

const financials: CompanyFinancials = {
  companyName: 'Dixon Technologies (India) Ltd',
  nseSymbol: 'DIXON',
  bseCode: '540699',
  screenerUrl: 'https://www.screener.in/company/DIXON/consolidated/',
  periodType: 'quarterly',
  periods: ['Mar 2024', 'Jun 2024'],
  isConsolidated: true,
  metrics: [],
  scrapedAt: '2024-07-01T00:00:00.000Z',
};

describe('Discovered Documents', () => {
  it('normalizes concall transcript links into timeline events', () => {
    const events = normalizeDocumentEvents([
      {
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-05-01',
        title: 'Q4 FY24 Earnings Call Transcript PDF',
        url: 'https://example.com/transcript.pdf',
        kind: 'concall_transcript',
        sourceName: 'Google Search',
      },
    ], financials);

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('concall');
    expect(events[0].documentUrl).toBe('https://example.com/transcript.pdf');
  });
});
