import { create } from 'zustand';
import { getMarketDealsForCompany, saveMarketDeals, saveEvents } from '../../storage/db';
import { marketDealsToEvents, type MarketDeal } from '../../events/deals';

interface DealsState {
  deals: MarketDeal[];
  isLoading: boolean;
  error: string | null;
  loadDealsForCompanyKeys: (companyKeys: string[]) => Promise<void>;
  importDeals: (deals: MarketDeal[]) => Promise<void>;
  clearLoadedDeals: () => void;
}

export const useDealsStore = create<DealsState>((set, get) => ({
  deals: [],
  isLoading: false,
  error: null,

  loadDealsForCompanyKeys: async (companyKeys) => {
    const uniqueKeys = Array.from(new Set(companyKeys.filter(Boolean)));
    if (uniqueKeys.length === 0) {
      set({ deals: [], isLoading: false, error: null });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const dealGroups = await Promise.all(uniqueKeys.map((companyKey) => getMarketDealsForCompany(companyKey)));
      set({
        deals: dealGroups.flat().sort((a, b) => b.date.localeCompare(a.date)),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load market deals.',
      });
    }
  },

  importDeals: async (deals) => {
    await saveMarketDeals(deals);
    await saveEvents(marketDealsToEvents(deals));
    const companyKeys = Array.from(new Set([
      ...get().deals.map((deal) => deal.companyKey),
      ...deals.map((deal) => deal.companyKey),
    ]));
    await get().loadDealsForCompanyKeys(companyKeys);
  },

  clearLoadedDeals: () => set({ deals: [], isLoading: false, error: null }),
}));
