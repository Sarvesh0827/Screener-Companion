import { describe, expect, it } from 'vitest';
import {
  inferQuarterFromText,
  looksLikePdf,
  stripHtmlToText,
} from './text-extraction.mjs';

describe('text extraction helpers', () => {
  it('strips noisy html into searchable text', () => {
    const text = stripHtmlToText('<html><style>.x{}</style><body><h1>Q4 FY24</h1><p>Margin &amp; capex outlook.</p><script>alert(1)</script></body></html>');

    expect(text).toContain('Q4 FY24');
    expect(text).toContain('Margin & capex outlook.');
    expect(text).not.toContain('alert');
  });

  it('infers compact and spaced quarter labels', () => {
    expect(inferQuarterFromText('Earnings_Call_Transcript_Q4_FY24.pdf')).toBe('Q4 FY24');
    expect(inferQuarterFromText('Analyst Call Transcript Q1FY2025')).toBe('Q1 FY25');
  });

  it('detects pdf resources from headers and urls', () => {
    expect(looksLikePdf({ buffer: Buffer.from('%PDF-1.7'), contentType: '', url: '' })).toBe(true);
    expect(looksLikePdf({ buffer: Buffer.from('hello'), contentType: 'application/pdf', url: '' })).toBe(true);
    expect(looksLikePdf({ buffer: Buffer.from('hello'), contentType: '', url: 'https://example.com/file.pdf' })).toBe(true);
  });
});
