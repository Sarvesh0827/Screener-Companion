# Screener Companion

> **A free, open-source Chrome extension that adds powerful side-by-side financial comparison, interactive charts, and custom scoring directly onto [Screener.in](https://www.screener.in) — with zero servers, zero logins, and zero cloud storage.**

[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)

---

## 📸 Screenshots

### Full-Screen Dashboard — Compare Tab with Overlay Chart
![Dashboard overview showing side-by-side comparison table and dual-axis overlay chart](docs/screenshots/dashboard.png)

### YoY Growth Heatmap Table
![Year-over-year heatmap with green/red color coding for growth direction](docs/screenshots/heatmap-table.png)

### Scoring Formula Builder & Leaderboard
![Scoring tab with weighted sliders and ranked company leaderboard](docs/screenshots/scoring.png)

### Settings, Share Workspace & Data Management
![Settings tab showing preferences, data management, and share workspace options](docs/screenshots/settings.png)

---

## 🎯 Who is this for?

| User | How it helps |
|---|---|
| **Retail Investors** | Cross-reference competitor metrics side-by-side without flipping between tabs |
| **Equity Analysts** | Visualize historical trends, study margin stability, and run multi-metric overlays |
| **Students & Learners** | Understand relative performance between companies in a clean, visual format |
| **Privacy-Conscious Users** | All data stays in your browser — no cloud, no account, no AI |

---

## 💡 Why use it?

Screener.in is an excellent individual company research tool, but it lacks:
- ❌ Native side-by-side comparison tables
- ❌ Timeline filters / date range scrubbers
- ❌ Multi-company dual-axis overlay charts
- ❌ Customizable weighted ranking engines

**Screener Companion fills all these gaps** — without requiring you to leave the site or sign up for anything.

---

## 🚀 Features

### ⊞ Side-by-Side Comparison Table
- Select **Company A** (primary) and **Company B** (compare) from your saved companies
- Aligns quarterly/annual reporting periods chronologically across both companies
- Embedded **sparkline trend** charts in every row
- **PLAIN / YoY / QoQ** mode switcher:
  - **PLAIN** — raw financial values in crores
  - **YoY** — year-over-year growth rate as a green/red heatmap
  - **QoQ** — quarter-over-quarter growth heatmap

### 📈 Multi-Metric Overlay Charts (D3.js)
- Unified metric picker — toggle a metric once and it plots trend lines for **both companies simultaneously**
- **Dual Y-axis** — left axis for crore-values, right axis for percentage metrics
- **Normalize Mode** — rebases all series to 100 at the first period for fair comparison between companies of any size
- Hover tooltip with exact period values for each visible series
- Bloomberg-terminal style: thin 1.5px lines, hollow dot markers, subtle 3% area gradient fill
- **📸 Export PNG** — snapshot the current chart view as a high-resolution PNG in one click

### ⭐ Scoring Formula Builder
- Define up to 5 weighted scoring criteria (Sales CAGR, Net Profit CAGR, OPM% Average, Margin Stability, Debt Proxy)
- Sliders **auto-normalize** to 100% — no manual balancing needed
- Produces a **live-ranked leaderboard** (🥇🥈🥉) of all your saved companies scored against your formula

### 🗓 Timeline Range Scrubber
- Filter all charts and tables to a custom date window — pick any start and end period from the dropdown
- Works across quarterly and annual data seamlessly

### 🔗 Share Workspace
- **Generate Share Code** — bundles both companies' complete financial datasets + your active settings into a single Base64 code
- Share the code with another user. When they paste it into **Import Share Code**, the full workspace (both companies + metrics) is restored instantly — even if they've never visited those Screener pages before

### ⚙️ Settings
- **Default Period Type** — set Quarterly or Annual as default
- **Margin Stability Window** — number of trailing periods for the stability score (default: 8)
- **Theme** — Dark / Light toggle
- **Data Management** — see count of saved companies, clear all data

### 💹 Live Price & Valuation Tags
- Parses the live **Current Price** and **Stock P/E** from each Screener page
- Displayed directly below the company selector dropdown for quick valuation comparison

---

## 🛠️ Installation (Developer Build)

### Prerequisites
- **Node.js v18+** and **npm** installed
- **Google Chrome** browser

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/Sarvesh0827/Screener-Companion.git
   cd Screener-Companion
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Build the extension**
   ```bash
   npm run build
   ```
   This compiles all TypeScript + React, bundles Tailwind CSS, and outputs everything into `dist/`.

4. **Load into Chrome**
   - Open `chrome://extensions/`
   - Enable **Developer mode** (top-right toggle)
   - Click **Load unpacked**
   - Select the `dist/` folder

5. **Start comparing**
   - Navigate to any company page on Screener.in  
     e.g. [https://www.screener.in/company/DIXON/consolidated/](https://www.screener.in/company/DIXON/consolidated/)
   - Click the green **Compare** floating button (bottom-right corner)
   - The workspace overlay opens — select companies, switch tabs, explore!

---

## 🔄 How to Add a Company

1. Go to any company page on Screener.in (quarterly or annual).
2. The extension **automatically parses** the financials when you visit the page.
3. Click the green **Compare** button to open the dashboard.
4. The company appears in the **Company A / Company B** dropdowns.

> **Tip:** Visit multiple company pages before opening the dashboard — all visited companies are saved to your local IndexedDB and will appear in the dropdown.

---

## 📂 Project Structure

```
screener_extension/
├── src/
│   ├── content-scripts/       # Injected into screener.in — renders the overlay
│   ├── background/            # Service worker — message relay
│   ├── parser/                # DOM scraper & financial data parser
│   ├── storage/               # IndexedDB layer (idb) + schema types
│   └── sidepanel/
│       ├── components/        # All React UI components
│       ├── store/             # Zustand state stores
│       └── utils/             # Metrics, normalize, export helpers
├── docs/
│   └── screenshots/           # README screenshots
├── tests/                     # Vitest unit tests + HTML fixtures
└── dist/                      # Built extension (load this into Chrome)
```

---

## 🧪 Running Tests

```bash
npx vitest run
```

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| UI Framework | React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Charts | D3.js + lightweight-charts |
| State | Zustand |
| Local Storage | IndexedDB via `idb` |
| Settings | `chrome.storage.local` |
| Build | Vite + `@crxjs/vite-plugin` |
| Tests | Vitest |

---

## 📄 License

[AGPL-3.0](https://www.gnu.org/licenses/agpl-3.0) — Free to use, modify, and distribute. Any derivative works must remain open source under the same license.

---

## 🙋 Disclaimer

This extension reads publicly available financial data from Screener.in pages you visit. It does not scrape in the background, make API calls, or interact with any external server. All data is stored locally in your browser and never transmitted anywhere.
