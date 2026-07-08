export interface TranscriptDocument {
  id: string;
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  quarter: string;
  date: string;
  title: string;
  sourceUrl: string;
  pdfUrl?: string;
  extractedText: string;
  fetchedAt: string;
}

export interface TranscriptDocumentInput extends Omit<TranscriptDocument, 'id' | 'fetchedAt'> {
  fetchedAt?: string;
}

export interface TranscriptSearchResult {
  transcriptId: string;
  companyKey: string;
  companyName: string;
  quarter: string;
  date: string;
  title: string;
  snippet: string;
  matchStart: number;
  matchEnd: number;
}

const LINK_ONLY_MARKER = 'Transcript PDF link discovered from the Screener documents section.';

export function isTranscriptTextExtracted(document: TranscriptDocument): boolean {
  return document.extractedText.trim().length > 300 && !document.extractedText.includes(LINK_ONLY_MARKER);
}

function slugPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

export function createTranscriptDocument(input: TranscriptDocumentInput): TranscriptDocument {
  return {
    ...input,
    id: [
      input.companyKey,
      input.date.slice(0, 10),
      slugPart(input.quarter),
      slugPart(input.title),
    ].join(':'),
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
  };
}

export function searchTranscripts(
  documents: TranscriptDocument[],
  query: string,
  maxResults = 20
): TranscriptSearchResult[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  const results: TranscriptSearchResult[] = [];

  for (const document of documents) {
    const haystack = document.extractedText.toLowerCase();
    let searchFrom = 0;

    while (results.length < maxResults) {
      const index = haystack.indexOf(needle, searchFrom);
      if (index === -1) break;

      const snippetStart = Math.max(0, index - 90);
      const snippetEnd = Math.min(document.extractedText.length, index + needle.length + 120);
      const prefix = snippetStart > 0 ? '...' : '';
      const suffix = snippetEnd < document.extractedText.length ? '...' : '';

      results.push({
        transcriptId: document.id,
        companyKey: document.companyKey,
        companyName: document.companyName,
        quarter: document.quarter,
        date: document.date,
        title: document.title,
        snippet: `${prefix}${document.extractedText.slice(snippetStart, snippetEnd).replace(/\s+/g, ' ').trim()}${suffix}`,
        matchStart: index,
        matchEnd: index + needle.length,
      });

      searchFrom = index + needle.length;
    }

    if (results.length >= maxResults) break;
  }

  return results.sort((a, b) => b.date.localeCompare(a.date));
}
