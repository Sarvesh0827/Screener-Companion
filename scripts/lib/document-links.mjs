import { decodeHtmlEntities, stripHtmlToText } from './text-extraction.mjs';

const MONTHS = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function clean(value) {
  return decodeHtmlEntities(value || '').replace(/\s+/g, ' ').trim();
}

function extractAttr(tag, name) {
  const pattern = new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, 'i');
  return clean(tag.match(pattern)?.[1] || '');
}

function resolveUrl(href, baseUrl) {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return '';
  }
}

function inferKind(title, url) {
  const haystack = `${title} ${url}`.toLowerCase();
  if (haystack.includes('transcript') || haystack.includes('concall') || haystack.includes('conference-call') || haystack.includes('earning-call')) {
    return 'concall_transcript';
  }
  if (haystack.includes('ppt') || haystack.includes('presentation')) return 'investor_presentation';
  if (haystack.includes('annual-report') || haystack.includes('annual report')) return 'annual_report';
  return 'other';
}

function inferDateFromBlock(block) {
  const text = stripHtmlToText(block);
  const match = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d{2})\b/i);
  if (!match) return new Date().toISOString();

  const month = MONTHS[match[1].slice(0, 3).toLowerCase()];
  const year = Number(match[2]);
  return new Date(Date.UTC(year, month, 1)).toISOString();
}

function parseAnchorDocuments(block, baseUrl, company, date) {
  const documents = [];
  const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorPattern.exec(block)) !== null) {
    const attrs = match[1];
    const href = extractAttr(attrs, 'href');
    const url = resolveUrl(href, baseUrl);
    if (!url) continue;

    const label = stripHtmlToText(match[2]);
    const titleAttr = extractAttr(attrs, 'title');
    const title = [titleAttr, label].filter(Boolean).join(' - ') || url;
    const kind = inferKind(title, url);
    const lower = `${title} ${url}`.toLowerCase();
    if (kind === 'other' && !lower.includes('.pdf')) continue;

    documents.push({
      companyKey: company.companyKey,
      companyName: company.companyName,
      nseSymbol: company.nseSymbol,
      bseCode: company.bseCode,
      screenerUrl: company.screenerUrl,
      date,
      title,
      url,
      kind,
      sourceName: company.sourceName || 'Company Page',
      snippet: '',
      query: company.query,
    });
  }

  return documents;
}

export function parseCompanyDocumentLinks(html, baseUrl, company) {
  const documents = [];
  const listItemPattern = /<li\b[\s\S]*?<\/li>/gi;
  let blockMatch;

  while ((blockMatch = listItemPattern.exec(html)) !== null) {
    const block = blockMatch[0];
    if (!/concall-link|Transcript|PPT|Presentation|Annual Report/i.test(block)) continue;
    documents.push(...parseAnchorDocuments(block, baseUrl, company, inferDateFromBlock(block)));
  }

  if (!documents.length) {
    documents.push(...parseAnchorDocuments(html, baseUrl, company, new Date().toISOString()));
  }

  const byUrl = new Map();
  documents.forEach((document) => byUrl.set(document.url, document));
  return Array.from(byUrl.values()).sort((a, b) => b.date.localeCompare(a.date));
}
