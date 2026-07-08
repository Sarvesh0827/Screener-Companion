import { useState, useEffect } from 'react';
import { useComparisonStore } from './store/comparisonStore';
import { useSettingsStore } from './store/settingsStore';
import { CompanySelector } from './components/CompanySelector';
import { ComparisonTable } from './components/ComparisonTable';
import { MetricChart } from './components/MetricChart';
import { OverlayChart } from './components/OverlayChart';
import { WaterfallChart } from './components/WaterfallChart';
import { SmallMultiplesGrid } from './components/SmallMultiplesGrid';
import { OwnershipTrends } from './components/OwnershipTrends';
import { DealsFeed } from './components/DealsFeed';
import { TranscriptSearch } from './components/TranscriptSearch';
import { GuidanceTracker } from './components/GuidanceTracker';
import { SegmentRevenue } from './components/SegmentRevenue';
import { NewsFeed } from './components/NewsFeed';
import { RangeScrubber } from './components/RangeScrubber';
import { ScoringFormulaBuilder } from './components/ScoringFormulaBuilder';
import { ExportButton } from './components/ExportButton';
import { ResearchImportPanel } from './components/ResearchImportPanel';
import { EXTENSION_VERSION, GITHUB_URL } from '../shared/constants';
import { parseScreenerPageSafely } from '../parser/safe-parse';
import { exportChartToPNG } from './utils/export';
import { parseScreenerShareholdingFromDocument } from '../events/sources/screenerShareholding';
import { useOwnershipStore } from './store/ownershipStore';
import { parseScreenerTranscriptLinksFromDocument } from '../events/sources/screenerTranscripts';
import { useTranscriptStore } from './store/transcriptStore';

type TabId = 'compare' | 'charts' | 'scoring' | 'settings';
type ChartMode = 'single' | 'overlay' | 'waterfall' | 'grid' | 'ownership' | 'deals' | 'transcripts' | 'guidance' | 'segments' | 'news';

