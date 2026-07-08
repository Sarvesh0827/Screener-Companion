import { describe, expect, it } from 'vitest';
import type { CompanyFinancials } from '../../parser/types';
import { fetchExchangeAnnouncements, parseBseAnnouncementRows, parseNseAnnouncementRows } from './exchangeAnnouncements';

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

describe('Exchange Announcement Fetch Parsing', () => {
  it('parses NSE-style rows', () => {
    const rows = parseNseAnnouncementRows([
      {
        desc: 'Credit Rating',
        an_dt: '18-03-2024 15:40:00',
        attchmntFile: 'https://example.com/nse.pdf',
        attchmntText: 'ICRA rating update',
      },
    ], financials);

    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe('nse');
    expect(rows[0].title).toBe('Credit Rating');
    expect(rows[0].documentUrl).toBe('https://example.com/nse.pdf');
  });

  it('parses BSE-style rows and expands attachment names', () => {
    const rows = parseBseAnnouncementRows([
      {
        HEADLINE: 'Board Meeting Intimation',
        NEWS_DT: '2024-03-18T10:00:00',
        ATTACHMENTNAME: 'announcement.pdf',
        CATEGORYNAME: 'Company Update',
      },
    ], financials);

    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe('bse');
    expect(rows[0].title).toBe('Board Meeting Intimation');
    expect(rows[0].documentUrl).toBe('https://www.bseindia.com/xml-data/corpfiling/AttachLive/announcement.pdf');
  });

  it('surfaces an error when all exchange requests fail', async () => {
    const failingFetch = async () => new Response('blocked', { status: 403 });

    await expect(fetchExchangeAnnouncements(financials, {
      fetcher: failingFetch as typeof fetch,
    })).rejects.toThrow('Could not refresh announcements from NSE/BSE.');
  });
});
