import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

function readArg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

function requireArg(name) {
  const value = readArg(name);
  if (!value) {
    throw new Error(`Missing required argument: --${name}`);
  }
  return value;
}

const companyKey = requireArg('company-key');
const companyName = requireArg('company-name');
const outPath = resolve(readArg('out', `research-payload-${companyKey}.json`));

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
  news: [],
  shareholding: [],
  pledge: [],
  deals: [],
  transcripts: [],
  segments: [],
  _notes: [
    'This file matches docs/RESEARCH_IMPORT_FORMAT.md.',
    'Fill arrays from local/Bright Data-backed ingestion, then import from Settings -> Research Import.',
    'Do not put Bright Data keys in extension source files.',
  ],
  _companyTemplate: baseCompany,
};

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

console.log(`Wrote ${outPath}`);
