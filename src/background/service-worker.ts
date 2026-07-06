// Background service worker — keep under ~80 lines
// Responsibilities: relay messages, open side panel, set default settings on install.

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
});
