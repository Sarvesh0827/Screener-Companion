import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseScreenerShareholding } from './ownership-parser.mjs';

describe('screener ownership parser', () => {
  it('extracts quarterly shareholding points from Dixon page html', async () => {
    const html = await readFile(resolve('tests/fixtures/dixon-quarters.html'), 'utf8');
    const points = parseScreenerShareholding(html, {
      companyKey: 'DIXON',
      source: 'screener',
      fetchedAt: '2026-07-08T00:00:00.000Z',
    });

    expect(points).toHaveLength(12);
    expect(points[0]).toMatchObject({
      companyKey: 'DIXON',
      period: 'Jun 2023',
      promoterPercent: 34.04,
      fiiPercent: 15,
      diiPercent: 24.61,
      publicPercent: 26.36,
      otherPercent: null,
      source: 'screener',
    });
    expect(points.at(-1)?.date).toContain('2026-03-31');
  });

  it('adds government and others rows into otherPercent', async () => {
    const html = await readFile(resolve('tests/fixtures/havells-pnl.html'), 'utf8');
    const points = parseScreenerShareholding(html, {
      companyKey: 'HAVELLS',
      source: 'screener',
      fetchedAt: '2026-07-08T00:00:00.000Z',
    });

    expect(points[0]).toMatchObject({
      period: 'Jun 2023',
      promoterPercent: 59.43,
      fiiPercent: 23.79,
      diiPercent: 9.68,
      publicPercent: 6.95,
    });
    expect(points[0].otherPercent).toBeCloseTo(0.13);
  });

  it('can parse yearly shareholding when requested', async () => {
    const html = await readFile(resolve('tests/fixtures/dixon-quarters.html'), 'utf8');
    const points = parseScreenerShareholding(html, {
      companyKey: 'DIXON',
      source: 'screener',
      fetchedAt: '2026-07-08T00:00:00.000Z',
    }, {
      periodType: 'yearly',
    });

    expect(points[0].period).toBe('Mar 2018');
    expect(points.at(-1)?.period).toBe('Mar 2026');
  });
});
