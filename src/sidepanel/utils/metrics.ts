import type { CompanyFinancials, RedFlag } from '../../parser/types';

export function computeCAGR(
  values: (number | null)[],
  periodsPerYear: number,
  years: number
): number | null {
  if (values.length < 1) return null;
  const endIndex = values.length - 1;
  const startIndex = endIndex - (years * periodsPerYear);
  if (startIndex < 0) return null;

  const endVal = values[endIndex];
  const startVal = values[startIndex];

  if (endVal === null || startVal === null || startVal <= 0 || endVal <= 0) {
    return null;
  }

  try {
    return (Math.pow(endVal / startVal, 1 / years) - 1) * 100;
  } catch (err) {
    return null;
  }
}

export function computeYoYGrowth(
  values: (number | null)[],
  periodsPerYear: number
): (number | null)[] {
  const result: (number | null)[] = [];
  for (let i = 0; i < values.length; i++) {
    const prevIdx = i - periodsPerYear;
    if (prevIdx < 0) {
      result.push(null);
      continue;
    }
    const current = values[i];
    const previous = values[prevIdx];
    if (current === null || previous === null || previous === 0) {
      result.push(null);
    } else {
      result.push(((current - previous) / Math.abs(previous)) * 100);
    }
  }
  return result;
}

export function computeQoQGrowth(values: (number | null)[]): (number | null)[] {
  const result: (number | null)[] = [];
  for (let i = 0; i < values.length; i++) {
    const prevIdx = i - 1;
    if (prevIdx < 0) {
      result.push(null);
      continue;
    }
    const current = values[i];
    const previous = values[prevIdx];
    if (current === null || previous === null || previous === 0) {
      result.push(null);
    } else {
      result.push(((current - previous) / Math.abs(previous)) * 100);
    }
  }
  return result;
}

export function computeMarginStability(
  values: (number | null)[],
  trailingN: number
): number | null {
  const slice = values.slice(-trailingN).filter((v): v is number => v !== null);
  if (slice.length < 2) return null;

  const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
  const variance = slice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (slice.length - 1);
  return Math.sqrt(variance);
}

export function detectRedFlags(financials: CompanyFinancials): RedFlag[] {
  const flags: RedFlag[] = [];
  const pYears = financials.periodType === 'quarterly' ? 4 : 1;

  const findMetricValues = (key: string) => financials.metrics.find(m => m.key === key)?.values || [];

  const sales = findMetricValues('sales');
  const opm = findMetricValues('opm_percent');
  const otherIncome = findMetricValues('other_income');
  const op = findMetricValues('operating_profit');
  const tax = findMetricValues('tax_percent');

  // Compute helper values
  const salesYoY = computeYoYGrowth(sales, pYears);

  for (let i = 0; i < financials.periods.length; i++) {
    const period = financials.periods[i];

    // 1. Other income spike
    if (i >= 4) {
      const oiVal = otherIncome[i];
      if (oiVal !== null && oiVal > 0) {
        const oiHistory = otherIncome.slice(i - 4, i).filter((v): v is number => v !== null);
        if (oiHistory.length > 0) {
          const oiAvg = oiHistory.reduce((a, b) => a + b, 0) / oiHistory.length;
          const opVal = op[i] || 0;
          if (oiVal > 2 * oiAvg && (opVal === 0 || (oiVal / opVal) > 0.15)) {
            flags.push({
              type: 'other_income_spike',
              metricKey: 'other_income',
              periodIndex: i,
              severity: 'medium',
              description: `${period}: Other income (₹${oiVal}cr) is more than 2x the 4-period average (₹${oiAvg.toFixed(1)}cr) and represents >15% of Operating Profit.`,
            });
          }
        }
      }
    }

    // 2. Tax rate anomaly
    if (i >= 4) {
      const taxVal = tax[i];
      if (taxVal !== null) {
        const taxHistory = tax.slice(i - 4, i).filter((v): v is number => v !== null);
        if (taxHistory.length > 0) {
          const taxAvg = taxHistory.reduce((a, b) => a + b, 0) / taxHistory.length;
          if (Math.abs(taxVal - taxAvg) > 8) {
            flags.push({
              type: 'tax_rate_anomaly',
              metricKey: 'tax_percent',
              periodIndex: i,
              severity: 'low',
              description: `${period}: Tax rate (${taxVal}%) deviates by more than 8% from the 4-period average (${taxAvg.toFixed(1)}%).`,
            });
          }
        }
      }
    }

    // 3. Margin decline with sales growth
    const sYoY = salesYoY[i];
    const prevOPMIdx = i - pYears;
    if (sYoY !== null && sYoY > 5 && prevOPMIdx >= 0) {
      const opmVal = opm[i];
      const prevOpmVal = opm[prevOPMIdx];
      if (opmVal !== null && prevOpmVal !== null && opmVal < prevOpmVal) {
        flags.push({
          type: 'margin_decline_with_sales_growth',
          metricKey: 'opm_percent',
          periodIndex: i,
          severity: 'medium',
          description: `${period}: Sales grew by ${sYoY.toFixed(1)}% YoY, but OPM fell from ${prevOpmVal}% to ${opmVal}%.`,
        });
      }
    }

    // 4. Outlier values (Sales, Profit, etc. > 2 stddevs from 4-period mean)
    financials.metrics.forEach(metric => {
      const vals = metric.values;
      if (i >= 4) {
        const currentVal = vals[i];
        if (currentVal !== null) {
          const history = vals.slice(i - 4, i).filter((v): v is number => v !== null);
          if (history.length >= 3) {
            const mean = history.reduce((a, b) => a + b, 0) / history.length;
            const variance = history.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / history.length;
            const std = Math.sqrt(variance);
            if (std > 0 && Math.abs(currentVal - mean) > 2 * std) {
              flags.push({
                type: 'outlier_value',
                metricKey: metric.key,
                periodIndex: i,
                severity: 'low',
                description: `${period}: ${metric.label} (₹${currentVal}) is a statistical outlier (>2 stddev from trailing mean).`,
              });
            }
          }
        }
      }
    });
  }

  return flags;
}
