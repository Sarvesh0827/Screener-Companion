import { describe, expect, it } from 'vitest';
import type { CompanyFinancials } from '../parser/types';
import { filterNewsEvents, normalizeNewsEvents } from './news';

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

describe('News Events', () => {
  it('normalizes news items into timeline events', () => {
    const events = normalizeNewsEvents([
      {
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-04-10',
        title: 'Dixon wins new electronics manufacturing order',
        sourceName: 'Example News',
        url: 'https://example.com/dixon-order',
        snippet: 'The company announced a large order win.',
      },
    ], financials);

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('news');
    expect(events[0].period).toBe('Mar 2024');
    expect(events[0].metadata?.sourceName).toBe('Example News');
  });

  it('deduplicates news by URL', () => {
    const events = normalizeNewsEvents([
      {
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-04-10',
        title: 'Headline A',
        sourceName: 'Example News',
        url: 'https://example.com/story',
      },
      {
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-04-10',
        title: 'Headline B',
        sourceName: 'Example News',
        url: 'https://example.com/story',
      },
    ], financials);

    expect(events).toHaveLength(1);
  });

  it('filters news events from mixed events', () => {
    const news = normalizeNewsEvents([
      {
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-04-10',
        title: 'Headline A',
        sourceName: 'Example News',
        url: 'https://example.com/story',
      },
    ], financials);

    expect(filterNewsEvents(news)).toHaveLength(1);
  });
});
