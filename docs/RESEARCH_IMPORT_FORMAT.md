# Research Import Format

The extension can accept future local or backend-generated research data through a single JSON payload shape.

This is intended for:

- Bright Data discovery scripts.
- Local PDF/transcript extraction scripts.
- Manually curated test fixtures.
- Optional backend cache exports.

The browser extension should not hold Bright Data API keys. External ingestion should produce this payload, and the extension can import normalized data.

The Ownership tab can also auto-read the visible Screener `Shareholding Pattern` table when the overlay is opened on a company page. Deals must come from official NSE/BSE bulk/block reports or imported research payloads, not Screener's locked Trades modal. Transcripts, guidance, segment revenue, and news still require imported research data because they are not fully available in the current page HTML.

## Shape

```json
{
  "version": 1,
  "companyKey": "DIXON",
  "generatedAt": "2024-07-01T00:00:00.000Z",
  "news": [],
  "shareholding": [],
  "pledge": [],
  "deals": [],
  "documents": [],
  "transcripts": [],
  "segments": []
}
```

All arrays are optional. Omitted arrays are treated as empty.

Import this payload from the extension Settings tab under `Research Import`.

## Notes

- `companyKey` should match the extension's preferred key: NSE symbol, then BSE code, then Screener URL.
- Dates should be ISO strings where possible.
- Source URLs should be preserved for auditability.
- Raw source text can be kept in source-specific records when useful for debugging.

## Local Payload Scaffold

Generate an empty payload scaffold:

```bash
npm run research:payload -- --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --nse-symbol DIXON --bse-code 540699 --out tmp/dixon-research.json
```

The script is intentionally outside `src/`, so future Bright Data-backed ingestion can use secrets from `.env.local` without bundling them into the extension.

Validate Bright Data access outside the extension:

```bash
npm run brightdata:smoke -- --url https://example.com --out tmp/brightdata-smoke.html
```

Merge local normalized source arrays into an importable payload:

```bash
npm run research:ingest -- --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --news tests/fixtures/research-news.json --transcripts tests/fixtures/research-transcripts.json --out tmp/dixon-research.json
```

Each source argument should point to a JSON array matching the corresponding field in the payload.

Generate a Bright Data-backed news payload:

```bash
npm run research:ingest -- --provider brightdata --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --news-query "Dixon Technologies India stock news" --news-limit 10 --out tmp/dixon-brightdata-research.json
```

Discover document links too:

```bash
npm run research:ingest -- --provider brightdata --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --news-query "Dixon Technologies India stock news" --document-query "Dixon Technologies concall transcript investor presentation pdf" --document-limit 10 --out tmp/dixon-brightdata-research.json
```

Discover documents from a Screener/company page with real transcript/PPT links:

```bash
npm run research:ingest -- --provider brightdata --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --nse-symbol DIXON --bse-code 540699 --document-source-url "https://www.screener.in/company/DIXON/consolidated/" --document-limit 20 --out tmp/dixon-brightdata-research.json
```

Pull shareholding history from the Screener page into the same import payload:

```bash
npm run research:ingest -- --provider brightdata --company-key DIXON --company-name "Dixon Technologies (India) Ltd" --nse-symbol DIXON --bse-code 540699 --ownership-source-url "https://www.screener.in/company/DIXON/consolidated/" --ownership-period quarterly --out tmp/dixon-brightdata-research.json
```

You can combine `--news-query`, `--document-source-url`, and `--ownership-source-url` in one command.

Extract transcript text from discovered concall/transcript links:

```bash
npm run research:extract-transcripts -- --input tmp/dixon-brightdata-research.json --out tmp/dixon-brightdata-with-transcripts.json --limit 5 --continue-on-error
```

For PDF transcript extraction, install Poppler locally if `pdftotext` is missing:

```bash
brew install poppler
```

The script can also use Python PDF libraries. If you have a specific Python runtime with `pdfplumber` or `pypdf`, point the script at it:

```bash
PDF_TEXT_PYTHON=/path/to/python3 npm run research:extract-transcripts -- --input tmp/dixon-brightdata-research.json --out tmp/dixon-brightdata-with-transcripts.json --limit 5 --continue-on-error
```

The extraction script keeps Bright Data calls outside the extension, appends usable transcript text into `transcripts`, and preserves the original source URL for auditability.
