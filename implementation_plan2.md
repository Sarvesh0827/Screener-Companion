# Screener Companion Implementation Plan 2

## 1. Product Direction

Screener Companion should evolve from a financial comparison overlay into an investigation workspace for Indian equities.

The core user problem is not just "show me charts." The deeper problem is:

> A number changed in the financials. What happened around that time, what did the company disclose, what changed in ownership, what did management say, and should I treat it as a one-off or a structural signal?

The next version should connect financial statements, exchange announcements, shareholding changes, promoter pledge, concall commentary, bulk/block deals, segment revenue, and news onto the same company timeline.

The strongest positioning is:

> Explain financial changes with filings, ownership movement, and management commentary.

## 2. Current Project Baseline

Current implementation:

- Chrome MV3 extension for `screener.in`.
- In-page full-screen overlay launched from the content script.
- React app is lazy-loaded from `src/content-scripts/screener-injector.tsx`.
- App directly parses the active Screener page on mount.
- Parsed quarterly and annual financials are stored locally in IndexedDB.
- UI supports company comparison, charting, scoring, settings, export/import, and range filtering.
- Parser logic is isolated under `src/parser`.
- Storage is under `src/storage`.
- Main UI is under `src/sidepanel`, though it currently behaves more like an overlay app than a Chrome side panel.

Important cleanup before large expansion:

- Treat the overlay implementation as the current source of truth.
- Update docs later so they no longer describe the side-panel/message-relay path as the primary flow.
- Fix the lint error in `OverlayChart.tsx` where a React hook is called after a conditional return.
- Add a `test` script to `package.json`.
- Keep all new features local-first unless a server/backend decision is made explicitly.

## 3. Build Philosophy

Build the foundation once, then make each future feature another timeline source.

Do not add each feature as a disconnected UI island. Corporate announcements, pledge changes, shareholding, concalls, guidance, deals, segment disclosures, and news should all become structured timeline events.

The main architectural concept:

> Every external signal becomes a `CompanyEvent`; charts and lists render events without caring where they came from.

This keeps future scope manageable.

## 4. Recommended Priority Order

### Phase 0: Stabilize Existing App

Goal: make the current extension reliable before adding data complexity.

Tasks:

- Fix `OverlayChart` hook ordering.
- Add `npm test` script that runs `vitest run`.
- Decide whether `src/content-scripts/dom-observer.ts` and `src/content-scripts/screener-injector.css` are still needed.
- Replace placeholder `GITHUB_URL` in `src/shared/constants.ts`.
- Rename or document `src/sidepanel` as the overlay app folder, or keep the name but explain the current usage.
- Add a basic smoke test for parser imports and storage shape.

Acceptance criteria:

- `npm run build` passes.
- `npm run lint` has no errors.
- `npm test` passes.
- README and architecture docs match the overlay-first implementation.

### Phase 1: Unified Events Foundation

Goal: create the internal data model and storage layer for all future timeline features.

Add files:

- `src/events/types.ts`
- `src/events/classify.ts`
- `src/events/date.ts`
- `src/events/eventStore.ts`
- `src/events/sources/README.md`

Suggested type:

```ts
export type CompanyEventSource =
  | "bse"
  | "nse"
  | "company_ir"
  | "screener"
  | "news"
  | "brightdata"
  | "manual";

export type CompanyEventType =
  | "announcement"
  | "board_meeting"
  | "dividend"
  | "credit_rating"
  | "order_win"
  | "capex"
  | "litigation"
  | "result"
  | "shareholding"
  | "pledge"
  | "bulk_deal"
  | "block_deal"
  | "concall"
  | "guidance"
  | "segment_revenue"
  | "news"
  | "red_flag";

export interface CompanyEvent {
  id: string;
  companyKey: string;
  companyName: string;
  nseSymbol?: string;
  bseCode?: string;
  screenerUrl?: string;
  source: CompanyEventSource;
  type: CompanyEventType;
  date: string;
  period?: string;
  title: string;
  summary?: string;
  url?: string;
  documentUrl?: string;
  rawText?: string;
  tags: string[];
  importance: "low" | "medium" | "high";
  confidence: number;
  fetchedAt: string;
  metadata?: Record<string, string | number | boolean | null>;
}
```

