import { useEffect, useMemo, useState } from 'react';
import { getCompanyKey } from '../../events/companyKey';
import { groupSegmentsByPeriod } from '../../events/segments';
import { parseScreenerSegmentSourcesFromDocument, type SegmentSourceDocument } from '../../events/sources/screenerSegmentSources';
import type { CompanyFinancials } from '../../parser/types';
import { useComparisonStore } from '../store/comparisonStore';
import { useSegmentStore } from '../store/segmentStore';
import { ResearchEmptyState } from './ResearchEmptyState';
import { extractSegmentRevenueFromSources } from '../utils/segmentExtraction';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#a855f7', '#ef4444', '#14b8a6', '#64748b'];

function buildSegmentExtractionMessage(pointCount: number, failed: { reason: string }[]) {
  if (pointCount > 0) {
    return `Extracted ${pointCount} segment point${pointCount === 1 ? '' : 's'}${failed.length ? ` · ${failed.length} source${failed.length === 1 ? '' : 's'} skipped.` : '.'}`;
  }

  if (failed.length === 0) {
    return 'No chartable segment revenue found in the selected public PDFs.';
  }

  const uniqueReasons = Array.from(new Set(failed.map((failure) => failure.reason)));
  if (uniqueReasons.length === 1) {
    return `No chartable segment revenue found · ${failed.length} source${failed.length === 1 ? '' : 's'} checked: ${uniqueReasons[0]}`;
  }

  return `No chartable segment revenue found · ${failed.length} source${failed.length === 1 ? '' : 's'} checked.`;
}

