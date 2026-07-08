import type { CompanyFinancials, RedFlag } from '../parser/types';
import { detectRedFlags } from '../sidepanel/utils/metrics';
import { getCompanyKey } from './companyKey';
import type { CompanyEvent } from './types';

const FLAG_TITLES: Record<RedFlag['type'], string> = {
  other_income_spike: 'Other income spike',
  tax_rate_anomaly: 'Tax rate anomaly',
  margin_decline_with_sales_growth: 'Margin decline with sales growth',
  outlier_value: 'Statistical outlier',
};

const SEVERITY_TO_IMPORTANCE: Record<RedFlag['severity'], CompanyEvent['importance']> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
};

const MONTH_END: Record<string, string> = {
  jan: '01-31',
  feb: '02-28',
  mar: '03-31',
  apr: '04-30',
  may: '05-31',
  jun: '06-30',
  jul: '07-31',
  aug: '08-31',
  sep: '09-30',
  oct: '10-31',
  nov: '11-30',
  dec: '12-31',
};

export function periodToApproxDate(period: string): string {
  if (period === 'TTM') return new Date().toISOString().slice(0, 10);

  const [monthLabel, year] = period.trim().split(/\s+/);
  const monthEnd = MONTH_END[monthLabel?.toLowerCase()] ?? '01-01';
  return `${year || '1970'}-${monthEnd}`;
}

export function deriveRedFlagEvents(financials: CompanyFinancials): CompanyEvent[] {
  const companyKey = getCompanyKey(financials);
  const fetchedAt = new Date().toISOString();

  return detectRedFlags(financials).map((flag) => {
    const period = financials.periods[flag.periodIndex] ?? '';
    const title = FLAG_TITLES[flag.type];

    return {
      id: [
        companyKey,
        'screener',
        'red_flag',
        flag.type,
        flag.metricKey,
        period,
      ].join(':'),
      companyKey,
      companyName: financials.companyName,
      nseSymbol: financials.nseSymbol,
      bseCode: financials.bseCode,
      screenerUrl: financials.screenerUrl,
      source: 'screener',
      type: 'red_flag',
      date: periodToApproxDate(period),
      period,
      title,
      summary: flag.description,
      tags: ['red-flag', flag.type, flag.metricKey],
      importance: SEVERITY_TO_IMPORTANCE[flag.severity],
      confidence: 0.85,
      fetchedAt,
      metadata: {
        metricKey: flag.metricKey,
        originalType: flag.type,
        severity: flag.severity,
      },
    };
  });
}
