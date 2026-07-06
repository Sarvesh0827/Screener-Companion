# Screener Companion — Architecture

## Overview

```
[screener.in page]
      │
      ▼
[content script: screener-injector.ts]
      │  chrome.runtime.sendMessage({type:'PARSED_COMPANY_DATA', payload})
      │  chrome.runtime.sendMessage({type:'OPEN_SIDE_PANEL'})
      ▼
[background service-worker.ts]
      │  relays PARSED_COMPANY_DATA to all extension contexts
      │  calls chrome.sidePanel.open()
      ▼
[side panel: React app]
      │
      ├── ComparisonStore (Zustand) ← IndexedDB (idb)
      ├── SettingsStore  (Zustand) ← chrome.storage.local
      │
      ├── ComparisonTable (aligned periods, sparklines, heatmap)
      ├── MetricChart     (lightweight-charts v5)
      ├── OverlayChart    (D3.js, dual-axis, normalize mode)
      ├── WaterfallChart  (D3.js, P&L bridge)
      ├── SmallMultiplesGrid (SVG sparklines grid)
      ├── ScoringFormulaBuilder (weighted sum ranker)
      └── RangeScrubber   (persistent timeline)
```

## Data Flow

1. User navigates to `screener.in/company/TICKER/consolidated/`
2. Content script parses the DOM (Quarters + P&L tables) into `CompanyFinancials` objects
3. On "Compare" button click, the service worker opens the side panel
4. Parsed data is sent via `chrome.runtime.sendMessage` → relay → side panel
5. Side panel stores data in IndexedDB and Zustand
6. All charts and tables reactively re-render from Zustand state

## Key Design Decisions

| Decision | Rationale |
|---|---|
| Shadow DOM for injected button | Prevents Screener's CSS from clashing with our injected UI |
| Parser isolated from UI | Makes parser testable with static HTML fixtures without a browser |
| Selectors in one file | Single place to fix when Screener changes their HTML |
| METRIC_KEY_MAP explicit (no auto-slugify) | Silent failures when row labels change are unacceptable for a finance tool |
| No CDN dependencies | Works offline, passes Chrome Web Store CSP review |
| AGPL-3.0 | Prevents closed-source forks while keeping the tool free forever |
