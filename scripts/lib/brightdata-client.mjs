import { readSecret } from './env.mjs';

export async function getBrightDataConfig() {
  const apiKey = await readSecret('BRIGHTDATA_API_KEY');
  const zone = await readSecret('BRIGHTDATA_ZONE');
  const endpoint = await readSecret('BRIGHTDATA_API_ENDPOINT') || 'https://api.brightdata.com/request';

  if (!apiKey) {
    throw new Error('Missing BRIGHTDATA_API_KEY. Put it in .env.local or the shell environment.');
  }

  if (!zone) {
    throw new Error('Missing BRIGHTDATA_ZONE. Add the zone name to .env.local after selecting the Bright Data product.');
  }

  return { apiKey, zone, endpoint };
}

export async function fetchViaBrightData(targetUrl, options = {}) {
  const { text } = await fetchViaBrightDataResource(targetUrl, options);
  return text;
}

export async function fetchViaBrightDataResource(targetUrl, options = {}) {
  const { apiKey, zone, endpoint } = await getBrightDataConfig();
  const responseFormat = options.format || 'raw';
  const country = options.country || '';

  const body = {
    zone,
    url: targetUrl,
    format: responseFormat,
  };

  if (country) body.country = country;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const text = buffer.toString('utf8');

  if (!response.ok) {
    throw new Error(`Bright Data request failed ${response.status}: ${text.slice(0, 300)}`);
  }

  return {
    buffer,
    text,
    contentType: response.headers.get('content-type') || '',
    status: response.status,
  };
}
