function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function tagValue(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeXml(match[1]) : '';
}

function stripHtml(value) {
  return value
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseGoogleNewsRss(xml, company) {
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];

  return items.map((item) => {
    const sourceMatch = item.match(/<source(?:\s[^>]*)?>([\s\S]*?)<\/source>/i);
    const title = tagValue(item, 'title');
    const link = tagValue(item, 'link');
    const pubDate = tagValue(item, 'pubDate');
    const description = stripHtml(tagValue(item, 'description'));
    const sourceName = sourceMatch ? decodeXml(sourceMatch[1]) : 'Google News';
    const date = pubDate ? new Date(pubDate).toISOString() : new Date().toISOString();

    return {
      companyKey: company.companyKey,
      companyName: company.companyName,
      nseSymbol: company.nseSymbol,
      bseCode: company.bseCode,
      screenerUrl: company.screenerUrl,
      date,
      title,
      sourceName,
      url: link,
      snippet: description,
      query: company.query,
    };
  }).filter((item) => item.title && item.url);
}
