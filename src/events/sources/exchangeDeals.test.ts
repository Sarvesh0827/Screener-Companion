import { describe, expect, it } from 'vitest';
import { fetchOfficialExchangeDeals, getOfficialDealSourceLinks } from './exchangeDeals';
import type { CompanyFinancials } from '../../parser/types';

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

describe('official exchange deal source', () => {
  it('normalizes NSE bulk/block API rows', async () => {
    const fetcher = async (input: URL | RequestInfo) => {
      const url = String(input);
      const isBulk = url.includes('optionType=bulk_deals');
      return new Response(JSON.stringify({
        data: isBulk
          ? [{
              BD_DT_DATE: '2026-06-18',
              BD_SYMBOL: 'DIXON',
              BD_CLIENT_NAME: 'Example Capital Fund',
              BD_BUY_SELL: 'BUY',
              BD_QTY_TRD: '1,25,000',
              BD_TP_WATP: '9123.45',
            }]
          : [],
      }), { status: 200 });
    };

    const result = await fetchOfficialExchangeDeals(financials, { fetcher });

    expect(result.status).toBe('success');
    expect(result.deals).toHaveLength(1);
    expect(result.deals[0]).toMatchObject({
      companyKey: 'DIXON',
      exchange: 'nse',
      dealType: 'bulk',
      side: 'buy',
      quantity: 125000,
      price: 9123.45,
    });
  });

  it('reports guarded HTML responses without treating them as no data', async () => {
    const fetcher = async () => new Response('<!DOCTYPE html><html><title>NSE India</title></html>', { status: 200 });

    const result = await fetchOfficialExchangeDeals(financials, { fetcher });

    expect(result.status).toBe('blocked');
    expect(result.message).toContain('HTML guard page');
  });

  it('normalizes BHEL block deal rows from the NSE archive shape', async () => {
    const bhelFinancials: CompanyFinancials = {
      ...financials,
      companyName: 'Bharat Heavy Electricals Ltd',
      nseSymbol: 'BHEL',
      bseCode: '500103',
      screenerUrl: 'https://www.screener.in/company/BHEL/',
    };
    const fetcher = async (input: URL | RequestInfo) => {
      const url = String(input);
      const isBlock = url.includes('optionType=block_deals');
      return new Response(JSON.stringify({
        data: isBlock
          ? [
              {
                BD_DT_DATE: '30-MAR-2026',
                BD_DT_ORDER: '2026-03-29T18:30:00.000Z',
                BD_SYMBOL: 'BHEL',
                BD_CLIENT_NAME: 'GOLDMAN SACHS BANK EUROPE SE - ODI',
                BD_BUY_SELL: 'BUY',
                BD_QTY_TRD: 1235703,
                BD_TP_WATP: 251,
              },
              {
                BD_DT_DATE: '30-MAR-2026',
                BD_DT_ORDER: '2026-03-29T18:30:00.000Z',
                BD_SYMBOL: 'BHEL',
                BD_CLIENT_NAME: 'MORGAN STANLEY ASIA SINGAPORE PTE',
                BD_BUY_SELL: 'SELL',
                BD_QTY_TRD: 1235703,
                BD_TP_WATP: 251,
              },
            ]
          : [],
      }), { status: 200 });
    };

    const result = await fetchOfficialExchangeDeals(bhelFinancials, { fetcher });

    expect(result.status).toBe('success');
    expect(result.deals).toHaveLength(2);
    expect(result.deals.map((deal) => deal.side).sort()).toEqual(['buy', 'sell']);
    expect(result.deals[0]).toMatchObject({
      companyKey: 'BHEL',
      exchange: 'nse',
      dealType: 'block',
      date: '2026-03-30',
      quantity: 1235703,
      price: 251,
    });
  });

  it('exposes official source links', () => {
    const links = getOfficialDealSourceLinks();

    expect(links.nse).toContain('nseindia.com');
    expect(links.bseBulk).toContain('bseindia.com');
    expect(links.bseBlock).toContain('bseindia.com');
  });
});