Storage updates:

- Add an `events` object store to IndexedDB.
- Key by `id`.
- Add indexes for `companyKey`, `date`, `type`, and `source`.
- Add migration handling because the current database is version `1`.

Helper functions:

- `saveEvents(events)`
- `getEventsForCompany(companyKey)`
- `getEventsForCompanyInRange(companyKey, startDate, endDate)`
- `deleteEventsForCompany(companyKey)`
- `clearEvents()`

Acceptance criteria:

- App can store and retrieve mock events for a company.
- Events survive page reload.
- Events can be filtered by company, type, and date range.

### Phase 2: Chart Timeline Markers

Goal: make existing charts event-aware.

Start with `OverlayChart` because it is the most important chart.

Tasks:

- Convert event dates to chart periods.
- Display markers near matching periods.
- Show hover tooltip with event title, date, source, and short summary.
- Add type-based colors.
- Add event filters above or below the chart.
- Add a compact timeline drawer/list for the selected company.

Marker type suggestions:

- Announcement: gray/blue dot.
- Dividend: green dot.
- Credit rating: purple dot.
- Order/capex: teal dot.
- Litigation: red dot.
- Pledge: orange/red dot.
- Bulk/block deal: yellow dot.
- Concall/guidance: indigo dot.
- News: neutral dot.
- Existing red flags: rose dot.

Acceptance criteria:

- Mock events appear on chart periods.
- Hovering a marker explains the event.
- Date range scrubber filters both chart data and events.
- Events are visible without overwhelming the chart.

### Phase 3: Corporate Announcements Timeline

Goal: pull and display BSE/NSE filed announcements for a company.

Feature scope:

- Board meetings.
- Dividend declarations.
- Credit rating changes.
- Order wins.
- Capex announcements.
- Litigation/regulatory updates.
- Acquisitions/divestments.
- Results-related announcements.
- Other material events.

Data needed:

- Company identifier: BSE code and/or NSE symbol.
- Announcement date/time.
- Category/title.
- Exchange source.
- PDF/document link.
- Short text summary if available.
- Raw title/body for classification.

Implementation approach:

1. Add company identity normalization:
   - `companyKey` should prefer NSE symbol, then BSE code, then normalized Screener URL.
   - Existing parser already captures `nseSymbol` and `bseCode`.

2. Build source adapters:
   - `src/events/sources/bseAnnouncements.ts`
   - `src/events/sources/nseAnnouncements.ts`
   - `src/events/sources/announcementClassifier.ts`

3. Start simple:
   - Fetch recent announcements for the current company.
   - Store them locally.
   - Classify using keyword rules.
   - Map date to nearest financial period.

4. Add manual refresh:
   - Button: "Refresh events".
   - Status: last fetched time.
   - Error handling if exchange source fails.

Rule-based classification examples:

- Contains `dividend`, `record date`, `book closure`: `dividend`.
- Contains `board meeting`: `board_meeting`.
- Contains `rating`, `crisil`, `icra`, `care`, `india ratings`: `credit_rating`.
- Contains `order`, `contract`, `loi`, `letter of intent`: `order_win`.
- Contains `capex`, `expansion`, `plant`, `facility`: `capex`.
- Contains `litigation`, `penalty`, `demand order`, `tax demand`, `sebi`: `litigation`.

Acceptance criteria:

- User opens a saved company and fetches recent announcements.
- Announcements are stored locally.
- Announcements appear on chart timeline.
- User can open the original filing link.

### Phase 4: Shareholding Pattern Trend

Goal: show full historical promoter/FII/DII/public/mutual fund ownership trends.

Feature scope:

- Promoter holding percentage.
- FII holding percentage.
- DII holding percentage.
- Mutual fund holding percentage where available.
- Public holding percentage.
- Other categories if available.

Suggested type:

```ts
export interface ShareholdingPoint {
  companyKey: string;
  period: string;
  date: string;
  promoterPercent: number | null;
  fiiPercent: number | null;
  diiPercent: number | null;
  mutualFundPercent: number | null;
  publicPercent: number | null;
  otherPercent: number | null;
  source: "bse" | "nse" | "screener" | "company_ir" | "brightdata";
  fetchedAt: string;
}
```

