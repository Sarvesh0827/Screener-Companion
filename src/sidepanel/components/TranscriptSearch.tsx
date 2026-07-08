import { useEffect, useMemo, useState } from 'react';
import { getCompanyKey } from '../../events/companyKey';
import type { CompanyFinancials } from '../../parser/types';
import { useComparisonStore } from '../store/comparisonStore';
import { useTranscriptStore } from '../store/transcriptStore';
import { ResearchEmptyState } from './ResearchEmptyState';
import { isTranscriptTextExtracted } from '../../events/transcripts';
import { extractTranscriptTextForDocuments } from '../utils/transcriptExtraction';

export function TranscriptSearch() {
  const { companyA, companyB } = useComparisonStore();
  const {
    documents,
    isLoading,
    error,
    loadTranscriptsForCompanyKeys,
    clearLoadedTranscripts,
    importTranscriptDocumentsForCompanyKeys,
    search,
  } = useTranscriptStore();
  const [query, setQuery] = useState('');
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
      clearLoadedTranscripts();
      return;
    }
    loadTranscriptsForCompanyKeys(companyKeys);
  }, [clearLoadedTranscripts, loadTranscriptsForCompanyKeys, selectedFinancials]);

  const results = query.trim() ? search(query) : [];
  const companyKeys = selectedFinancials.map((financials) => getCompanyKey(financials));
  const textReadyCount = documents.filter(isTranscriptTextExtracted).length;

  const handleExtractText = async () => {
    if (documents.length === 0 || extracting) return;

    setExtracting(true);
    setExtractFailures([]);
    setExtractStatus('Starting transcript PDF extraction...');
    try {
      const result = await extractTranscriptTextForDocuments(documents, setExtractStatus);
      if (result.updated.length > 0) {
        await importTranscriptDocumentsForCompanyKeys(result.updated, companyKeys);
      }
      setExtractFailures(result.failed);
      const firstFailure = result.failed[0]?.reason;
      setExtractStatus(
        `Extracted ${result.updated.length} transcript${result.updated.length === 1 ? '' : 's'}${result.failed.length ? ` · ${result.failed.length} failed${firstFailure ? `: ${firstFailure}` : ''}` : ''}.`
      );
    } catch (err) {
      setExtractStatus(err instanceof Error ? err.message : 'Could not extract transcript text.');
    } finally {
      setExtracting(false);
    }
  };

  if (!companyA) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-center">
        <p className="text-sm font-semibold text-zinc-500">Select a company to search transcripts.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Concall Transcript Search</h3>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
              {isLoading ? 'Loading saved transcripts.' : `${documents.length} transcripts · ${textReadyCount} text-ready.`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExtractText}
              disabled={extracting || documents.length === 0 || textReadyCount === documents.length}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-[10px] font-bold uppercase text-zinc-400 transition-colors hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {extracting ? 'Extracting' : 'Extract Text'}
            </button>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search margin, capex, demand..."
              className="w-64 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-200 placeholder-zinc-600 outline-none focus:border-emerald-800"
            />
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
                {extractFailures.length - 5} more transcript{extractFailures.length - 5 === 1 ? '' : 's'} failed.
              </p>
            )}
          </div>
        )}
      </div>

      {documents.length === 0 ? (
        <ResearchEmptyState
          title="No transcripts indexed yet."
          detail="Open this dashboard on a Screener company page with concall transcript links, or import extracted transcript JSON from Settings."
        />
      ) : !query.trim() ? (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/40">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-900/70 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="p-3 font-bold">Period</th>
                <th className="p-3 font-bold">Title</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 text-right font-bold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-850">
              {documents.map((document) => {
                const hasExtractedText = isTranscriptTextExtracted(document);
                return (
                  <tr key={document.id} className="hover:bg-zinc-900/40">
                    <td className="p-3 font-mono text-[11px] text-zinc-400">{document.quarter}</td>
                    <td className="p-3">
                      <p className="font-semibold text-zinc-200">{document.title}</p>
                      <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                        {document.date.slice(0, 10)}
                      </p>
                    </td>
                    <td className="p-3">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        hasExtractedText
                          ? 'border-emerald-800/70 bg-emerald-950/30 text-emerald-300'
                          : 'border-amber-800/70 bg-amber-950/30 text-amber-300'
                      }`}>
                        {hasExtractedText ? 'text indexed' : 'link indexed'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <a
                        href={document.pdfUrl || document.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold uppercase text-emerald-400 hover:text-emerald-300"
                      >
                        Open PDF
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-zinc-850 p-3 text-[11px] font-medium text-zinc-500">
            Search works best after full transcript text is imported. Link-only rows can still be opened and are searchable by company, period, and title.
          </p>
        </div>
      ) : results.length === 0 ? (
        <ResearchEmptyState
          title="No transcript matches found."
          detail="The transcripts are loaded, but this keyword was not found in the indexed text."
        />
      ) : (
        <div className="space-y-3">
          {results.map((result) => (
            <div key={`${result.transcriptId}-${result.matchStart}`} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-zinc-100">{result.title}</p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                    {result.companyName} · {result.quarter} · {result.date.slice(0, 10)}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">{result.snippet}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
