# Bright Data Setup

Do not put Bright Data API keys in the Chrome extension bundle.

Browser extensions are client-distributed code. Any key committed into source, bundled into `dist`, or stored in client-side settings should be treated as public.

## When To Add The Key

Add a Bright Data key only when one of these features is being implemented:

- Search/discovery for company IR pages.
- Search/discovery for concall transcript PDFs.
- Search/discovery for investor presentations or annual reports.
- News headline discovery.
- Fallback fetching when NSE/BSE/company IR pages block direct requests.

The current exchange-announcement refresh path does not require Bright Data yet. It tries direct NSE/BSE requests from the extension and fails gracefully if blocked.

Bulk/block deals should be sourced from official NSE/BSE public reports or exchange-generated payloads. Do not fetch Screener's locked Trades modal for this feature.

## Safe Key Locations

Use one of these patterns:

- Local developer script: `.env.local` with `BRIGHTDATA_API_KEY=...`.
- Optional backend/worker: server-side environment variable.
- CI/automation secret: stored in the CI secret manager.

Never use:

- `manifest.json`
- React components
- Zustand stores
- files under `src/` that are bundled into the extension
- `chrome.storage.local`
- committed `.env` files

## Suggested Future Flow

1. Add a local ingestion script under `scripts/`.
2. Read `process.env.BRIGHTDATA_API_KEY`.
3. Fetch/discover source URLs.
4. Normalize results into local JSON fixtures or extension import payloads.
5. Only after product value is proven, consider an optional backend cache.

## Git Safety

Add local secret files to `.gitignore` before using them:

```gitignore
.env
.env.local
.env.*.local
```

The repo includes `npm run research:payload` and `npm run research:ingest` as safe local script entry points to extend later. Keep any Bright Data client calls in scripts or a backend, not in extension UI code.

Use `.env.local` for local experiments:

```bash
BRIGHTDATA_API_KEY=your_key_here
BRIGHTDATA_ZONE=your_zone_name
BRIGHTDATA_API_ENDPOINT=https://api.brightdata.com/request
```

Validate your local Bright Data setup with:

```bash
npm run brightdata:smoke -- --url https://example.com --out tmp/brightdata-smoke.html
```

The current `research:ingest -- --provider brightdata ...` path checks the key and zone, but discovery/parsing remains explicit so the extension does not depend on a hidden paid service.

Generate a Bright Data-backed news payload:

```bash
npm run research:ingest -- --provider brightdata --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --nse-symbol DIXON --bse-code 540699 --news-query "Dixon Technologies India stock news" --news-limit 10 --out tmp/dixon-brightdata-research.json
```

This currently fetches Google News RSS through Web Unlocker and converts items into the extension's research import format.

Add document discovery:

```bash
npm run research:ingest -- --provider brightdata --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --document-query "Dixon Technologies concall transcript investor presentation pdf" --document-limit 10 --out tmp/dixon-docs.json
```