UI:

- Add a Shareholding chart mode or a dedicated tab.
- Use stacked area chart for ownership mix.
- Allow single-line mode for one category at a time.
- Show quarter-by-quarter table below the chart.

Events:

- Create `CompanyEvent` entries for major ownership changes.
- Example: "Promoter stake fell by 2.1 percentage points QoQ."
- Example: "FII stake rose for 4 consecutive quarters."

Acceptance criteria:

- User can view multi-quarter ownership trend.
- User can identify promoter reduction and institutional accumulation.
- Major changes appear as timeline events.

### Phase 5: Promoter Pledge Trend

Goal: isolate promoter pledge because it is a high-signal red flag.

Feature scope:

- Pledged shares as percentage of promoter holding.
- Pledged shares as percentage of total share capital if available.
- Quarter-by-quarter trend.
- Alerts on increase/decrease.

Suggested type:

```ts
export interface PledgePoint {
  companyKey: string;
  period: string;
  date: string;
  pledgedPromoterHoldingPercent: number | null;
  pledgedTotalCapitalPercent: number | null;
  source: "bse" | "nse" | "screener" | "company_ir" | "brightdata";
  fetchedAt: string;
}
```

Alert rules:

- Pledge newly appears.
- Pledge increases QoQ.
- Pledge exceeds 5 percent of promoter holding.
- Pledge exceeds 25 percent of promoter holding.
- Pledge remains high for multiple quarters.

UI:

- Dedicated pledge line chart.
- Red/orange visual treatment when pledge is rising.
- Add pledge event markers on financial charts.

Acceptance criteria:

- Pledge trend is visible as its own chart.
- Rising pledge creates high-importance events.
- Users can distinguish "no pledge" from "data unavailable".

### Phase 6: Bulk and Block Deal Feed

Goal: show recent large transactions for a company.

Feature scope:

- Date.
- Deal type: bulk or block.
- Buyer/seller/client name.
- Buy/sell side if available.
- Quantity.
- Price.
- Exchange.
- Link/source.

Suggested type:

```ts
export interface MarketDeal {
  id: string;
  companyKey: string;
  date: string;
  dealType: "bulk" | "block";
  partyName: string;
  side?: "buy" | "sell" | "unknown";
  quantity: number | null;
  price: number | null;
  exchange: "bse" | "nse";
  sourceUrl?: string;
  fetchedAt: string;
}
```

UI:

- Simple feed list.
- Filters for buy/sell, bulk/block, date range.
- Marker on chart when deal is large.

Acceptance criteria:

- User can see latest large transactions for selected company.
- Feed can be refreshed manually.
- Deals map to timeline markers.

### Phase 7: Concall Transcript Search

Goal: let users search across several quarters of earnings call transcripts.

Feature scope:

- Discover transcript PDFs.
- Download or fetch transcript text.
- Extract text locally or through a controlled ingestion flow.
- Store transcript metadata and extracted text.
- Search by keyword.
- Return snippets with quarter/date context.

Important design decision:

- If this remains a pure browser extension, avoid storing API keys or paid-service secrets in the extension.
- If Bright Data or other paid APIs are needed, do not expose secret keys in bundled client code.

Suggested types:

```ts
export interface TranscriptDocument {
  id: string;
  companyKey: string;
  quarter: string;
  date: string;
  title: string;
  sourceUrl: string;
  pdfUrl?: string;
  extractedText: string;
  fetchedAt: string;
}

export interface TranscriptSearchResult {
  transcriptId: string;
  companyKey: string;
  quarter: string;
  date: string;
  snippet: string;
  matchStart: number;
  matchEnd: number;
}
```

Implementation approach:

1. Build transcript document store.
2. Add basic PDF/text ingestion.
3. Add keyword search over extracted text.
4. Add result snippets.
5. Add filters by company and quarter.

UI:

- Search input.
- Quarter filter.
- Result cards with snippet and source link.
- Optional "open transcript" view.

