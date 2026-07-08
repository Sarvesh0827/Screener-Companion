import { describe, expect, it } from 'vitest';
import { materializeResearchImportPayload, parseResearchImportPayload } from './importPayload';

describe('Research Import Payload', () => {
  it('parses valid payloads', () => {
    const payload = parseResearchImportPayload(JSON.stringify({
      version: 1,
      companyKey: 'DIXON',
      generatedAt: '2024-07-01T00:00:00.000Z',
      news: [],
    }));

    expect(payload?.companyKey).toBe('DIXON');
    expect(payload?.news).toEqual([]);
  });

  it('rejects unsupported payloads', () => {
    expect(parseResearchImportPayload(JSON.stringify({ version: 2 }))).toBeNull();
    expect(parseResearchImportPayload('not-json')).toBeNull();
  });

  it('materializes typed records from payload arrays', () => {
    const payload = parseResearchImportPayload(JSON.stringify({
      version: 1,
      companyKey: 'DIXON',
      generatedAt: '2024-07-01T00:00:00.000Z',
      news: [{
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-06-01',
        title: 'Dixon wins order',
        sourceName: 'Example News',
        url: 'https://example.com/news',
      }],
      deals: [{
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-06-18',
        dealType: 'bulk',
        partyName: 'Example Fund',
        side: 'buy',
        quantity: 100,
        price: 10,
        exchange: 'nse',
      }],
      documents: [{
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        date: '2024-05-01',
        title: 'Q4 Transcript',
        url: 'https://example.com/transcript.pdf',
        kind: 'concall_transcript',
        sourceName: 'Google Search',
      }],
      transcripts: [{
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        quarter: 'Q1 FY25',
        date: '2024-07-20',
        title: 'Q1 Call',
        sourceUrl: 'https://example.com/call',
        extractedText: 'We expect growth.',
      }],
      segments: [{
        companyKey: 'DIXON',
        companyName: 'Dixon Technologies (India) Ltd',
        period: 'FY24',
        date: '2024-03-31',
        segmentName: 'Mobile',
        revenue: 100,
        source: 'manual',
        confidence: 1,
      }],
    }))!;

    const materialized = materializeResearchImportPayload(payload);

    expect(materialized.newsEvents).toHaveLength(1);
    expect(materialized.documentEvents).toHaveLength(1);
    expect(materialized.deals[0].id).toContain('Example Fund'.toLowerCase().replace(' ', '-'));
    expect(materialized.transcriptDocuments[0].id).toContain('q1-fy25');
    expect(materialized.segmentPoints[0].id).toContain('Mobile'.toLowerCase());
  });
});