const TAB_LABELS: { id: TabId; label: string; icon: string }[] = [
  { id: 'compare', label: 'Compare', icon: '⊞' },
  { id: 'charts', label: 'Charts', icon: '📈' },
  { id: 'scoring', label: 'Scoring', icon: '⭐' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
];

function TabBar({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  return (
    <div className="flex border-b border-gray-800 bg-gray-900 shrink-0">
      {TAB_LABELS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex-1 py-2.5 text-[11px] font-semibold tracking-wide transition-colors flex flex-col items-center gap-0.5 cursor-pointer
            ${active === tab.id
              ? 'text-green-400 border-b-2 border-green-500 bg-gray-900'
              : 'text-gray-500 hover:text-gray-300 border-b-2 border-transparent'
            }`}
        >
          <span className="text-base leading-none">{tab.icon}</span>
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-green-900/40">
        <svg className="w-9 h-9 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      </div>
      <div>
        <h2 className="text-lg font-bold text-white mb-1">Screener Companion</h2>
        <p className="text-sm text-gray-400 max-w-[220px] leading-relaxed">
          Navigate to a company page on <span className="text-green-400 font-medium">screener.in</span> and click the green <span className="font-semibold text-white">Compare</span> button to get started.
        </p>
      </div>
      <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-4 text-left w-full max-w-[260px] space-y-2">
        <p className="text-[10px] uppercase font-bold tracking-wider text-gray-500">How to use</p>
        <div className="space-y-2">
          {[
            '1. Open a screener.in company page',
            '2. Click the ⬛ Compare button (bottom-right)',
            '3. Repeat for a second company',
            '4. Explore charts, compare financials, score companies',
          ].map((step, i) => (
            <p key={i} className="text-xs text-gray-400 leading-snug">{step}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsTab() {
  const { periodType, trailingN, theme, setPeriodType, setTrailingN, setTheme } = useSettingsStore();
  const { clearDatabase, savedCompanies, comparisonSets } = useComparisonStore();
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClearData = async () => {
    if (!confirmClear) { setConfirmClear(true); return; }
    await clearDatabase();
    setConfirmClear(false);
  };

  return (
    <div className="p-4 space-y-6">
      <div>
        <h3 className="text-sm font-bold text-gray-200 mb-3">Preferences</h3>
        <div className="bg-gray-800/40 border border-gray-800 rounded-xl divide-y divide-gray-800">
          {/* Default period type */}
          <div className="flex items-center justify-between p-3">
            <div>
              <p className="text-xs font-semibold text-gray-200">Default Period Type</p>
              <p className="text-[10px] text-gray-500 mt-0.5">Whether charts default to Quarterly or Annual</p>
            </div>
            <select
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as 'quarterly' | 'annual')}
              className="bg-gray-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="quarterly">Quarterly</option>
              <option value="annual">Annual</option>
            </select>
          </div>

          {/* Trailing N */}
          <div className="flex items-center justify-between p-3">
            <div>
              <p className="text-xs font-semibold text-gray-200">Margin Stability Window</p>
              <p className="text-[10px] text-gray-500 mt-0.5">Trailing periods for stability score (default: 8)</p>
            </div>
            <select
              value={trailingN}
              onChange={(e) => setTrailingN(parseInt(e.target.value))}
              className="bg-gray-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
            >
              {[4, 6, 8, 10, 12].map((n) => (
                <option key={n} value={n}>{n} periods</option>
              ))}
            </select>
          </div>

          {/* Theme */}
          <div className="flex items-center justify-between p-3">
            <div>
              <p className="text-xs font-semibold text-gray-200">Theme</p>
              <p className="text-[10px] text-gray-500 mt-0.5">UI color scheme</p>
            </div>
            <div className="flex items-center gap-2 bg-gray-900 border border-gray-700 rounded p-0.5">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer capitalize
                    ${theme === t ? 'bg-green-600 text-white' : 'text-gray-400 hover:text-white'}`}
                >
                  {t === 'dark' ? '🌙 Dark' : '☀️ Light'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Data Management */}
      <div>
        <h3 className="text-sm font-bold text-gray-200 mb-3">Data Management</h3>
        <div className="bg-gray-800/40 border border-gray-800 rounded-xl p-3 space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>Saved companies</span>
            <span className="font-semibold text-white">{savedCompanies.length}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>Saved comparison sets</span>
            <span className="font-semibold text-white">{comparisonSets.length}</span>
          </div>
          <button
            onClick={handleClearData}
            className={`w-full mt-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer
              ${confirmClear
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-gray-900 hover:bg-gray-800 text-red-400 border border-red-900/60'}`}
          >
            {confirmClear ? '⚠️ Confirm: Delete All Local Data' : '🗑️ Clear All Saved Data'}
          </button>
          {confirmClear && (
            <button
              onClick={() => setConfirmClear(false)}
              className="w-full py-1.5 text-xs text-gray-500 hover:text-gray-300 cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* About */}
      <div>
        <h3 className="text-sm font-bold text-gray-200 mb-3">About</h3>
        <div className="bg-gray-800/40 border border-gray-800 rounded-xl p-3 space-y-2 text-xs text-gray-400">
          <div className="flex justify-between">
            <span>Version</span>
            <span className="text-white font-mono font-semibold">{EXTENSION_VERSION}</span>
          </div>
          <div className="flex justify-between">
            <span>License</span>
            <span className="text-white font-semibold">AGPL-3.0</span>
          </div>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-green-400 hover:text-green-300 font-semibold mt-2 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.605-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 21.795 24 17.295 24 12c0-6.63-5.37-12-12-12" />
            </svg>
            View on GitHub
          </a>
          <p className="text-[10px] text-gray-600 mt-2 leading-relaxed">
            No server. No login. No AI. All data stays in your browser.
          </p>
        </div>
      </div>

      {/* Export / Import */}
      <div>
        <h3 className="text-sm font-bold text-zinc-200 mb-3">Share Workspace</h3>
        <ExportButton />
      </div>

      <div>
        <h3 className="text-sm font-bold text-zinc-200 mb-3">Research Import</h3>
        <ResearchImportPanel />
      </div>
    </div>
  );
}

function ChartsTab() {
  const [chartMode, setChartMode] = useState<ChartMode>('overlay');
  const { companyA, normalizeMode, setNormalizeMode } = useComparisonStore();

  const chartModes: { id: ChartMode; label: string }[] = [
    { id: 'single', label: 'Single' },
    { id: 'overlay', label: 'Overlay' },
    { id: 'waterfall', label: 'P&L Bridge' },
    { id: 'grid', label: 'Grid' },
    { id: 'ownership', label: 'Ownership' },
    { id: 'deals', label: 'Deals' },
    { id: 'transcripts', label: 'Transcripts' },
    { id: 'guidance', label: 'Guidance' },
    { id: 'segments', label: 'Segments' },
    { id: 'news', label: 'News' },
  ];

  const handleExportPNG = async () => {
    const filename = `${companyA?.quarterly.companyName || 'screener'}-comparison.png`;
    await exportChartToPNG('charts-tab-container', filename);
  };

  return (
    <div className="flex flex-col gap-0 h-full">
      {/* Chart mode switcher */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-800 shrink-0">
        <div className="flex bg-gray-800 p-0.5 rounded-lg gap-0.5">
          {chartModes.map((m) => (
            <button
              key={m.id}
              onClick={() => setChartMode(m.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer
                ${chartMode === m.id ? 'bg-green-700 text-white' : 'text-gray-400 hover:text-white'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {(chartMode === 'overlay' || chartMode === 'single') && (
            <button
              onClick={() => setNormalizeMode(!normalizeMode)}
              className={`text-[10px] px-2 py-1 rounded font-semibold border transition-colors cursor-pointer
                ${normalizeMode
                  ? 'bg-green-600/20 text-green-400 border-green-800'
                  : 'bg-gray-800 text-gray-400 border-gray-700 hover:text-white'}`}
            >
              {normalizeMode ? '✓ Normalized' : 'Normalize'}
            </button>
          )}
          <button
            onClick={handleExportPNG}
            disabled={!companyA}
            className="text-[10px] px-2.5 py-1 rounded font-semibold border border-zinc-700 bg-zinc-800 hover:bg-zinc-750 disabled:opacity-50 text-zinc-300 transition-colors cursor-pointer flex items-center gap-1"
            title="Export current chart view to PNG image"
          >
            <span>📸</span>
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Chart area */}
      <div id="charts-tab-container" className="flex-1 overflow-y-auto p-4 bg-zinc-950">
        {chartMode === 'single' && <MetricChart />}
        {chartMode === 'overlay' && <OverlayChart />}
        {chartMode === 'waterfall' && <WaterfallChart />}
        {chartMode === 'grid' && <SmallMultiplesGrid />}
        {chartMode === 'ownership' && <OwnershipTrends />}
        {chartMode === 'deals' && <DealsFeed />}
        {chartMode === 'transcripts' && <TranscriptSearch />}
        {chartMode === 'guidance' && <GuidanceTracker />}
        {chartMode === 'segments' && <SegmentRevenue />}
        {chartMode === 'news' && <NewsFeed />}
      </div>
    </div>
  );
}

function SavedCompaniesBar() {
  const { savedCompanies, companyA, companyB, setCompanyA, setCompanyB } = useComparisonStore();

  if (savedCompanies.length === 0) return null;

  return (
    <div className="flex gap-1.5 px-4 py-2 border-b border-gray-800 overflow-x-auto shrink-0 bg-gray-900/40">
      {savedCompanies.map((entry) => {
        const isA = companyA?.screenerUrl === entry.screenerUrl;
        const isB = companyB?.screenerUrl === entry.screenerUrl;

        return (
          <div
            key={entry.screenerUrl}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap border transition-colors cursor-pointer
              ${isA
                ? 'bg-green-700/30 text-green-300 border-green-800'
                : isB
                  ? 'bg-blue-700/30 text-blue-300 border-blue-800'
                  : 'bg-gray-800 text-gray-400 border-gray-700 hover:border-gray-500'}`}
            onClick={() => {
              if (!companyA) setCompanyA(entry);
              else if (!companyB && entry.screenerUrl !== companyA.screenerUrl) setCompanyB(entry);
              else if (isA) setCompanyA(null);
              else if (isB) setCompanyB(null);
              else setCompanyA(entry);
            }}
          >
            {isA && <span className="text-green-400">A</span>}
            {isB && <span className="text-blue-400">B</span>}
            <span>{entry.quarterly.nseSymbol || entry.quarterly.companyName.split(' ')[0]}</span>
          </div>
        );
      })}
    </div>
  );
}

function IncomingDataBanner() {
  const { importCompany } = useComparisonStore();
  const [incoming, setIncoming] = useState<string | null>(null);

  useEffect(() => {
    // Listen for PARSED_COMPANY_DATA from service worker relay
    const handler = (message: any) => {
      if (message.type === 'PARSED_COMPANY_DATA' && message.payload) {
        const { quarterly, annual } = message.payload;
        importCompany(quarterly, annual).then(() => {
          setIncoming(quarterly.companyName);
          setTimeout(() => setIncoming(null), 3000);
        });
      }
    };

    if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.addListener(handler);
      return () => chrome.runtime.onMessage.removeListener(handler);
    }
  }, [importCompany]);

  if (!incoming) return null;

  return (
    <div className="absolute top-2 left-1/2 -translate-x-1/2 z-50 bg-green-800 text-green-100 text-xs font-semibold px-3 py-1.5 rounded-full shadow-lg animate-bounce">
      ✓ Imported: {incoming}
    </div>
  );
}

export default function App({ onClose }: { onClose?: () => void }) {
  const [activeTab, setActiveTab] = useState<TabId>('compare');
  const [isWide, setIsWide] = useState(window.innerWidth > 960);
  const { companyA, loadFromDB, importCompany } = useComparisonStore();
  const { importShareholdingPoints } = useOwnershipStore();
  const { importTranscriptDocumentsForCompanyKeys } = useTranscriptStore();
  const { loadSettings } = useSettingsStore();

  useEffect(() => {
    const handleResize = () => setIsWide(window.innerWidth > 960);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    loadSettings();
    loadFromDB();

    // Query active tab if chrome extension environment is present
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab?.id) {
          chrome.tabs.sendMessage(activeTab.id, { type: 'REQUEST_PAGE_DATA' }, (response) => {
            if (response && response.success && response.payload) {
              const { quarterly, annual } = response.payload;
              importCompany(quarterly, annual);
            }
          });
        }
      });
    }

    // Direct page parse on mount (runs inside the page context overlay)
    if (typeof document !== 'undefined') {
      try {
        const url = window.location.href;
        if (url.includes('screener.in/company/')) {
          const { quarterly, annual, warnings } = parseScreenerPageSafely(document, url);
          if (warnings.length > 0) {
            console.warn('[Screener Companion] Page parse completed with warnings:', warnings);
          }
          importCompany(quarterly, annual);
          const shareholdingPoints = parseScreenerShareholdingFromDocument(document, quarterly);
          if (shareholdingPoints.length > 0) {
            importShareholdingPoints(shareholdingPoints);
          }
          const transcriptDocuments = parseScreenerTranscriptLinksFromDocument(document, quarterly);
          if (transcriptDocuments.length > 0) {
            importTranscriptDocumentsForCompanyKeys(transcriptDocuments, [transcriptDocuments[0].companyKey]);
          }
        }
      } catch (err) {
        console.warn('[Screener Companion] Direct page parse on mount skipped:', err);
      }
    }
  }, []);

  const handleExpand = () => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/index.html') });
    }
  };

  const showEmptyState = !companyA;

  if (showEmptyState) {
    return (
      <div className="flex flex-col h-screen bg-zinc-950 text-white overflow-hidden relative" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
        <IncomingDataBanner />
        <header className="shrink-0 bg-zinc-900 border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </div>
              <h1 className="text-sm font-bold text-white">Screener Companion</h1>
            </div>
            <div className="flex items-center gap-2">
              {!isWide && (
                <button
                  onClick={handleExpand}
                  className="text-xs bg-zinc-850 hover:bg-zinc-800 text-zinc-300 font-semibold py-1.5 px-3 rounded-lg border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>↗</span>
                  <span>Dashboard</span>
                </button>
              )}
              {onClose && (
                <button
                  onClick={onClose}
                  className="text-zinc-400 hover:text-white text-base font-bold p-1 cursor-pointer"
                  title="Close Overlay"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <EmptyState />
        </main>
      </div>
    );
  }

  // Widescreen Double-Column Layout
  if (isWide) {
    return (
      <div className="flex flex-col h-screen bg-zinc-950 text-white overflow-hidden relative" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
        <IncomingDataBanner />

        <div className="flex-1 grid grid-cols-12 overflow-hidden">
          {/* Left Column: Data and Navigation */}
          <div className="col-span-5 border-r border-zinc-800 flex flex-col h-full bg-zinc-900/20">
            <header className="shrink-0 bg-zinc-900/60 border-b border-zinc-800 px-5 py-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg">
                    <svg className="w-4.5 h-4.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                    </svg>
                  </div>
                  <div>
                    <h1 className="text-sm font-bold text-white leading-tight">Screener Companion</h1>
                    <p className="text-[10px] text-zinc-500 leading-tight">Full-Screen Dashboard Mode</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-green-400 bg-green-500/10 px-2.5 py-1 rounded-full border border-green-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    Live
                  </div>
                  {onClose && (
                    <button
                      onClick={onClose}
                      className="text-zinc-400 hover:text-white text-base font-bold p-1 cursor-pointer"
                      title="Close Overlay"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <CompanySelector />
              </div>
            </header>

            <SavedCompaniesBar />

            {/* Left Tabs */}
            <div className="flex border-b border-zinc-800 bg-zinc-900/40 shrink-0">
              {TAB_LABELS.filter(t => t.id !== 'charts').map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 py-3 text-[11px] font-semibold tracking-wide transition-colors flex items-center justify-center gap-1.5 cursor-pointer
                    ${activeTab === tab.id
                      ? 'text-green-400 border-b-2 border-green-500 bg-zinc-900/60'
                      : 'text-zinc-500 hover:text-zinc-300 border-b-2 border-transparent'
                    }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 pb-24">
              {activeTab === 'compare' && <ComparisonTable />}
              {activeTab === 'scoring' && <ScoringFormulaBuilder />}
              {activeTab === 'settings' && <SettingsTab />}
            </div>
          </div>

          {/* Right Column: Charts panel (always visible on desktop) */}
          <div className="col-span-7 flex flex-col h-full bg-zinc-950 overflow-hidden">
            <div className="flex-1 overflow-hidden flex flex-col">
              <ChartsTab />
            </div>
            <RangeScrubber />
          </div>
        </div>
      </div>
    );
  }

  // Narrow Sidebar Layout
  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-white overflow-hidden relative" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <IncomingDataBanner />

      <header className="shrink-0 bg-zinc-900 border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold text-white leading-tight">Screener Companion</h1>
              <p className="text-[9px] text-zinc-500 leading-tight">100% local · open source</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExpand}
              className="text-xs bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-semibold py-1 px-2 rounded border border-zinc-700 transition-colors flex items-center gap-1 cursor-pointer"
              title="Open Widescreen Dashboard"
            >
              <span>↗</span>
              <span className="hidden xs:inline">Dashboard</span>
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="text-zinc-400 hover:text-white text-base font-bold p-1 cursor-pointer"
                title="Close Overlay"
              >
                ✕
              </button>
            )}
            <div className="flex items-center gap-1 text-[10px] font-medium text-zinc-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Live
            </div>
          </div>
        </div>

        <div className="mt-3">
          <CompanySelector />
        </div>
      </header>

      <SavedCompaniesBar />
      <TabBar active={activeTab} onChange={(t) => {
        // Fallback for click logic on mobile/narrow sidebar
        setActiveTab(t);
      }} />

      <main className="flex-1 overflow-y-auto">
        {activeTab === 'compare' && (
          <div className="p-4 pb-24">
            <ComparisonTable />
          </div>
        )}
        {activeTab === 'charts' && <ChartsTab />}
        {activeTab === 'scoring' && (
          <div className="p-4 pb-24">
            <ScoringFormulaBuilder />
          </div>
        )}
        {activeTab === 'settings' && <SettingsTab />}
      </main>

      {(activeTab === 'compare' || activeTab === 'charts') && (
        <div className="shrink-0">
          <RangeScrubber />
        </div>
      )}
    </div>
  );
}
