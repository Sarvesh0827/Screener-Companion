function normalizePdfText(text: string) {
  return text
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

function base64ToUint8Array(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function fetchPdfBytes(url: string) {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'FETCH_TRANSCRIPT_PDF',
        payload: { url },
      });

      if (response?.success && response.payload?.base64) {
        return base64ToUint8Array(response.payload.base64);
      }

      if (response?.error) {
        throw new Error(response.error);
      }
    } catch (err) {
      console.warn('[Screener Companion] Background PDF fetch failed, falling back to direct fetch:', err);
    }
  }

  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      Accept: 'application/pdf,*/*',
    },
  });

  if (!response.ok) {
    throw new Error(`PDF request failed with HTTP ${response.status}.`);
  }

  return new Uint8Array(await response.arrayBuffer());
}

async function loadPdfFromUrl(url: string) {
  const [pdfjsLib, pdfWorker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker.default;

  const bytes = await fetchPdfBytes(url);
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
    disableFontFace: true,
  });
  return loadingTask.promise;
}

export async function extractPdfPageTextsFromUrl(url: string, maxPages = 80) {
  const pdf = await loadPdfFromUrl(url);
  const pageCount = Math.min(pdf.numPages, maxPages);
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    if (text.trim()) pages.push(text);
  }

  return pages.map(normalizePdfText).filter(Boolean);
}

export async function extractPdfTextFromUrl(url: string, maxPages = 80) {
  const pages = await extractPdfPageTextsFromUrl(url, maxPages);

  const extractedText = normalizePdfText(pages.join('\n\n'));
  if (extractedText.length < 300) {
    throw new Error(`Only ${extractedText.length} characters extracted from PDF.`);
  }

  return extractedText;
}
