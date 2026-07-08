const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export function parsePeriodValue(period: string): number {
  if (period === 'TTM') return Number.POSITIVE_INFINITY;

  const parts = period.trim().split(/\s+/);
  if (parts.length !== 2) return 0;

  const month = MONTHS[parts[0].toLowerCase()] ?? 0;
  const year = Number.parseInt(parts[1], 10) || 0;
  return year * 100 + month;
}

export function eventDateToPeriodValue(date: string): number {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return 0;
  return parsed.getUTCFullYear() * 100 + parsed.getUTCMonth() + 1;
}

export function findNearestPeriodForDate(date: string, periods: string[]): string | undefined {
  if (periods.length === 0) return undefined;

  const target = eventDateToPeriodValue(date);
  if (target === 0) return undefined;

  return periods
    .slice()
    .sort((a, b) => Math.abs(parsePeriodValue(a) - target) - Math.abs(parsePeriodValue(b) - target))[0];
}
