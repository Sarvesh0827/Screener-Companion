function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function stripTags(value) {
  return decodeHtml(value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
}

function extractGoogleUrl(rawHref) {
  if (!rawHref) return '';

  const decoded = decodeHtml(rawHref);
  if (decoded.startsWith('/url?')) {
    const url = new URL(decoded, 'https://www.google.com');
    return url.searchParams.get('q') || '';
  }

  if (decoded.startsWith('http')) return decoded;
  return '';
}

function inferKind(title, url) {
  const haystack = `${title} ${url}`.toLowerCase();
  if (haystack.includes('concall') || haystack.includes('conference call') || haystack.includes('earnings call') || haystack.includes('transcript')) {
    return 'concall_transcript';
  }
  if (haystack.includes('investor presentation') || haystack.includes('presentation')) {
    return 'investor_presentation';
  }
  if (haystack.includes('annual report')) {
    return 'annual_report';
  }
  return 'other';
}

export function parseGoogleSearchResults(html, company, options = {}) {
  const links = [];
  const anchorPattern = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorPattern.exec(html)) !== null) {
    const url = extractGoogleUrl(match[1]);
    if (!url) continue;
    if (url.includes('google.com') || url.includes('webcache.googleusercontent.com')) continue;

    const title = stripTags(match[2]);
    if (!title || title.length < 4) continue;

    const lowerUrl = url.toLowerCase();
    const lowerTitle = title.toLowerCase();
    const looksRelevant = lowerUrl.includes('.pdf') ||
      lowerTitle.includes('transcript') ||
      lowerTitle.includes('presentation') ||
      lowerTitle.includes('annual report') ||
      lowerTitle.includes('concall') ||
      lowerTitle.includes('earnings call');

    if (!looksRelevant) continue;

    links.push({
      companyKey: company.companyKey,
      companyName: company.companyName,
      nseSymbol: company.nseSymbol,
      bseCode: company.bseCode,
      screenerUrl: company.screenerUrl,
      date: new Date().toISOString(),
      title,
      url,
      kind: inferKind(title, url),
      sourceName: 'Google Search',
      snippet: '',
      query: options.query,
    });
  }

  const byUrl = new Map();
  links.forEach((link) => byUrl.set(link.url, link));
  return Array.from(byUrl.values());
}
