import { describe, expect, it } from 'vitest';
import type { CompanyFinancials } from '../../parser/types';
import { parseSegmentRevenueFromPdfPages } from './segmentTextParser';
import type { SegmentSourceDocument } from './screenerSegmentSources';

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

const source: SegmentSourceDocument = {
  title: 'May 2026 Investor Presentation',
  url: 'https://example.com/presentation.pdf',
  date: '2026-05-01',
  source: 'investor_presentation',
};

describe('segment revenue PDF text parser', () => {
  it('extracts annual segment revenue from Dixon-style presentation pages', () => {
    const pages = [
      '75% ₹9,102 ₹9,750 Q4 FY25 Q3 FY26 Q4 FY26 Revenue (Crs) ₹349 ₹350 FY25 FY26 Revenue contribution Q4 FY25 Q4 FY26 Operating Profit contribution Operating Profit (Crs) ₹33,043 ₹44,257 FY25 FY26 Revenue (Crs) 34% 35% Revenue contribution Operating Profit contribution FY25 FY26 Capital employed(₹Crs) ROCE% Mobile & Other EMS Division 1,803',
      'Consumer Electronics & Appliances (LED TV & Refrigerator) Revenue contribution Q4 FY25 Q4 FY26 Operating Profit contribution ODM Operating Profit (Crs) ₹3,590 ₹2,892 FY25 FY26 Revenue (Crs) -19% Revenue contribution Operating Profit contribution FY25 FY26 Capital employed(Crs)',
      'Home Appliances Revenue contribution ODM Operating Profit (Crs) ₹150 ₹158 FY25 FY26 ₹1,366 ₹1,426 FY25 FY26 Revenue (Crs) 4% 5% Revenue contribution Operating Profit contribution',
    ];

    const points = parseSegmentRevenueFromPdfPages(pages, financials, source);

    expect(points).toHaveLength(6);
    expect(points).toEqual(expect.arrayContaining([
      expect.objectContaining({ segmentName: 'Mobile & Other EMS Division', period: 'FY26', revenue: 44257 }),
      expect.objectContaining({ segmentName: 'Consumer Electronics & Appliances (LED TV & Refrigerator)', period: 'FY26', revenue: 2892 }),
      expect.objectContaining({ segmentName: 'Home Appliances', period: 'FY25', revenue: 1366 }),
    ]));
  });

  it('extracts segment revenue from annual-report style segment tables', () => {
    const pages = [
      [
        'Notes to Consolidated Financial Statements FY26 FY25',
        'Segment Revenue (Rs. in crores)',
        'Consumer Electronics 2,892 3,590',
        'Lighting Products 1,426 1,366',
        'Mobile & Other EMS 44,257 33,043',
        'Total 48,575 38,000',
        'Segment Results',
        'Consumer Electronics 120 110',
      ].join(' '),
    ];

    const points = parseSegmentRevenueFromPdfPages(pages, financials, {
      ...source,
      source: 'annual_report',
      period: 'FY26',
      date: '2026-03-31',
    });

    expect(points).toEqual(expect.arrayContaining([
      expect.objectContaining({ segmentName: 'Consumer Electronics', period: 'FY26', revenue: 2892 }),
      expect.objectContaining({ segmentName: 'Consumer Electronics', period: 'FY25', revenue: 3590 }),
      expect.objectContaining({ segmentName: 'Lighting Products', period: 'FY26', revenue: 1426 }),
      expect.objectContaining({ segmentName: 'Mobile & Other EMS', period: 'FY25', revenue: 33043 }),
    ]));
    expect(points).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ segmentName: 'Total' }),
    ]));
  });

  it('extracts segment sales when annual reports label the row as revenue from operations', () => {
    const pages = [
      [
        'Information about operating segments FY 2026 FY 2025',
        'Revenue from operations (INR in crores)',
        'Wires and Cables 8,125.50 7,601.20',
        'Switchgears 2,118.10 1,992.40',
        'Lighting and Fixtures 1,408.00 1,350.75',
        'Unallocated 25.10 20.20',
        'Segment profit',
      ].join(' '),
    ];

    const points = parseSegmentRevenueFromPdfPages(pages, financials, {
      ...source,
      source: 'annual_report',
      period: 'FY26',
      date: '2026-03-31',
    });

    expect(points).toEqual(expect.arrayContaining([
      expect.objectContaining({ segmentName: 'Wires and Cables', period: 'FY26', revenue: 8125.5 }),
      expect.objectContaining({ segmentName: 'Switchgears', period: 'FY25', revenue: 1992.4 }),
      expect.objectContaining({ segmentName: 'Lighting and Fixtures', period: 'FY26', revenue: 1408 }),
    ]));
    expect(points).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ segmentName: 'Unallocated' }),
    ]));
  });
});
