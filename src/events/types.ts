export type CompanyEventSource =
  | 'bse'
  | 'nse'
  | 'company_ir'
  | 'screener'
  | 'news'
  | 'brightdata'
  | 'manual';

export type CompanyEventType =
  | 'announcement'
  | 'board_meeting'
  | 'dividend'
  | 'credit_rating'
  | 'order_win'
  | 'capex'
  | 'litigation'
  | 'result'
  | 'shareholding'
  | 'pledge'
  | 'bulk_deal'
  | 'block_deal'
  | 'concall'
  | 'guidance'
  | 'segment_revenue'
  | 'news'
  | 'red_flag';

export interface CompanyEvent {
  id: string;
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  source: CompanyEventSource;
  type: CompanyEventType;
  date: string;
  period?: string;
  title: string;
  summary?: string;
  url?: string;
  documentUrl?: string;
  rawText?: string;
  tags: string[];
  importance: 'low' | 'medium' | 'high';
  confidence: number;
  fetchedAt: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface CreateCompanyEventInput {
  companyKey: string;
  companyName: string;
  source: CompanyEventSource;
  type?: CompanyEventType;
  date: string;
  title: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  period?: string;
  summary?: string;
  url?: string;
  documentUrl?: string;
  rawText?: string;
  tags?: string[];
  importance?: 'low' | 'medium' | 'high';
  confidence?: number;
  metadata?: Record<string, string | number | boolean | null>;
}