Acceptance criteria:

- User can search `margin`, `capex`, `guidance`, `demand`, etc. across stored transcripts.
- Results show quarter/date context.
- Clicking result opens the relevant source or stored text.

### Phase 8: Guidance Tracking, Rule-Based

Goal: turn transcript search into proactive management-commentary tracking.

Build only after transcript ingestion/search is solid.

Feature scope:

- Extract sentences around guidance-related keywords.
- Tag by quarter.
- Show chronological list of management expectations.
- Let users compare old statements with later results manually.

Keyword groups:

- Guidance: `guidance`, `guide`, `guided`.
- Expectation: `expect`, `expected`, `outlook`, `visibility`.
- Targets: `target`, `aim`, `aspire`, `plan`.
- Financial terms: `margin`, `revenue`, `growth`, `capex`, `debt`, `working capital`.
- Time terms: `next quarter`, `next year`, `FY`, `H1`, `H2`, `medium term`.

Suggested type:

```ts
export interface GuidanceItem {
  id: string;
  companyKey: string;
  transcriptId: string;
  quarter: string;
  date: string;
  topic: "revenue" | "margin" | "capex" | "debt" | "demand" | "other";
  sentence: string;
  surroundingText?: string;
  confidence: number;
  fetchedAt: string;
}
```

Acceptance criteria:

- App extracts likely guidance statements without using AI.
- User can review statements quarter by quarter.
- False positives are acceptable initially if the source sentence is visible.

### Phase 9: Segment-Wise Revenue Breakdown

Goal: extract product/segment revenue trends from investor presentations and annual reports.

This is the most differentiated feature, but also the hardest. Do it after the event/transcript pipeline exists.

Feature scope:

- Segment names.
- Segment revenue.
- Segment margin if available.
- Quarter/year.
- Source document.
- Confidence and manual correction path.

Suggested type:

```ts
export interface SegmentRevenuePoint {
  id: string;
  companyKey: string;
  period: string;
  segmentName: string;
  revenue: number | null;
  marginPercent?: number | null;
  source: "investor_presentation" | "annual_report" | "concall" | "manual";
  sourceUrl?: string;
  confidence: number;
  fetchedAt: string;
}
```

Implementation approach:

1. Start with manual/semi-manual import for one company.
2. Support CSV/JSON import for segment data.
3. Build charts and UI.
4. Then automate PDF discovery.
5. Then automate PDF table extraction.

Why manual first:

- PDF formats vary widely.
- Segment labels change over time.
- Investor presentations are inconsistent.
- Automatic extraction will need validation anyway.

UI:

- Stacked bar chart by period.
- Segment share percentage chart.
- Segment revenue growth table.
- Source link for each point.

Acceptance criteria:

- Segment data can be visualized for one or two companies.
- Data provenance is visible.
- Manual correction/import is possible before full automation.

### Phase 10: News Timeline Overlay

Goal: add context from news headlines around financial events.

Feature scope:

- Recent company-related news headlines.
- Date.
- Source name.
- URL.
- Optional short snippet.
- Timeline marker.

Implementation approach:

- Use search discovery rather than scraping paywalled sites directly.
- Deduplicate near-identical headlines.
- Keep snippets short.
- Store source URL and title.

Bright Data can be useful here for SERP-style discovery.

Acceptance criteria:

- User can see relevant headlines near financial outliers.
- News is clearly labeled separately from official filings.
- Official announcements remain visually higher priority than news.

## 5. Bright Data Usage Plan

Bright Data should be used as a discovery/fallback layer, not as the primary database.

Good uses:

- Discovering company IR pages.
- Discovering concall transcript PDFs.
- Discovering investor presentations.
- Discovering annual report PDFs.
- SERP-style company news discovery.
- Fallback fetching when normal requests fail during development.

Avoid:

- Putting Bright Data API keys in the extension bundle.
- Running paid scraping automatically for every user action.
- Building the product around a paid proxy dependency too early.
- Scraping everything blindly when public exchange/company links are available.

Recommended modes:

### Mode A: Local-Only Extension

Use only public pages the extension can access.

Pros:

