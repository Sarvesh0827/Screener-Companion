# Contributing to Screener Companion

First off — thank you for your interest! This is a small, focused open-source tool. Contributions that make the parser more resilient, charts more useful, or the codebase more maintainable are very welcome.

---

## Ground Rules

1. **No backend, no AI, no data leaving the browser.** These are hard constraints, not negotiable in v1.
2. **Keep the permission footprint minimal.** Don't add permissions to `manifest.json` without a compelling reason.
3. **Parser correctness is paramount.** The parser is the most fragile part — any PR touching it must include or update unit tests.
4. **No auto-slugification of metric keys.** See [PARSER_MAINTENANCE.md](./PARSER_MAINTENANCE.md) for why.

---

## Development Setup

```bash
git clone https://github.com/your-username/screener-companion
cd screener-companion
npm install
npm run build         # build the extension
npm run test          # run unit tests
```

To load the extension in Chrome:
1. Open `chrome://extensions/`
2. Enable **Developer mode** (toggle, top right)
3. Click **Load unpacked**
4. Select the `dist/` folder produced by the build

---

## Project Structure

```
src/
├── background/         # Service worker (message relay only)
├── content-scripts/    # Injected into screener.in pages
├── parser/             # DOM → structured JSON (keep pure, no UI)
├── sidepanel/          # React UI (tabs, charts, stores)
│   ├── components/
│   ├── store/          # Zustand state
│   └── utils/          # Pure math functions
└── storage/            # IndexedDB wrappers
```

---

## Running Tests

```bash
npm run test            # Vitest unit tests (parser, metrics math)
```

Tests run against static HTML fixtures in `tests/fixtures/` — no network access needed.

---

## Pull Request Guidelines

- Small, focused PRs preferred over large multi-feature ones
- Parser changes: must update or add tests and regenerate fixtures if needed
- UI changes: include a screenshot or screen recording
- New chart types: discuss in an issue first — chart complexity adds maintenance burden

---

## Reporting Screener Layout Changes

When Screener.in changes their HTML and the parser breaks, open an issue with:
- The URL of the affected page
- The error message from the browser console
- If possible, a paste of the relevant HTML snippet from DevTools

See [PARSER_MAINTENANCE.md](./PARSER_MAINTENANCE.md) for how to fix it yourself.
