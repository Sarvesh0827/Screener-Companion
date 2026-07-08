import { describe, expect, it } from 'vitest';
import { eventDateToPeriodValue, findNearestPeriodForDate, parsePeriodValue } from './date';

describe('Event Date Helpers', () => {
  it('parses financial period labels into sortable values', () => {
    expect(parsePeriodValue('Mar 2024')).toBe(202403);
    expect(parsePeriodValue('Dec 2023')).toBe(202312);
    expect(parsePeriodValue('TTM')).toBe(Number.POSITIVE_INFINITY);
  });

  it('converts ISO dates into comparable period values', () => {
    expect(eventDateToPeriodValue('2024-03-18T10:00:00.000Z')).toBe(202403);
  });

  it('finds the nearest chart period for an event date', () => {
    const period = findNearestPeriodForDate('2024-04-10', ['Dec 2023', 'Mar 2024', 'Jun 2024']);

    expect(period).toBe('Mar 2024');
  });
});
