import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCompanyDocumentLinks } from './document-links.mjs';

describe('company document link parser', () => {
  it('extracts transcript and presentation pdf links from screener-style concall rows', async () => {
    const html = await readFile(resolve('tests/fixtures/dixon-quarters.html'), 'utf8');
    const documents = parseCompanyDocumentLinks(html, 'https://www.screener.in/company/DIXON/consolidated/', {
      companyKey: 'DIXON',
      companyName: 'Dixon Technologies (India) Ltd',
      nseSymbol: 'DIXON',
      bseCode: '540699',
      screenerUrl: 'https://www.screener.in/company/DIXON/consolidated/',
    });

    expect(documents.length).toBeGreaterThan(10);
    expect(documents.some((document) => document.kind === 'concall_transcript' && document.url.includes('.pdf'))).toBe(true);
    expect(documents.some((document) => document.kind === 'investor_presentation')).toBe(true);
    expect(documents.find((document) => document.url.includes('Analyst%20Call%20Transcript%20Q1%20FY%202021-22.pdf'))?.date).toContain('2021-07-01');
  });
});
