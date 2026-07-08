import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { getBrightDataConfig } from './lib/brightdata-client.mjs';
import { fetchViaBrightData } from './lib/brightdata-client.mjs';
import { parseGoogleNewsRss } from './lib/rss.mjs';
import { parseGoogleSearchResults } from './lib/search-links.mjs';
import { parseCompanyDocumentLinks } from './lib/document-links.mjs';
import { parseScreenerShareholding } from './lib/ownership-parser.mjs';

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
  if (!value) {
    throw new Error(`Missing required argument: --${name}`);
  }
  return value;
}

async function readJsonArray(label, filePath) {
  if (!filePath) return [];

  const fullPath = resolve(filePath);
  const raw = await readFile(fullPath, 'utf8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error(`${label} input must be a JSON array: ${fullPath}`);
  }

  return parsed;
}

const provider = readArg('provider', 'local');
const companyKey = requireArg('company-key');
const companyName = requireArg('company-name');
const outPath = resolve(readArg('out', `research-payload-${companyKey}.json`));

if (provider !== 'local' && provider !== 'brightdata') {
  throw new Error(`Unsupported provider: ${provider}`);
}

let brightDataNews = [];
let brightDataDocuments = [];
let brightDataShareholding = [];

if (provider === 'brightdata') {
  const config = await getBrightDataConfig();
  console.log(`Bright Data config found for endpoint ${config.endpoint} and zone ${config.zone}.`);

  const newsQuery = readArg('news-query', `${companyName} stock news`);
  const newsLimit = Number.parseInt(readArg('news-limit', '10'), 10);
  if (newsLimit !== 0) {
    const googleNewsRssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(newsQuery)}&hl=en-IN&gl=IN&ceid=IN:en`;
    console.log(`Fetching news via Bright Data: ${newsQuery}`);

    const rss = await fetchViaBrightData(googleNewsRssUrl, {
      format: 'raw',
      country: readArg('country', 'in'),
    });

    brightDataNews = parseGoogleNewsRss(rss, {
      companyKey,
      companyName,
      nseSymbol: readArg('nse-symbol') || undefined,
      bseCode: readArg('bse-code') || undefined,
      screenerUrl: readArg('screener-url') || undefined,
      query: newsQuery,
    }).slice(0, Number.isFinite(newsLimit) ? newsLimit : 10);
  }

  const documentQuery = readArg('document-query', '');
  if (documentQuery) {
    const documentLimit = Number.parseInt(readArg('document-limit', '10'), 10);
    const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(documentQuery)}&num=${Number.isFinite(documentLimit) ? documentLimit : 10}`;
    console.log(`Fetching document links via Bright Data: ${documentQuery}`);
    const html = await fetchViaBrightData(googleSearchUrl, {
      format: 'raw',
      country: readArg('country', 'in'),
    });
    brightDataDocuments = parseGoogleSearchResults(html, {
      companyKey,
      companyName,
      nseSymbol: readArg('nse-symbol') || undefined,
      bseCode: readArg('bse-code') || undefined,
      screenerUrl: readArg('screener-url') || undefined,
    }, {
      query: documentQuery,
    }).slice(0, Number.isFinite(documentLimit) ? documentLimit : 10);
  }

  const documentSourceUrl = readArg('document-source-url', '');
  if (documentSourceUrl) {
    const documentLimit = Number.parseInt(readArg('document-limit', '20'), 10);
    console.log(`Fetching document links from company page via Bright Data: ${documentSourceUrl}`);
    const html = await fetchViaBrightData(documentSourceUrl, {
      format: 'raw',
      country: readArg('country', 'in'),
    });

    const sourceDocuments = parseCompanyDocumentLinks(html, documentSourceUrl, {
      companyKey,
      companyName,
      nseSymbol: readArg('nse-symbol') || undefined,
      bseCode: readArg('bse-code') || undefined,
      screenerUrl: readArg('screener-url') || documentSourceUrl,
      sourceName: 'Company Page',
      query: documentSourceUrl,
    }).slice(0, Number.isFinite(documentLimit) ? documentLimit : 20);

    const byUrl = new Map([
      ...brightDataDocuments.map((document) => [document.url, document]),
      ...sourceDocuments.map((document) => [document.url, document]),
    ]);
    brightDataDocuments = Array.from(byUrl.values());
  }

  const ownershipSourceUrl = readArg('ownership-source-url', '');
  if (ownershipSourceUrl) {
    console.log(`Fetching shareholding table via Bright Data: ${ownershipSourceUrl}`);
    const html = await fetchViaBrightData(ownershipSourceUrl, {
      format: 'raw',
      country: readArg('country', 'in'),
    });

    brightDataShareholding = parseScreenerShareholding(html, {
      companyKey,
      source: 'screener',
      fetchedAt: new Date().toISOString(),
    }, {
      periodType: readArg('ownership-period', 'quarterly'),
    });
  }
}

const baseCompany = {
  companyKey,
  companyName,
  nseSymbol: readArg('nse-symbol') || undefined,
  bseCode: readArg('bse-code') || undefined,
  screenerUrl: readArg('screener-url') || undefined,
};

const payload = {
  version: 1,
  companyKey,
  generatedAt: new Date().toISOString(),
  news: [
    ...brightDataNews,
    ...await readJsonArray('news', readArg('news')),
  ],
  shareholding: await readJsonArray('shareholding', readArg('shareholding')),
  pledge: await readJsonArray('pledge', readArg('pledge')),
  deals: await readJsonArray('deals', readArg('deals')),
  documents: [
    ...brightDataDocuments,
    ...await readJsonArray('documents', readArg('documents')),
  ],
  transcripts: await readJsonArray('transcripts', readArg('transcripts')),
  segments: await readJsonArray('segments', readArg('segments')),
};

payload.shareholding = [
  ...brightDataShareholding,
  ...payload.shareholding,
];

if (hasFlag('include-template')) {
  payload._companyTemplate = baseCompany;
}

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

const counts = [
  `news=${payload.news.length}`,
  `shareholding=${payload.shareholding.length}`,
  `pledge=${payload.pledge.length}`,
  `deals=${payload.deals.length}`,
  `documents=${payload.documents.length}`,
  `transcripts=${payload.transcripts.length}`,
  `segments=${payload.segments.length}`,
].join(' ');

console.log(`Wrote ${outPath}`);
console.log(counts);
