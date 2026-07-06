import type { CompanyFinancials, MetricRow, PeriodType } from './types';
import { SELECTORS, METRIC_KEY_MAP } from './selectors';

export class ParserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParserError';
  }
}

export function parseNumber(valStr: string): number | null {
  const cleanStr = valStr.trim().replace(/,/g, '');
  if (!cleanStr || cleanStr === '-' || cleanStr === '—') {
    return null;
  }
  
  // Handle brackets e.g. (120) -> -120
  const negativeMatch = cleanStr.match(/^\((.*)\)$/);
  if (negativeMatch) {
    const val = parseFloat(negativeMatch[1]);
    return isNaN(val) ? null : -val;
  }

  const val = parseFloat(cleanStr);
  return isNaN(val) ? null : val;
}

export function parseScreenerPage(
  doc: Document,
  screenerUrl: string,
  periodType: PeriodType
): CompanyFinancials {
  // Find Company Name
  const nameEl = doc.querySelector(SELECTORS.companyName);
  if (!nameEl) {
    throw new ParserError("Could not find company name h1 element.");
  }
  const companyName = nameEl.textContent?.trim() || "";

  // Parse NSE Symbol / BSE Code
  let bseCode: string | undefined;
  let nseSymbol: string | undefined;

  const links = doc.querySelectorAll(SELECTORS.companyLinks);
  links.forEach(el => {
    const text = el.textContent || "";
    if (text.includes("BSE:")) {
      bseCode = text.replace("BSE:", "").trim();
    } else if (text.includes("NSE:")) {
      nseSymbol = text.replace("NSE:", "").trim();
    }
  });

  // Find table
  const tableSelector = periodType === 'quarterly' ? SELECTORS.quartersTable : SELECTORS.pnlTable;
  const tableEl = doc.querySelector(tableSelector);
  if (!tableEl) {
    throw new ParserError(`Could not find ${periodType} table via selector: ${tableSelector}`);
  }

  // Parse Periods from thead
  const headerRow = tableEl.querySelector(SELECTORS.tableHeaderRow);
  if (!headerRow) {
    throw new ParserError(`Could not find table header row in ${periodType} table.`);
  }

  const headerCells = headerRow.querySelectorAll('th, td');
  const periods: string[] = [];
  // Skip the first cell (which is the label column)
  for (let i = 1; i < headerCells.length; i++) {
    const text = headerCells[i].textContent?.trim() || "";
    if (text) {
      periods.push(text);
    }
  }

  // Parse Rows
  const bodyRows = tableEl.querySelectorAll(SELECTORS.tableBodyRows);
  const metrics: MetricRow[] = [];

  bodyRows.forEach((row, rowIndex) => {
    try {
      const cells = row.querySelectorAll('td, th');
      if (cells.length === 0) return;

      // Extract label and normalize
      const rawLabel = cells[0].textContent?.trim() || "";
      // Strip trailing '+' icon and extra spacing
      const label = rawLabel.replace(/\+$/, '').trim().replace(/\s+/g, ' ');

      const mapping = METRIC_KEY_MAP[label];
      if (!mapping) {
        // Skip unmapped rows like "Dividend Payout %" unless mapped
        return;
      }

      const values: (number | null)[] = [];
      // Parse values starting from col index 1, up to periods length
      for (let i = 1; i <= periods.length; i++) {
        if (i < cells.length) {
          const val = parseNumber(cells[i].textContent || "");
          values.push(val);
        } else {
          values.push(null);
        }
      }

      metrics.push({
        label,
        key: mapping.key,
        values,
        unit: mapping.unit
      });
    } catch (err) {
      console.warn(`Failed parsing row ${rowIndex} in ${periodType} table:`, err);
    }
  });

  // Determine isConsolidated: check if "Consolidated Figures" is in the text of the table section or body
  const sectionId = periodType === 'quarterly' ? 'quarters' : 'profit-loss';
  const sectionEl = doc.getElementById(sectionId);
  const textToCheck = sectionEl ? (sectionEl.textContent || "") : (doc.body.textContent || "");
  const isConsolidated = textToCheck.includes("Consolidated Figures");

  const topRatios: Record<string, string> = {};
  const ratioEls = doc.querySelectorAll('#top-ratios li');
  ratioEls.forEach(li => {
    const nameEl = li.querySelector('.name');
    const valueEl = li.querySelector('.value');
    if (nameEl && valueEl) {
      const name = nameEl.textContent?.trim().replace(/\s+/g, ' ') || '';
      const val = valueEl.textContent?.trim().replace(/\s+/g, ' ') || '';
      if (name) {
        topRatios[name] = val;
      }
    }
  });

  return {
    companyName,
    nseSymbol,
    bseCode,
    screenerUrl,
    periodType,
    periods,
    isConsolidated,
    metrics,
    topRatios,
    scrapedAt: new Date().toISOString(),
  };
}
