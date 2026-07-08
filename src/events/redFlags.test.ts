import { describe, expect, it } from 'vitest';
import type { CompanyFinancials } from '../parser/types';
import { deriveRedFlagEvents, periodToApproxDate } from './redFlags';

describe('Red Flag Events', () => {
  it('converts period labels into approximate event dates', () => {
    expect(periodToApproxDate('Mar 2024')).toBe('2024-03-31');
    expect(periodToApproxDate('Jun 2023')).toBe('2023-06-30');
  });

  it('derives timeline events from financial red flags', () => {
    const financials: CompanyFinancials = {
      companyName: 'Example Ltd',
      nseSymbol: 'EXAMPLE',
      screenerUrl: 'https://www.screener.in/company/EXAMPLE/',
      periodType: 'quarterly',
      periods: ['Mar 2023', 'Jun 2023', 'Sep 2023', 'Dec 2023', 'Mar 2024'],
      isConsolidated: true,
      scrapedAt: '2024-04-01T00:00:00.000Z',
      metrics: [
        {
          label: 'Sales',
          key: 'sales',
          unit: 'crores',
          values: [100, 100, 100, 100, 140],
        },
        {
          label: 'OPM %',
          key: 'opm_percent',
          unit: 'percent',
          values: [20, 20, 20, 20, 10],
        },
      ],
    };

    const events = deriveRedFlagEvents(financials);

    expect(events.some((event) => event.title === 'Margin decline with sales growth')).toBe(true);
    expect(events[0].source).toBe('screener');
    expect(events[0].type).toBe('red_flag');
  });
});
