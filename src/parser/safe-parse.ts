import { parseScreenerPage, ParserError } from './screener-parser';
import type { CompanyFinancials, PeriodType } from './types';

export interface SafeParsedScreenerPage {
  quarterly: CompanyFinancials;
  annual: CompanyFinancials;
  warnings: string[];
}

function warningFor(periodType: PeriodType, err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return `${periodType} parse skipped: ${message}`;
}

function emptyFinancialsFrom(base: CompanyFinancials, periodType: PeriodType): CompanyFinancials {
  return {
    ...base,
    periodType,
    periods: [],
    metrics: [],
    scrapedAt: new Date().toISOString(),
  };
}

export function parseScreenerPageSafely(doc: Document, screenerUrl: string): SafeParsedScreenerPage {
  const warnings: string[] = [];
  let quarterly: CompanyFinancials | null = null;
  let annual: CompanyFinancials | null = null;

  try {
    quarterly = parseScreenerPage(doc, screenerUrl, 'quarterly');
  } catch (err) {
    warnings.push(warningFor('quarterly', err));
  }

  try {
    annual = parseScreenerPage(doc, screenerUrl, 'annual');
  } catch (err) {
    warnings.push(warningFor('annual', err));
  }

  if (!quarterly && !annual) {
    throw new ParserError(warnings.join(' | ') || 'Could not parse Screener page.');
  }

  if (!quarterly && annual) {
    quarterly = emptyFinancialsFrom(annual, 'quarterly');
  }

  if (!annual && quarterly) {
    annual = emptyFinancialsFrom(quarterly, 'annual');
  }

  if (!quarterly || !annual) {
    throw new ParserError(warnings.join(' | ') || 'Could not parse complete Screener page.');
  }

  return {
    quarterly,
    annual,
    warnings,
  };
}
