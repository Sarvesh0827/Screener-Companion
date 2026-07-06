import { create } from 'zustand';
import type { CompanyFinancials } from '../../parser/types';
import { getAllCompanies, saveCompany, getAllComparisonSets, saveComparisonSet, clearAllData } from '../../storage/db';
import type { ComparisonSet } from '../../storage/schema';

interface SavedCompanyEntry {
  screenerUrl: string;
  quarterly: CompanyFinancials;
  annual: CompanyFinancials;
  scrapedAt: string;
}

interface ComparisonState {
  companyA: SavedCompanyEntry | null;
  companyB: SavedCompanyEntry | null;
  savedCompanies: SavedCompanyEntry[];
  comparisonSets: ComparisonSet[];
  selectedMetrics: string[];
  normalizeMode: boolean;
  dateRange: [string, string] | null; // [startPeriod, endPeriod]
  hoveredPeriodIndex: number | null;
  
  setCompanyA: (comp: SavedCompanyEntry | null) => void;
  setCompanyB: (comp: SavedCompanyEntry | null) => void;
  setSelectedMetrics: (metrics: string[]) => void;
  setNormalizeMode: (mode: boolean) => void;
  setDateRange: (range: [string, string] | null) => void;
  setHoveredPeriodIndex: (idx: number | null) => void;
  
  loadFromDB: () => Promise<void>;
  importCompany: (quarterly: CompanyFinancials, annual: CompanyFinancials) => Promise<void>;
  createComparisonSet: (name: string) => Promise<void>;
  loadComparisonSet: (setName: string) => Promise<void>;
  clearDatabase: () => Promise<void>;
}

export const useComparisonStore = create<ComparisonState>((set, get) => ({
  companyA: null,
  companyB: null,
  savedCompanies: [],
  comparisonSets: [],
  selectedMetrics: ['sales', 'operating_profit', 'net_profit'],
  normalizeMode: false,
  dateRange: null,
  hoveredPeriodIndex: null,

  setCompanyA: (companyA) => set({ companyA, dateRange: null }),
  setCompanyB: (companyB) => set({ companyB, dateRange: null }),
  setSelectedMetrics: (selectedMetrics) => set({ selectedMetrics }),
  setNormalizeMode: (normalizeMode) => set({ normalizeMode }),
  setDateRange: (dateRange) => set({ dateRange }),
  setHoveredPeriodIndex: (hoveredPeriodIndex) => set({ hoveredPeriodIndex }),

  loadFromDB: async () => {
    const companies = await getAllCompanies();
    const sets = await getAllComparisonSets();
    set({ savedCompanies: companies, comparisonSets: sets });
  },

  importCompany: async (quarterly, annual) => {
    await saveCompany(quarterly.screenerUrl, quarterly, annual);
    const companies = await getAllCompanies();
    const latestEntry = companies.find(c => c.screenerUrl === quarterly.screenerUrl) || null;
    
    // Auto-populate companyA or companyB if empty
    const state = get();
    if (!state.companyA) {
      set({ companyA: latestEntry, savedCompanies: companies });
    } else if (!state.companyB && state.companyA.screenerUrl !== quarterly.screenerUrl) {
      set({ companyB: latestEntry, savedCompanies: companies });
    } else {
      set({ savedCompanies: companies });
    }
  },

  createComparisonSet: async (name) => {
    const state = get();
    const urls: string[] = [];
    if (state.companyA) urls.push(state.companyA.screenerUrl);
    if (state.companyB) urls.push(state.companyB.screenerUrl);

    const newSet: ComparisonSet = {
      name,
      screenerUrls: urls,
      selectedMetrics: state.selectedMetrics,
      normalizeMode: state.normalizeMode,
      dateRange: state.dateRange || undefined,
      updatedAt: new Date().toISOString(),
    };

    await saveComparisonSet(newSet);
    const sets = await getAllComparisonSets();
    set({ comparisonSets: sets });
  },

  loadComparisonSet: async (setName) => {
    const state = get();
    const targetSet = state.comparisonSets.find(s => s.name === setName);
    if (!targetSet) return;

    const compAUrl = targetSet.screenerUrls[0];
    const compBUrl = targetSet.screenerUrls[1];

    const compA = state.savedCompanies.find(c => c.screenerUrl === compAUrl) || null;
    const compB = state.savedCompanies.find(c => c.screenerUrl === compBUrl) || null;

    set({
      companyA: compA,
      companyB: compB,
      selectedMetrics: targetSet.selectedMetrics,
      normalizeMode: targetSet.normalizeMode,
      dateRange: targetSet.dateRange || null,
    });
  },

  clearDatabase: async () => {
    await clearAllData();
    set({
      companyA: null,
      companyB: null,
      savedCompanies: [],
      comparisonSets: [],
      dateRange: null,
    });
  },
}));
