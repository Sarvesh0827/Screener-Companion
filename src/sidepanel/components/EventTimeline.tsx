import type { CompanyEvent } from '../../events/types';

const IMPORTANCE_CLASS: Record<CompanyEvent['importance'], string> = {
  low: 'border-zinc-700 bg-zinc-900/40 text-zinc-400',
  medium: 'border-amber-800/70 bg-amber-950/20 text-amber-300',
  high: 'border-rose-800/70 bg-rose-950/20 text-rose-300',
};

interface EventTimelineProps {
  events: CompanyEvent[];
  isRefreshing?: boolean;
  error?: string | null;
  onRefresh?: () => void;
}

export function EventTimeline({ events, isRefreshing = false, error, onRefresh }: EventTimelineProps) {
  const sortedEvents = events
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12);

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/40">
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Timeline Signals</h4>
          {error && <p className="mt-0.5 text-[10px] font-semibold text-amber-400">{error}</p>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-zinc-500">{events.length} events</span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-300 transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRefreshing ? 'Refreshing' : 'Refresh'}
            </button>
          )}
        </div>
      </div>

      {sortedEvents.length === 0 ? (
        <div className="p-3">
          <p className="text-[11px] font-semibold text-zinc-500">No timeline events in the selected range.</p>
        </div>
      ) : (
        <div className="max-h-56 overflow-y-auto divide-y divide-zinc-850">
          {sortedEvents.map((event) => (
            <div key={event.id} className="grid grid-cols-[76px_1fr] gap-3 px-3 py-2.5">
              <div className="text-[10px] font-mono text-zinc-500">
                <div>{event.period || event.date.slice(0, 10)}</div>
                <div className="mt-1 uppercase tracking-wide text-zinc-600">{event.source}</div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase ${IMPORTANCE_CLASS[event.importance]}`}>
                    {event.importance}
                  </span>
                  <p className="truncate text-xs font-semibold text-zinc-200">{event.title}</p>
                </div>
                {event.summary && (
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                    {event.summary}
                  </p>
                )}
                <p className="mt-1 text-[10px] font-medium text-zinc-600">{event.companyName}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
