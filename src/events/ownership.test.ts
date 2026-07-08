import { describe, expect, it } from 'vitest';
import { derivePledgeEvents, type PledgePoint } from './ownership';

const points: PledgePoint[] = [
  {
    companyKey: 'ABC',
    period: 'Dec 2023',
    date: '2023-12-31',
    pledgedPromoterHoldingPercent: 0,
    pledgedTotalCapitalPercent: 0,
    source: 'bse',
    fetchedAt: '2024-01-01T00:00:00.000Z',
  },
  {
    companyKey: 'ABC',
    period: 'Mar 2024',
    date: '2024-03-31',
    pledgedPromoterHoldingPercent: 6.5,
    pledgedTotalCapitalPercent: 3.2,
    source: 'bse',
    fetchedAt: '2024-04-01T00:00:00.000Z',
  },
  {
    companyKey: 'ABC',
    period: 'Jun 2024',
    date: '2024-06-30',
    pledgedPromoterHoldingPercent: 28,
    pledgedTotalCapitalPercent: 14,
    source: 'bse',
    fetchedAt: '2024-07-01T00:00:00.000Z',
  },
];

describe('Ownership Events', () => {
  it('creates events when pledge appears and becomes high', () => {
    const events = derivePledgeEvents({
      companyKey: 'ABC',
      companyName: 'ABC Ltd',
      nseSymbol: 'ABC',
    }, points);

    expect(events).toHaveLength(2);
    expect(events[0].title).toBe('Promoter pledge appeared');
    expect(events[1].importance).toBe('high');
    expect(events[1].tags).toContain('high-pledge');
  });
});
