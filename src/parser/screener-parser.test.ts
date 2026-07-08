import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import * as fs from 'fs';
import * as path from 'path';
import { parseScreenerPage } from './screener-parser';
import { parseScreenerPageSafely } from './safe-parse';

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

  it('should normalize bank style revenue and financing rows', () => {
    const html = `
      <main>
        <h1 class="h2">Capital Small Finance Bank Ltd</h1>
        <div class="company-links"><a>NSE: CAPITALSFB</a><a>BSE: 544120</a></div>
        <section id="quarters">
          <table class="data-table">
            <thead><tr><th></th><th>Mar 2024</th><th>Jun 2024</th></tr></thead>
            <tbody>
              <tr><td>Revenue +</td><td>310</td><td>325</td></tr>
              <tr><td>Financing Profit</td><td>74</td><td>82</td></tr>
              <tr><td>Financing Margin %</td><td>24</td><td>25</td></tr>
              <tr><td>Net Profit +</td><td>32</td><td>35</td></tr>
            </tbody>
          </table>
        </section>
        <section id="profit-loss">
          <table class="data-table">
            <thead><tr><th></th><th>Mar 2024</th><th>Mar 2025</th></tr></thead>
            <tbody>
              <tr><td>Revenue +</td><td>1200</td><td>1350</td></tr>
              <tr><td>Financing Profit</td><td>280</td><td>315</td></tr>
              <tr><td>Financing Margin %</td><td>23</td><td>23</td></tr>
              <tr><td>Net Profit +</td><td>120</td><td>146</td></tr>
            </tbody>
          </table>
        </section>
      </main>
    `;
    const dom = new JSDOM(html);
    const data = parseScreenerPage(dom.window.document, 'https://www.screener.in/company/CAPITALSFB/', 'quarterly');

    expect(data.nseSymbol).toBe('CAPITALSFB');
    expect(data.metrics.find(m => m.key === 'sales')?.label).toBe('Revenue');
    expect(data.metrics.find(m => m.key === 'operating_profit')?.label).toBe('Financing Profit');
    expect(data.metrics.find(m => m.key === 'opm_percent')?.label).toBe('Financing Margin %');
  });

  it('should keep importing a page when one financial section is unavailable', () => {
    const html = `
      <main>
        <h1>Quarterly Only Ltd</h1>
        <section id="quarters">
          <table class="data-table">
            <thead><tr><th></th><th>Mar 2024</th></tr></thead>
            <tbody><tr><td>Sales</td><td>100</td></tr></tbody>
          </table>
        </section>
      </main>
    `;
    const dom = new JSDOM(html);
    const data = parseScreenerPageSafely(dom.window.document, 'https://www.screener.in/company/QONLY/');

    expect(data.quarterly.metrics.find(m => m.key === 'sales')?.values).toEqual([100]);
    expect(data.annual.periodType).toBe('annual');
    expect(data.annual.metrics).toEqual([]);
    expect(data.warnings.some(warning => warning.includes('annual parse skipped'))).toBe(true);
  });
});