- Preserves "no server, no login, no cloud."
- Simpler privacy story.
- Easier to open-source.

Cons:

- Some sources may be blocked by CORS.
- No secure place for Bright Data secrets.
- Discovery is less reliable.

### Mode B: Developer-Only Data Ingestion Scripts

Use Bright Data from local scripts during development to create fixtures or seed data.

Pros:

- Safe use of credits.
- No API key exposure in extension.
- Helps build/test parsers.

Cons:

- Not automated for end users.
- Requires manual refresh or shipped fixture data.

### Mode C: Optional Backend

Use a small backend or scheduled worker to call Bright Data and normalize data.

Pros:

- Secure secret handling.
- Better reliability.
- Can cache expensive requests.

Cons:

- Breaks the pure no-server model.
- Adds hosting, auth, rate limits, and maintenance.

Recommendation:

- Start with Mode A and Mode B.
- Do not introduce Mode C until the product value is proven.
- If Mode C is introduced, make it optional and cache-first.

## 6. Data Provenance and Trust

Every external data point should show:

- Source.
- Fetch date.
- Original link.
- Confidence level.
- Whether it is official filing, company material, exchange disclosure, or news.

Priority ranking:

1. Exchange filings.
2. Company investor relations documents.
3. Screener-parsed values.
4. Search/news results.
5. Manual imports.

Never mix official filings and news visually without labeling.

## 7. UI Roadmap

### Existing Compare Tab

Keep mostly as-is.

Add:

- Event markers in table rows later if useful.
- Red-flag explanations connected to official events.

### Existing Charts Tab

Highest priority UI area.

Add:

- Event marker layer.
- Event filter chips.
- Hover card.
- Timeline drawer.
- Pledge/shareholding chart modes.

### New Events View

Purpose:

- Show all company events in chronological order.
- Filter by type/source/importance.
- Link back to chart periods.

Suggested placement:

- Either a new tab called `Events`.
- Or a drawer under Charts.

Recommendation:

- Start as a drawer/list inside Charts.
- Promote to its own tab only after there are multiple event sources.

### New Documents/Search View

Purpose:

- Search concalls and filings.
- Show transcript snippets.
- Show guidance items.

Recommendation:

- Add only after transcript ingestion exists.

## 8. Manifest and Permissions Planning

Current permissions are minimal.

Future features may need host permissions for:

- `https://www.bseindia.com/*`
- `https://www.nseindia.com/*`
- Company IR domains, if fetched directly.
- Search/source endpoints, if used.

Permission strategy:

- Add domains only when a feature truly needs them.
- Prefer user-triggered fetches over background scraping.
- Avoid broad `<all_urls>` permissions unless absolutely necessary.
- Document why each permission exists.

## 9. Testing Plan

### Unit Tests

Add tests for:

- Event ID generation.
- Event classification.
- Date to period mapping.
- Shareholding calculations.
- Pledge alert rules.
- Transcript keyword extraction.
- Guidance sentence extraction.
- Deal normalization.

### Fixture Tests

Add fixtures for:

- BSE announcement sample.
- NSE announcement sample.
- Shareholding table sample.
- Bulk/block deal sample.
- Concall transcript text sample.
- Investor presentation extracted text sample.

### UI Tests

Add lightweight component tests later for:

- Event marker rendering.
- Event filters.
- Shareholding chart empty state.
- Transcript search result rendering.

### Manual QA Checklist

For every major feature:

- Fresh install works.
- Existing saved companies still load.
- No data loss after IndexedDB migration.
- Build passes.
- Lint passes.
- Tests pass.
- Extension loads from `dist`.
- Feature works on at least 2 companies.

## 10. Suggested Implementation Milestones

### Milestone 1: Foundation Cleanup

Deliverables:

- Lint fixed.
- `npm test` added.
- Docs corrected for overlay-first app.
- Event type definitions added.
- IndexedDB migration added.

### Milestone 2: Mock Timeline Events

Deliverables:

- Mock/sample events stored locally.
- Chart markers render.
- Timeline drawer exists.
- Date range filters events.

### Milestone 3: Real Corporate Announcements

Deliverables:

