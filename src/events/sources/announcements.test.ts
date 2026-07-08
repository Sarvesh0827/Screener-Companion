import { describe, expect, it } from 'vitest';
import type { CompanyFinancials } from '../../parser/types';
import { normalizeAnnouncementEvent, normalizeAnnouncementEvents } from './announcements';

const financials: CompanyFinancials = {
  companyName: 'Dixon Technologies (India) Ltd',
  nseSymbol: 'DIXON',
  bseCode: '540699',
  screenerUrl: 'https://www.screener.in/company/DIXON/consolidated/',
  periodType: 'quarterly',
  periods: ['Dec 2023', 'Mar 2024', 'Jun 2024'],
  isConsolidated: true,
  metrics: [],
  scrapedAt: '2024-07-01T00:00:00.000Z',
};

describe('Announcement Source Normalization', () => {
  it('maps raw exchange announcements to company events', () => {
    const event = normalizeAnnouncementEvent({
      source: 'bse',
      companyName: 'Dixon Technologies (India) Ltd',
      date: '2024-04-10T09:30:00.000Z',
      title: 'Company receives letter of intent for a large order',
      documentUrl: 'https://example.com/announcement.pdf',
      category: 'corporate-announcement',
    }, financials);

    expect(event.companyKey).toBe('DIXON');
    expect(event.period).toBe('Mar 2024');
    expect(event.type).toBe('order_win');
    expect(event.documentUrl).toBe('https://example.com/announcement.pdf');
    expect(event.tags).toContain('corporate-announcement');
  });

  it('deduplicates normalized announcements by event id', () => {
    const events = normalizeAnnouncementEvents([
      {
        source: 'nse',
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-03-18',
        title: 'Board Meeting Intimation',
      },
      {
        source: 'nse',
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-03-18',
        title: 'Board Meeting Intimation',
      },
    ], financials);

    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('board_meeting');
  });
});
