export interface SegmentRevenuePoint {
  id: string;
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  period: string;
  date: string;
  segmentName: string;
  revenue: number | null;
  marginPercent?: number | null;
  source: 'investor_presentation' | 'annual_report' | 'concall' | 'manual';
  sourceUrl?: string;
  confidence: number;
  fetchedAt: string;
}

export interface SegmentRevenuePointInput extends Omit<SegmentRevenuePoint, 'id' | 'fetchedAt'> {
  fetchedAt?: string;
}

function slugPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export function createSegmentRevenuePoint(input: SegmentRevenuePointInput): SegmentRevenuePoint {
  return {
    ...input,
    id: [
      input.companyKey,
      input.period,
      slugPart(input.segmentName),
      input.source,
    ].join(':'),
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
  };
}

export function groupSegmentsByPeriod(points: SegmentRevenuePoint[]) {
  const periods = new Map<string, SegmentRevenuePoint[]>();

  points.forEach((point) => {
    const existing = periods.get(point.period) ?? [];
    existing.push(point);
    periods.set(point.period, existing);
  });

  return Array.from(periods.entries())
    .map(([period, segmentPoints]) => ({
      period,
      date: segmentPoints[0]?.date ?? '',
      points: segmentPoints.slice().sort((a, b) => a.segmentName.localeCompare(b.segmentName)),
      totalRevenue: segmentPoints.reduce((sum, point) => sum + (point.revenue ?? 0), 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