- BSE/NSE announcement adapter MVP.
- Manual refresh.
- Keyword classification.
- Source links.
- Chart markers.

### Milestone 4: Shareholding and Pledge

Deliverables:

- Shareholding data model.
- Pledge data model.
- Stacked ownership chart.
- Pledge trend chart.
- Pledge red-flag events.

### Milestone 5: Deals Feed

Deliverables:

- Bulk/block deal adapter.
- Feed UI.
- Timeline markers for large deals.

### Milestone 6: Transcript Search

Deliverables:

- Transcript document store.
- Text extraction path.
- Keyword search.
- Snippet result UI.

### Milestone 7: Guidance Tracking

Deliverables:

- Rule-based extraction.
- Guidance list by quarter.
- Topic tags.

### Milestone 8: Segment Revenue MVP

Deliverables:

- Manual/CSV import.
- Segment revenue chart.
- Source/provenance display.
- Automation research started only after MVP visualization works.

### Milestone 9: News Overlay

Deliverables:

- Search-based news discovery.
- Deduplication.
- Timeline markers.
- Clear distinction from official filings.

## 11. Risks and Mitigations

### Risk: API Keys Exposed in Extension

Mitigation:

- Do not put Bright Data or paid API secrets in extension code.
- Use local dev scripts or optional backend if secrets are required.

### Risk: Data Source Instability

Mitigation:

- Isolate each source behind an adapter.
- Store raw source payloads where practical.
- Keep fixtures for regression tests.

### Risk: UI Gets Too Busy

Mitigation:

- Event filters by type.
- Importance levels.
- Collapsed timeline drawer by default.
- Show only high-signal markers initially.

### Risk: Incorrect Classification

Mitigation:

- Keep rule-based tags transparent.
- Show original title/source.
- Use confidence scores.
- Let user ignore/hide event types.

### Risk: PDF Extraction Is Messy

Mitigation:

- Build manual import first.
- Add provenance and confidence.
- Automate only after data model and UI are proven.

## 12. Immediate Next Actions

Recommended next coding tasks:

1. Fix existing lint error in `OverlayChart`. Done.
2. Add `npm test` script. Done.
3. Add `src/events/types.ts`. Done.
4. Add IndexedDB `events` store migration. Done.
5. Add mock event rendering in `OverlayChart`. Replaced with real derived red-flag event rendering.
6. Add timeline drawer UI. Done for derived and persisted events.
7. Build announcement classifier with static sample data. Started with the reusable classifier, exchange announcement normalizer, and tests.
8. Only then connect real BSE/NSE fetching. Started with user-triggered NSE/BSE adapters and refresh UI.

Additional foundation completed:

- Added financial red flags as real `CompanyEvent` timeline markers.
- Added persisted event loading in the chart path.
- Added pledge/shareholding data types and pledge event rules.
- Added ownership and pledge IndexedDB stores.
- Added an Ownership chart mode with saved shareholding bars and pledge trend display.
- Added Bright Data key-handling guidance in `docs/BRIGHTDATA_SETUP.md`.
- Added bulk/block deal model, IndexedDB store, normalization helpers, timeline event conversion, and Deals chart mode.
- Added transcript document model, IndexedDB store, local keyword search, and Transcript Search chart mode.
- Added rule-based guidance extraction from saved transcripts and a Guidance chart mode.
- Added manual/local segment revenue model, IndexedDB store, and Segment Revenue chart mode.
- Added news event normalization, import-ready timeline support, and News chart mode.
- Added a versioned research import payload format for future Bright Data/local ingestion outputs.
- Added Settings import UI for research payloads and a local `npm run research:payload` scaffold script.
- Added local `npm run research:ingest` merger for normalized source arrays plus `.env.example`.
- Added Bright Data client/smoke-test script outside bundled extension code.
- Added Bright Data-backed Google News RSS ingestion into research payloads.
- Added Bright Data-backed Google Search document-link discovery for concalls/presentations/annual reports.

Recommended first product milestone:

> Corporate announcement markers on financial charts with a timeline drawer.

This is the highest-leverage next feature because it makes every existing financial chart smarter without requiring a completely new workflow.
