import { create } from 'zustand';
import type { CompanyFinancials } from '../../parser/types';
import { loadCompanyEvents, upsertCompanyEvents } from '../../events/eventStore';
import { fetchExchangeAnnouncements } from '../../events/sources/exchangeAnnouncements';
import { getCompanyKey } from '../../events/companyKey';
import type { CompanyEvent } from '../../events/types';

interface TimelineEventState {
  events: CompanyEvent[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  loadEventsForCompanyKeys: (companyKeys: string[]) => Promise<void>;
  refreshAnnouncements: (financialsList: CompanyFinancials[]) => Promise<void>;
  importEvents: (events: CompanyEvent[]) => Promise<void>;
  clearLoadedEvents: () => void;
}

export const useTimelineEventStore = create<TimelineEventState>((set) => ({
  events: [],
  isLoading: false,
  isRefreshing: false,
  error: null,

  loadEventsForCompanyKeys: async (companyKeys) => {
    const uniqueKeys = Array.from(new Set(companyKeys.filter(Boolean)));
    if (uniqueKeys.length === 0) {
      set({ events: [], isLoading: false });
      return;
    }

    set({ isLoading: true });
    try {
      const eventGroups = await Promise.all(uniqueKeys.map((companyKey) => loadCompanyEvents(companyKey)));
      const eventsById = new Map<string, CompanyEvent>();

      eventGroups.flat().forEach((event) => {
        eventsById.set(event.id, event);
      });

      set({
        events: Array.from(eventsById.values()),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load timeline events.',
      });
    }
  },

  refreshAnnouncements: async (financialsList) => {
    const uniqueFinancials = Array.from(
      new Map(financialsList.filter(Boolean).map((financials) => [getCompanyKey(financials), financials])).values()
    );

    if (uniqueFinancials.length === 0) return;

    set({ isRefreshing: true, error: null });
    try {
      const eventGroups = await Promise.all(uniqueFinancials.map((financials) => fetchExchangeAnnouncements(financials)));
      const events = eventGroups.flat();

      if (events.length > 0) {
        await upsertCompanyEvents(events);
      }

      const companyKeys = uniqueFinancials.map((financials) => getCompanyKey(financials));
      const storedGroups = await Promise.all(companyKeys.map((companyKey) => loadCompanyEvents(companyKey)));
      const eventsById = new Map<string, CompanyEvent>();

      storedGroups.flat().forEach((event) => {
        eventsById.set(event.id, event);
      });

      set({
        events: Array.from(eventsById.values()),
        isRefreshing: false,
        error: null,
      });
    } catch (err) {
      set({
        isRefreshing: false,
        error: err instanceof Error ? err.message : 'Failed to refresh exchange announcements.',
      });
    }
  },

  importEvents: async (events) => {
    if (events.length === 0) return;

    await upsertCompanyEvents(events);
    const companyKeys = Array.from(new Set(events.map((event) => event.companyKey)));
    const eventGroups = await Promise.all(companyKeys.map((companyKey) => loadCompanyEvents(companyKey)));
    const eventsById = new Map<string, CompanyEvent>();

    eventGroups.flat().forEach((event) => {
      eventsById.set(event.id, event);
    });

    set({
      events: Array.from(eventsById.values()),
      error: null,
    });
  },

  clearLoadedEvents: () => set({ events: [], isLoading: false, isRefreshing: false, error: null }),
}));
