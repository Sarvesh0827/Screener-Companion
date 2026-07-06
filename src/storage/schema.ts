// schema.ts — storage schema types

export interface ComparisonSet {
  name: string;
  screenerUrls: string[];
  selectedMetrics: string[];
  normalizeMode: boolean;
  dateRange?: [string, string]; // [startPeriod, endPeriod]
  updatedAt: string;
}
