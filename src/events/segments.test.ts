import { describe, expect, it } from 'vitest';
import { createSegmentRevenuePoint, groupSegmentsByPeriod } from './segments';

describe('Segment Revenue', () => {
  it('creates stable segment point ids', () => {
    const point = createSegmentRevenuePoint({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      period: 'FY24',
      date: '2024-03-31',
      segmentName: 'Mobile and EMS',
      revenue: 12000,
      source: 'manual',
      confidence: 1,
    });

    expect(point.id).toBe('DIXON:FY24:mobile-and-ems:manual');
  });

  it('groups segment points by period', () => {
    const points = [
      createSegmentRevenuePoint({
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        period: 'FY24',
        date: '2024-03-31',
        segmentName: 'Mobile',
        revenue: 100,
        source: 'manual',
        confidence: 1,
      }),
      createSegmentRevenuePoint({
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        period: 'FY24',
        date: '2024-03-31',
        segmentName: 'Lighting',
        revenue: 50,
        source: 'manual',
        confidence: 1,
      }),
    ];

    const grouped = groupSegmentsByPeriod(points);

    expect(grouped).toHaveLength(1);
    expect(grouped[0].totalRevenue).toBe(150);
  });
});
