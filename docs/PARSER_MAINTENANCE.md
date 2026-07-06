# Screener Companion — Parser Maintenance Guide

## What to Do When Screener Changes Their HTML

Screener.in occasionally updates their frontend HTML structure, which can break the CSS selectors this extension uses to locate tables and extract data. This document tells you exactly what to do when that happens.

---

## 1. How to Detect a Breaking Change

You'll know the parser is broken when:

- The side panel shows "Couldn't read this page" (a `ParserError` was thrown)
- Data loads but all values are `null`
- Company name or period headers are empty/garbled

Open the browser console on a Screener company page (`https://www.screener.in/company/DIXON/consolidated/`) and look for warnings prefixed with `[Screener Companion]`.

---

## 2. Locate the Affected Selectors

All CSS selectors live in a **single file**:

```
src/parser/selectors.ts
```

The `SELECTORS` object contains named constants for every DOM query used by the parser. If Screener changes their HTML, update the affected selector here — **do not scatter selectors anywhere else**.

**Current selectors (as of v0.1.0):**

| Key | Selector | What it finds |
|---|---|---|
| `companyName` | `h1.margin-0, h1.h2, h1` | Company name heading |
| `quartersTable` | `#quarters table.data-table` | Quarterly results table |
| `pnlTable` | `#profit-loss table.data-table` | Profit & Loss (annual) table |
| `tableHeaderRow` | `thead tr` | Header row inside the table |
| `tableBodyRows` | `tbody tr` | All data rows |
| `companyLinks` | `div.company-links a, .company-links span` | NSE/BSE symbol links |

---

## 3. How to Inspect the Live DOM

1. Navigate to `https://www.screener.in/company/DIXON/consolidated/`
2. Scroll to the **Quarterly Results** section
3. Open DevTools (F12) → **Inspector/Elements** tab
4. Right-click the data table and select "Inspect"
5. Note the `id`, `class`, and DOM structure of:
   - The `<section>` container wrapping the table
   - The `<table>` element
   - The `<thead>` and `<tbody>` rows
   - The first `<td>` in each row (this is the metric label)

---

## 4. How to Update Selectors

1. Edit `src/parser/selectors.ts`
2. Update the relevant selector string
3. Update `METRIC_KEY_MAP` if Screener renamed a row label (e.g., `"Operating Profit"` became `"Op. Profit"`)
4. Regenerate test fixtures (see step 5 below)
5. Run the test suite — all tests must pass before shipping

```bash
npm run test
```

---

## 5. How to Regenerate Test Fixtures

The test fixtures in `tests/fixtures/` are static HTML snapshots of Screener pages. When Screener updates their HTML, regenerate them:

```bash
# From the project root:
curl -s \
  -H "User-Agent: Mozilla/5.0 (compatible; ScreenerCompanion/0.1)" \
  "https://www.screener.in/company/DIXON/consolidated/" \
  -o tests/fixtures/dixon-quarters.html

curl -s \
  -H "User-Agent: Mozilla/5.0 (compatible; ScreenerCompanion/0.1)" \
  "https://www.screener.in/company/HAVELLS/consolidated/" \
  -o tests/fixtures/havells-pnl.html
```

After regenerating, run `npm run test` and update assertions in `screener-parser.test.ts` to match the new data values if needed (e.g., new period headers, changed sales figures).

---

## 6. METRIC_KEY_MAP Maintenance

The `METRIC_KEY_MAP` in `selectors.ts` maps Screener's displayed row labels to normalized internal keys. **Do not auto-generate or slug-ify keys** — auto-slugification breaks silently when Screener renames rows.

If Screener adds or renames a row:
1. Add the new display label → key mapping to `METRIC_KEY_MAP`
2. Add a unit entry (`crores | percent | rupees | ratio`)
3. Add a test case in `screener-parser.test.ts` covering the new row

Unmapped rows are **silently skipped** (logged as `console.warn`) — this is intentional, so one missing row label doesn't crash the whole parse.

---

## 7. Checklist for Contributors Updating the Parser

- [ ] Identified the specific selector(s) that broke
- [ ] Updated `SELECTORS` or `METRIC_KEY_MAP` in `selectors.ts`
- [ ] Regenerated both HTML fixtures
- [ ] All unit tests pass (`npm run test`)
- [ ] Verified on a live Screener page in the browser with the extension loaded unpacked
- [ ] Updated this document if selector strategy changed
