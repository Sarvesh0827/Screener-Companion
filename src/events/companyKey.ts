import type { CompanyFinancials } from '../parser/types';

export function getCompanyKey(financials: CompanyFinancials): string {
  return financials.nseSymbol || financials.bseCode || financials.screenerUrl;
}
