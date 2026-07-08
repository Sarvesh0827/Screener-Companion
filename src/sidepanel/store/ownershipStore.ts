import { create } from 'zustand';
import {
  getPledgePointsForCompany,
  getShareholdingPointsForCompany,
  savePledgePoints,
  saveShareholdingPoints,
} from '../../storage/db';
import type { PledgePoint, ShareholdingPoint } from '../../events/ownership';

interface OwnershipState {
  shareholdingPoints: ShareholdingPoint[];
  pledgePoints: PledgePoint[];
  isLoading: boolean;
  error: string | null;
  loadOwnershipForCompanyKeys: (companyKeys: string[]) => Promise<void>;
  importShareholdingPoints: (points: ShareholdingPoint[]) => Promise<void>;
  importPledgePoints: (points: PledgePoint[]) => Promise<void>;
  clearLoadedOwnership: () => void;
}

export const useOwnershipStore = create<OwnershipState>((set, get) => ({
  shareholdingPoints: [],
  pledgePoints: [],
  isLoading: false,
  error: null,

  loadOwnershipForCompanyKeys: async (companyKeys) => {
    const uniqueKeys = Array.from(new Set(companyKeys.filter(Boolean)));
    if (uniqueKeys.length === 0) {
      set({ shareholdingPoints: [], pledgePoints: [], isLoading: false, error: null });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const [shareholdingGroups, pledgeGroups] = await Promise.all([
        Promise.all(uniqueKeys.map((companyKey) => getShareholdingPointsForCompany(companyKey))),
        Promise.all(uniqueKeys.map((companyKey) => getPledgePointsForCompany(companyKey))),
      ]);

      set({
        shareholdingPoints: shareholdingGroups.flat().sort((a, b) => a.date.localeCompare(b.date)),
        pledgePoints: pledgeGroups.flat().sort((a, b) => a.date.localeCompare(b.date)),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load ownership data.',
      });
    }
  },

  importShareholdingPoints: async (points) => {
    await saveShareholdingPoints(points);
    const companyKeys = Array.from(new Set([
      ...get().shareholdingPoints.map((point) => point.companyKey),
      ...points.map((point) => point.companyKey),
    ]));
    await get().loadOwnershipForCompanyKeys(companyKeys);
  },

  importPledgePoints: async (points) => {
    await savePledgePoints(points);
    const companyKeys = Array.from(new Set([
      ...get().pledgePoints.map((point) => point.companyKey),
      ...points.map((point) => point.companyKey),
    ]));
    await get().loadOwnershipForCompanyKeys(companyKeys);
  },

  clearLoadedOwnership: () => set({ shareholdingPoints: [], pledgePoints: [], isLoading: false, error: null }),
}));