export function SegmentRevenue() {
  const { companyA, companyB } = useComparisonStore();
  const { points, isLoading, error, loadSegmentsForCompanyKeys, importSegmentPoints, clearLoadedSegments } = useSegmentStore();
  const [sources, setSources] = useState<SegmentSourceDocument[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState('');
  const [extractFailures, setExtractFailures] = useState<{ title: string; reason: string }[]>([]);

  const selectedFinancials = useMemo(() => [
    companyA?.quarterly ?? null,
    companyB?.quarterly ?? null,
  ].filter((item): item is CompanyFinancials => item !== null), [companyA, companyB]);

  useEffect(() => {
    const companyKeys = selectedFinancials.map((financials) => getCompanyKey(financials));
    if (companyKeys.length === 0) {
      clearLoadedSegments();
      return;
    }
    loadSegmentsForCompanyKeys(companyKeys);
  }, [clearLoadedSegments, loadSegmentsForCompanyKeys, selectedFinancials]);

  useEffect(() => {
    const primaryFinancials = companyA?.quarterly ?? null;
    if (!primaryFinancials || typeof document === 'undefined') {
      setSources([]);
      return;
    }

    try {
      setSources(parseScreenerSegmentSourcesFromDocument(document, primaryFinancials));
    } catch (err) {
      console.warn('[Screener Companion] Segment source discovery skipped:', err);
      setSources([]);
    }
  }, [companyA?.quarterly]);

  const groupedPeriods = groupSegmentsByPeriod(points);
  const segmentNames = Array.from(new Set(points.map((point) => point.segmentName))).sort();
  const colorBySegment = new Map(segmentNames.map((segment, index) => [segment, COLORS[index % COLORS.length]]));
  const primaryFinancials = companyA?.quarterly ?? null;

  const handleExtractSegments = async () => {
    if (!primaryFinancials || sources.length === 0 || extracting) return;

    setExtracting(true);
    setExtractFailures([]);
    setExtractStatus('Starting segment PDF extraction...');
    try {
      const result = await extractSegmentRevenueFromSources(sources, primaryFinancials, setExtractStatus);
      if (result.points.length > 0) {
        await importSegmentPoints(result.points);
      }
      setExtractFailures(result.failed);
      setExtractStatus(buildSegmentExtractionMessage(result.points.length, result.failed));
    } catch (err) {
      setExtractStatus(err instanceof Error ? err.message : 'Could not extract segment revenue.');
    } finally {
      setExtracting(false);
    }
  };

  if (!companyA) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-center">
        <p className="text-sm font-semibold text-zinc-500">Select a company to view segment revenue.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Segment Revenue</h3>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
              {isLoading ? 'Loading saved segment data.' : `${groupedPeriods.length} periods saved · ${sources.length} candidate public PDF${sources.length === 1 ? '' : 's'} found.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              onClick={handleExtractSegments}
              disabled={extracting || sources.length === 0}
              className={`rounded-lg border px-3 py-1.5 text-[10px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                sources.length > 0
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-lg shadow-emerald-950/30 hover:bg-emerald-600'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {extracting ? 'Extracting' : 'Extract Segments'}
            </button>
            {segmentNames.slice(0, 6).map((segment) => (
              <span key={segment} className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorBySegment.get(segment) }} />
                {segment}
              </span>
            ))}
          </div>
        </div>
        {error && <p className="mt-2 text-[11px] font-semibold text-amber-400">{error}</p>}
        {extractStatus && <p className="mt-2 text-[11px] font-semibold text-zinc-500">{extractStatus}</p>}
        {extractFailures.length > 0 && (
          <div className="mt-2 space-y-1 border-t border-zinc-800 pt-2">
            {extractFailures.slice(0, 5).map((failure) => (
              <p key={`${failure.title}:${failure.reason}`} className="text-[10px] font-medium text-zinc-500">
                <span className="font-bold text-zinc-400">{failure.title}</span>: {failure.reason}
              </p>
            ))}
            {extractFailures.length > 5 && (
              <p className="text-[10px] font-medium text-zinc-600">
                {extractFailures.length - 5} more source{extractFailures.length - 5 === 1 ? '' : 's'} checked with no chartable segment table.
              </p>
            )}
          </div>
        )}
      </div>

      {groupedPeriods.length === 0 ? (
        sources.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/40">
            <div className="border-b border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-sm font-bold text-zinc-100">
                {extractFailures.length > 0 ? 'No chartable segment revenue found yet' : 'Candidate segment source PDFs found'}
              </p>
              <p className="mt-1 text-xs font-medium leading-relaxed text-zinc-500">
                {extractFailures.length > 0
                  ? 'The extension checked these public PDFs but could not find a clean segment-wise revenue table. Some companies disclose business lines or subsidiary structures without disclosing chartable segment revenue.'
                  : 'These public presentation/report links were found on the company page. Click Extract Segments to parse chartable segment revenue only where a recognizable table is present.'}
              </p>
            </div>
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-zinc-800 bg-zinc-900/70 text-[10px] uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="p-3 font-bold">Date</th>
                  <th className="p-3 font-bold">Source</th>
                  <th className="p-3 font-bold">Type</th>
                  <th className="p-3 text-right font-bold">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-850">
                {sources.slice(0, 12).map((source) => (
                  <tr key={source.url} className="hover:bg-zinc-900/40">
                    <td className="p-3 font-mono text-[11px] text-zinc-400">{source.date.slice(0, 10)}</td>
                    <td className="p-3 font-semibold text-zinc-200">{source.title}</td>
                    <td className="p-3 text-[10px] font-bold uppercase text-zinc-500">{source.source.replace(/_/g, ' ')}</td>
                    <td className="p-3 text-right">
                      <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-bold uppercase text-emerald-400 hover:text-emerald-300">
                        Open
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ResearchEmptyState
            title="No segment revenue sources found yet."
            detail="This page does not expose open segment source PDFs in a recognizable place. Import a research payload with a segments array, or try a company with investor presentation links."
          />
        )
      ) : (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
          <div className="space-y-4">
            {groupedPeriods.map((period) => (
              <div key={period.period} className="grid grid-cols-[72px_1fr] gap-3">
                <div>
                  <p className="text-[11px] font-bold text-zinc-300">{period.period}</p>
                  <p className="text-[9px] text-zinc-600">₹{period.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })} cr</p>
                </div>
                <div>
                  <div className="flex h-6 overflow-hidden rounded-full border border-zinc-800 bg-zinc-900">
                    {period.points.map((point) => {
                      const width = period.totalRevenue > 0 && point.revenue !== null
                        ? (point.revenue / period.totalRevenue) * 100
                        : 0;
                      return (
                        <div
                          key={point.id}
                          title={`${point.segmentName}: ₹${point.revenue?.toLocaleString('en-IN') ?? '-'} cr`}
                          style={{ width: `${width}%`, backgroundColor: colorBySegment.get(point.segmentName) }}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {period.points.map((point) => (
                      <div key={point.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-850 bg-zinc-900/50 px-2 py-1.5">
                        <span className="truncate text-[10px] font-semibold text-zinc-400">{point.segmentName}</span>
                        <span className="shrink-0 text-[10px] font-mono font-bold text-zinc-200">
                          ₹{point.revenue?.toLocaleString('en-IN', { maximumFractionDigits: 0 }) ?? '-'} cr
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
