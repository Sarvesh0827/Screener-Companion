// Background service worker — keep under ~80 lines
// Responsibilities: relay messages, open side panel, set default settings on install.
import { fetchOfficialExchangeDeals } from '../events/sources/exchangeDeals';

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    periodType: 'quarterly',
    trailingN: 8,
    theme: 'dark',
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_SIDE_PANEL') {
    const tabId = sender.tab?.id;
    if (tabId) {
      chrome.sidePanel.open({ tabId })
        .then(() => sendResponse({ success: true }))
        .catch((err: Error) => {
          console.error('[SW] sidePanel.open error:', err);
          sendResponse({ success: false, error: err.message });
        });
    }
    return true; // async
  }

  if (message.type === 'PARSED_COMPANY_DATA') {
    // Relay to side panel (all extension contexts)
    chrome.runtime.sendMessage(message).catch(() => {
      // Side panel may not be open yet — that's fine
    });
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'FETCH_OFFICIAL_EXCHANGE_DEALS') {
    const { financials, from, to } = message.payload || {};
    fetchOfficialExchangeDeals(financials, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    })
      .then((result) => sendResponse({ success: true, payload: result }))
      .catch((err: Error) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'FETCH_TRANSCRIPT_PDF') {
    const { url } = message.payload || {};
    if (!url) {
      sendResponse({ success: false, error: 'Missing PDF URL.' });
      return true;
    }

    fetch(url, {
      credentials: 'include',
      headers: {
        Accept: 'application/pdf,*/*',
      },
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`PDF request failed with HTTP ${response.status}.`);
        }
        const buffer = await response.arrayBuffer();
        sendResponse({
          success: true,
          payload: {
            base64: arrayBufferToBase64(buffer),
            contentType: response.headers.get('content-type') || '',
          },
        });
      })
      .catch((err: Error) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});
