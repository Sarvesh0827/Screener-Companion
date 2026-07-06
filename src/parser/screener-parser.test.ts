import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import * as fs from 'fs';
import * as path from 'path';
import { parseScreenerPage } from './screener-parser';

describe('Screener Parser Tests', () => {
  it('should parse Dixon Quarters data correctly', () => {
    const filePath = path.resolve(__dirname, '../../tests/fixtures/dixon-quarters.html');
    const html = fs.readFileSync(filePath, 'utf8');
    const dom = new JSDOM(html);
    const doc = dom.window.document;

    const data = parseScreenerPage(doc, 'https://www.screener.in/company/DIXON/consolidated/', 'quarterly');

    expect(data.companyName).toBe('Dixon Technologies (India) Ltd');
    expect(data.bseCode).toBe('540699');
    expect(data.nseSymbol).toBe('DIXON');
    expect(data.isConsolidated).toBe(true);
    expect(data.periodType).toBe('quarterly');

    // Periods check
    expect(data.periods.length).toBeGreaterThan(0);
    expect(data.periods[0]).toBe('Mar 2023');

    // Metrics check
    const sales = data.metrics.find(m => m.key === 'sales');
    expect(sales).toBeDefined();
    expect(sales?.label).toBe('Sales');
    expect(sales?.values[0]).toBe(3065); // Mar 2023
    expect(sales?.values[1]).toBe(3272); // Jun 2023

    const opm = data.metrics.find(m => m.key === 'opm_percent');
    expect(opm).toBeDefined();
    expect(opm?.unit).toBe('percent');
    expect(opm?.values[0]).toBe(5); // 5%
  });

  it('should parse Havells P&L data correctly', () => {
    const filePath = path.resolve(__dirname, '../../tests/fixtures/havells-pnl.html');
    const html = fs.readFileSync(filePath, 'utf8');
    const dom = new JSDOM(html);
    const doc = dom.window.document;

    const data = parseScreenerPage(doc, 'https://www.screener.in/company/HAVELLS/consolidated/', 'annual');

    expect(data.companyName).toBe('Havells India Ltd');
    expect(data.isConsolidated).toBe(true);
    expect(data.periodType).toBe('annual');

    const netProfit = data.metrics.find(m => m.key === 'net_profit');
    expect(netProfit).toBeDefined();
    expect(netProfit?.values.length).toBe(data.periods.length);
  });
});
