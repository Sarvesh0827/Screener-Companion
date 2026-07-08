import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fetchViaBrightData, getBrightDataConfig } from './lib/brightdata-client.mjs';

function readArg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

function requireArg(name) {
  const value = readArg(name);
  if (!value) throw new Error(`Missing required argument: --${name}`);
  return value;
}

const targetUrl = requireArg('url');
const outPath = resolve(readArg('out', '/private/tmp/brightdata-smoke.html'));
const format = readArg('format', 'raw');
const country = readArg('country', '');

const config = await getBrightDataConfig();
console.log(`Using Bright Data endpoint ${config.endpoint}`);
console.log(`Using Bright Data zone ${config.zone}`);

const body = await fetchViaBrightData(targetUrl, { format, country });
await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, body, 'utf8');

console.log(`Wrote ${outPath}`);
console.log(`Received ${body.length} characters`);
