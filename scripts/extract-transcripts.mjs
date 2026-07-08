import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, basename, resolve } from 'node:path';
import { fetchViaBrightDataResource } from './lib/brightdata-client.mjs';
import {
  extractPdfText,
  inferQuarterFromText,
  looksLikePdf,
  normalizeExtractedText,
  stripHtmlToText,
} from './lib/text-extraction.mjs';

function readArg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

function requireArg(name) {
  const value = readArg(name);
  if (!value) throw new Error(`Missing required argument: --${name}`);
  return value;
}

function isLikelyTranscript(document) {
  const haystack = `${document.kind || ''} ${document.title || ''} ${document.url || ''}`.toLowerCase();
  return haystack.includes('concall') ||
    haystack.includes('conference call') ||
    haystack.includes('earnings call') ||
    haystack.includes('transcript');
}

function transcriptKey(transcript) {
  return [
    transcript.companyKey,
    transcript.sourceUrl,
    transcript.title,
    transcript.date?.slice(0, 10),
  ].filter(Boolean).join('|');
}

function inferDate(document) {
  if (document.date) return document.date;

  const haystack = `${document.title || ''} ${document.url || ''}`;
  const iso = haystack.match(/\b(20\d{2})[-_/](\d{1,2})[-_/](\d{1,2})\b/);
  if (iso) {
    const [, year, month, day] = iso;
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toISOString();
  }

  return new Date().toISOString();
}

function buildTranscript(document, payload, extractedText, isPdf) {
  const sourceText = `${document.title || ''} ${document.url || ''} ${extractedText.slice(0, 3000)}`;
  const quarter = inferQuarterFromText(sourceText) || 'Unknown Quarter';
  const date = inferDate(document);

  return {
    companyKey: document.companyKey || payload.companyKey,
    companyName: document.companyName || payload.companyName || payload.companyKey,
    nseSymbol: document.nseSymbol,
    bseCode: document.bseCode,
    screenerUrl: document.screenerUrl,
    quarter,
    date,
    title: document.title || `Transcript ${date.slice(0, 10)}`,
    sourceUrl: document.url,
    pdfUrl: isPdf ? document.url : undefined,
    extractedText,
  };
}

function filenameFromUrl(url) {
  try {
    return basename(new URL(url).pathname);
  } catch {
    return 'transcript.pdf';
  }
}

async function extractFromDocument(document, options) {
  const resource = await fetchViaBrightDataResource(document.url, {
    format: 'raw',
    country: options.country,
  });

  const isPdf = looksLikePdf({
    url: document.url,
    contentType: resource.contentType,
    buffer: resource.buffer,
  });

  if (isPdf) {
    const text = await extractPdfText(resource.buffer, filenameFromUrl(document.url));
    return { text, isPdf };
  }

  const text = resource.contentType.toLowerCase().includes('html') || /<html|<body|<div/i.test(resource.text)
    ? stripHtmlToText(resource.text)
    : normalizeExtractedText(resource.text);

  return { text, isPdf };
}

const inputPath = resolve(requireArg('input'));
const outPath = resolve(readArg('out', inputPath));
const limit = Number.parseInt(readArg('limit', '5'), 10);
const minChars = Number.parseInt(readArg('min-chars', '500'), 10);
const country = readArg('country', 'in');

const payload = JSON.parse(await readFile(inputPath, 'utf8'));
const documents = Array.isArray(payload.documents) ? payload.documents : [];
const candidates = documents.filter(isLikelyTranscript).slice(0, Number.isFinite(limit) ? limit : 5);
const existing = Array.isArray(payload.transcripts) ? payload.transcripts : [];
const byKey = new Map(existing.map((transcript) => [transcriptKey(transcript), transcript]));
const skipped = [];

for (const document of candidates) {
  try {
    console.log(`Fetching transcript candidate: ${document.title || document.url}`);
    const { text, isPdf } = await extractFromDocument(document, { country });
    if (text.length < minChars) {
      skipped.push({ url: document.url, reason: `Only ${text.length} characters extracted` });
      continue;
    }

    const transcript = buildTranscript(document, payload, text, isPdf);
    byKey.set(transcriptKey(transcript), transcript);
  } catch (error) {
    skipped.push({ url: document.url, reason: error.message });
    if (!hasFlag('continue-on-error')) throw error;
  }
}

const nextPayload = {
  ...payload,
  generatedAt: new Date().toISOString(),
  transcripts: Array.from(byKey.values()),
};

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(nextPayload, null, 2)}\n`, 'utf8');

console.log(`Wrote ${outPath}`);
console.log(`Transcript candidates=${candidates.length} transcripts=${nextPayload.transcripts.length} skipped=${skipped.length}`);

if (skipped.length) {
  console.log('Skipped:');
  skipped.forEach((item) => console.log(`- ${item.url}: ${item.reason}`));
}
