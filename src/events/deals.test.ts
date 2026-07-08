import { describe, expect, it } from 'vitest';
import { createMarketDeal, marketDealToEvent } from './deals';

describe('Market Deals', () => {
  it('creates stable market deal ids', () => {
    const deal = createMarketDeal({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      date: '2024-06-18',
      dealType: 'bulk',
      partyName: 'Example Capital Fund',
      side: 'buy',
      quantity: 125000,
      price: 9123.45,
      exchange: 'nse',
    });

    expect(deal.id).toBe('DIXON:nse:bulk:2024-06-18:buy:example-capital-fund:125000:9123.45');
  });

  it('converts market deals into timeline events', () => {
    const deal = createMarketDeal({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      date: '2024-06-18',
      dealType: 'block',
      partyName: 'Example Capital Fund',
      side: 'sell',
      quantity: 250000,
      price: 9000,
      exchange: 'bse',
    });

    const event = marketDealToEvent(deal);

    expect(event.type).toBe('block_deal');
    expect(event.importance).toBe('high');
    expect(event.summary).toContain('sold 2,50,000 shares');
  });
});
