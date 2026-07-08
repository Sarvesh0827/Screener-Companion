import { create } from 'zustand';
import { getSegmentRevenuePointsForCompany, saveSegmentRevenuePoints } from '../../storage/db';
import type { SegmentRevenuePoint } from '../../events/segments';

interface SegmentState {
  points: SegmentRevenuePoint[];
  isLoading: boolean;
  error: string | null;
  loadSegmentsForCompanyKeys: (companyKeys: string[]) => Promise<void>;
  importSegmentPoints: (points: SegmentRevenuePoint[]) => Promise<void>;
  clearLoadedSegments: () => void;
}

export const useSegmentStore = create<SegmentState>((set, get) => ({
  points: [],
  isLoading: false,
  error: null,

  loadSegmentsForCompanyKeys: async (companyKeys) => {
    const uniqueKeys = Array.from(new Set(companyKeys.filter(Boolean)));
    if (uniqueKeys.length === 0) {
      set({ points: [], isLoading: false, error: null });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const pointGroups = await Promise.all(uniqueKeys.map((companyKey) => getSegmentRevenuePointsForCompany(companyKey)));
      set({
        points: pointGroups.flat().sort((a, b) => a.date.localeCompare(b.date)),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load segment revenue.',
      });
    }
  },

  importSegmentPoints: async (points) => {
    await saveSegmentRevenuePoints(points);
    const companyKeys = Array.from(new Set([
      ...get().points.map((point) => point.companyKey),
      ...points.map((point) => point.companyKey),
    ]));
    await get().loadSegmentsForCompanyKeys(companyKeys);
  },

  clearLoadedSegments: () => set({ points: [], isLoading: false, error: null }),
}));
