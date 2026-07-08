import { describe, expect, it } from 'vitest';
import { createTranscriptDocument, isTranscriptTextExtracted, searchTranscripts } from './transcripts';

describe('Transcripts', () => {
  it('creates stable transcript ids', () => {
    const transcript = createTranscriptDocument({
      companyKey: 'HAVELLS',
      companyName: 'Havells India Ltd',
      quarter: 'Q4 FY24',
      date: '2024-05-10',
      title: 'Q4 FY24 Earnings Call',
      sourceUrl: 'https://example.com',
      extractedText: 'Management discussed margin improvement.',
    });

    expect(transcript.id).toBe('HAVELLS:2024-05-10:q4-fy24:q4-fy24-earnings-call');
  });

  it('searches transcript text with snippets', () => {
    const transcript = createTranscriptDocument({
      companyKey: 'HAVELLS',
      companyName: 'Havells India Ltd',
      quarter: 'Q4 FY24',
      date: '2024-05-10',
      title: 'Q4 FY24 Earnings Call',
      sourceUrl: 'https://example.com',
      extractedText: 'Revenue was stable. Management expects margin expansion over the next two quarters.',
    });

    const results = searchTranscripts([transcript], 'margin');

    expect(results).toHaveLength(1);
    expect(results[0].snippet).toContain('margin expansion');
  });

  it('distinguishes link-only transcript records from extracted text', () => {
    const linkOnly = createTranscriptDocument({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      quarter: 'Q1 FY27',
      date: '2026-05-01',
      title: 'Q1 FY27 Concall Transcript',
      sourceUrl: 'https://example.com/transcript.pdf',
      extractedText: 'Q1 FY27 Concall Transcript Dixon Transcript PDF link discovered from the Screener documents section.',
    });
    const extracted = createTranscriptDocument({
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      quarter: 'Q1 FY27',
      date: '2026-05-01',
      title: 'Q1 FY27 Concall Transcript',
      sourceUrl: 'https://example.com/transcript.pdf',
      extractedText: `${'Management discussed demand and margins. '.repeat(12)}We expect margin expansion next quarter.`,
    });

    expect(isTranscriptTextExtracted(linkOnly)).toBe(false);
    expect(isTranscriptTextExtracted(extracted)).toBe(true);
  });
});
