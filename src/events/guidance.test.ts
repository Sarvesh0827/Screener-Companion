import { describe, expect, it } from 'vitest';
import { createTranscriptDocument } from './transcripts';
import { extractGuidanceItems } from './guidance';

describe('Guidance Extraction', () => {
  it('extracts rule-based guidance sentences from transcripts', () => {
    const transcript = createTranscriptDocument({
      companyKey: 'HAVELLS',
      companyName: 'Havells India Ltd',
      quarter: 'Q4 FY24',
      date: '2024-05-10',
      title: 'Q4 FY24 Earnings Call',
      sourceUrl: 'https://example.com',
      extractedText: 'Demand was stable. We expect margin expansion in the next quarter. Capex is complete.',
    });

    const items = extractGuidanceItems([transcript]);

    expect(items).toHaveLength(1);
    expect(items[0].topic).toBe('margin');
    expect(items[0].sentence).toContain('expect margin expansion');
    expect(items[0].confidence).toBeGreaterThan(0.6);
  });

  it('ignores historical statements without guidance language', () => {
    const transcript = createTranscriptDocument({
      companyKey: 'HAVELLS',
      companyName: 'Havells India Ltd',
      quarter: 'Q4 FY24',
      date: '2024-05-10',
      title: 'Q4 FY24 Earnings Call',
      sourceUrl: 'https://example.com',
      extractedText: 'Revenue grew 10 percent. Margin was stable. Debt reduced during the year.',
    });

    expect(extractGuidanceItems([transcript])).toHaveLength(0);
  });
});
