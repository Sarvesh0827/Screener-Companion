import { createCompanyEvent } from './eventFactory';
import type { CompanyEvent } from './types';

export interface CompanyIdentity {
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
}

export interface ShareholdingPoint {
  companyKey: string;
  period: string;
  date: string;
  promoterPercent: number | null;
  fiiPercent: number | null;
  diiPercent: number | null;
  mutualFundPercent: number | null;
  publicPercent: number | null;
  otherPercent: number | null;
  source: 'bse' | 'nse' | 'screener' | 'company_ir' | 'brightdata';
  fetchedAt: string;
}

export interface PledgePoint {
  companyKey: string;
  period: string;
  date: string;
  pledgedPromoterHoldingPercent: number | null;
  pledgedTotalCapitalPercent: number | null;
  source: 'bse' | 'nse' | 'screener' | 'company_ir' | 'brightdata';
  fetchedAt: string;
}

export function ownershipPointKey(point: Pick<ShareholdingPoint | PledgePoint, 'companyKey' | 'period' | 'source'>): string {
  return `${point.companyKey}:${point.source}:${point.period}`;
}

export function derivePledgeEvents(
  identity: CompanyIdentity,
  points: PledgePoint[]
): CompanyEvent[] {
  const sortedPoints = points
    .filter((point) => point.pledgedPromoterHoldingPercent !== null)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const events: CompanyEvent[] = [];

  sortedPoints.forEach((point, index) => {
    const current = point.pledgedPromoterHoldingPercent;
    const previous = sortedPoints[index - 1]?.pledgedPromoterHoldingPercent ?? null;
    if (current === null) return;

    const newlyAppeared = (previous === null || previous === 0) && current > 0;
    const increased = previous !== null && current > previous;
    const highPledge = current >= 25;
    const moderatePledge = current >= 5;

    if (!newlyAppeared && !increased && !highPledge) return;

    const importance: CompanyEvent['importance'] = highPledge ? 'high' : moderatePledge || increased ? 'medium' : 'low';
    const title = newlyAppeared
      ? 'Promoter pledge appeared'
      : increased
        ? 'Promoter pledge increased'
        : 'High promoter pledge';

    const deltaText = previous !== null
      ? ` Previous pledge was ${previous.toFixed(1)}%.`
      : '';

    events.push(createCompanyEvent({
      ...identity,
      source: point.source,
      type: 'pledge',
      date: point.date,
      period: point.period,
      title,
      summary: `Promoter pledge is ${current.toFixed(1)}% of promoter holding.${deltaText}`,
      tags: ['pledge', highPledge ? 'high-pledge' : 'pledge-watch'],
      importance,
      confidence: 0.9,
      metadata: {
        pledgedPromoterHoldingPercent: current,
        pledgedTotalCapitalPercent: point.pledgedTotalCapitalPercent,
        previousPledgedPromoterHoldingPercent: previous,
      },
    }));
  });

  return events;
}
