import { useEffect, useMemo } from 'react';
import { getCompanyKey } from '../../events/companyKey';
import { filterNewsEvents } from '../../events/news';
import type { CompanyFinancials } from '../../parser/types';
import { useComparisonStore } from '../store/comparisonStore';
import { useTimelineEventStore } from '../store/timelineEventStore';
import { ResearchEmptyState } from './ResearchEmptyState';

export function NewsFeed() {
  const { companyA, companyB } = useComparisonStore();
  const { events, isLoading, error, loadEventsForCompanyKeys, clearLoadedEvents } = useTimelineEventStore();

  const selectedFinancials = useMemo(() => [
    companyA?.quarterly ?? null,
    companyB?.quarterly ?? null,
  ].filter((item): item is CompanyFinancials => item !== null), [companyA, companyB]);

  useEffect(() => {
    const companyKeys = selectedFinancials.map((financials) => getCompanyKey(financials));
    if (companyKeys.length === 0) {
      clearLoadedEvents();
      return;
    }
    loadEventsForCompanyKeys(companyKeys);
  }, [clearLoadedEvents, loadEventsForCompanyKeys, selectedFinancials]);

  const newsEvents = filterNewsEvents(events);

  if (!companyA) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-center">
        <p className="text-sm font-semibold text-zinc-500">Select a company to view news timeline.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">News Timeline</h3>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
              {isLoading ? 'Loading saved news events.' : `${newsEvents.length} saved news items.`}
            </p>
          </div>
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-1 text-[10px] font-bold uppercase text-zinc-500">
            Search-fed
          </span>
        </div>
        {error && <p className="mt-2 text-[11px] font-semibold text-amber-400">{error}</p>}
      </div>

      {newsEvents.length === 0 ? (
        <ResearchEmptyState
          title="No news items imported yet."
          detail="Run the Bright Data news ingestion script or import a payload with a news array from Settings."
        />
      ) : (
        <div className="space-y-3">
          {newsEvents.map((event) => (
            <div key={event.id} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-zinc-100">{event.title}</p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                    {event.companyName} · {event.date.slice(0, 10)} · {String(event.metadata?.sourceName ?? 'News')}
                  </p>
                </div>
                {event.url && (
                  <a
                    href={event.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-400 hover:text-zinc-200"
                  >
                    Open
                  </a>
                )}
              </div>
              {event.summary && <p className="text-xs leading-relaxed text-zinc-400">{event.summary}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
