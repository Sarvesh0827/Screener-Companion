import type { CompanyEventType } from './types';

interface ClassificationRule {
  type: CompanyEventType;
  tags: string[];
  importance: 'low' | 'medium' | 'high';
  patterns: RegExp[];
}

const RULES: ClassificationRule[] = [
  {
    type: 'dividend',
    tags: ['dividend'],
    importance: 'medium',
    patterns: [/dividend/i, /record date/i, /book closure/i],
  },
  {
    type: 'board_meeting',
    tags: ['board-meeting'],
    importance: 'low',
    patterns: [/board meeting/i, /meeting of the board/i],
  },
  {
    type: 'credit_rating',
    tags: ['credit-rating'],
    importance: 'medium',
    patterns: [/credit rating/i, /\bcrisil\b/i, /\bicra\b/i, /\bcare ratings?\b/i, /india ratings/i],
  },
  {
    type: 'order_win',
    tags: ['order-win'],
    importance: 'high',
    patterns: [/\border\b/i, /contract/i, /letter of intent/i, /\bloi\b/i, /purchase order/i],
  },
  {
    type: 'capex',
    tags: ['capex'],
    importance: 'medium',
    patterns: [/capex/i, /capital expenditure/i, /expansion/i, /new plant/i, /facility/i],
  },
  {
    type: 'litigation',
    tags: ['litigation'],
    importance: 'high',
    patterns: [/litigation/i, /penalty/i, /demand order/i, /tax demand/i, /\bsebi\b/i, /show cause/i],
  },
  {
    type: 'result',
    tags: ['results'],
    importance: 'medium',
    patterns: [/financial results/i, /audited results/i, /unaudited results/i, /quarterly results/i],
  },
];

export function classifyAnnouncement(text: string): {
  type: CompanyEventType;
  tags: string[];
  importance: 'low' | 'medium' | 'high';
  confidence: number;
} {
  const normalized = text.trim();

  for (const rule of RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return {
        type: rule.type,
        tags: rule.tags,
        importance: rule.importance,
        confidence: 0.75,
      };
    }
  }

  return {
    type: 'announcement',
    tags: ['announcement'],
    importance: 'low',
    confidence: 0.5,
  };
}
