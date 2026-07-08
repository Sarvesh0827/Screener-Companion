import { describe, expect, it } from 'vitest';
import { normalizeMarketDealRows } from './deals';

describe('Market Deal Source Normalization', () => {
  it('normalizes exchange-like deal rows', () => {
    const deals = normalizeMarketDealRows([
      {
        Date: '2024-06-18',
        'Client Name': 'Example Capital',
        'Buy/Sell': 'BUY',
        'Quantity Traded': '1,25,000',
        'Trade Price / Wght. Avg. Price': '9123.45',
      },
    ], {
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      exchange: 'nse',
      fallbackDealType: 'bulk',
    });

    expect(deals).toHaveLength(1);
    expect(deals[0].side).toBe('buy');
    expect(deals[0].quantity).toBe(125000);
    expect(deals[0].price).toBe(9123.45);
  });
});
