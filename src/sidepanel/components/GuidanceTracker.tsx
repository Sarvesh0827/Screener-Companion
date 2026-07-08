import { useEffect, useMemo, useState } from 'react';
import { getCompanyKey } from '../../events/companyKey';
import { extractGuidanceItems, type GuidanceTopic } from '../../events/guidance';
import { isTranscriptTextExtracted } from '../../events/transcripts';
import type { CompanyFinancials } from '../../parser/types';
import { useComparisonStore } from '../store/comparisonStore';
import { useTranscriptStore } from '../store/transcriptStore';
import { ResearchEmptyState } from './ResearchEmptyState';
import { extractTranscriptTextForDocuments } from '../utils/transcriptExtraction';

const TOPICS: ('all' | GuidanceTopic)[] = ['all', 'revenue', 'margin', 'capex', 'debt', 'demand', 'other'];

const TOPIC_CLASS: Record<GuidanceTopic, string> = {
  revenue: 'border-emerald-800/70 bg-emerald-950/30 text-emerald-300',
  margin: 'border-blue-800/70 bg-blue-950/30 text-blue-300',
  capex: 'border-amber-800/70 bg-amber-950/30 text-amber-300',
  debt: 'border-rose-800/70 bg-rose-950/30 text-rose-300',
  demand: 'border-purple-800/70 bg-purple-950/30 text-purple-300',
  other: 'border-zinc-700 bg-zinc-900/50 text-zinc-400',
};

export function GuidanceTracker() {
  const { companyA, companyB } = useComparisonStore();
  const {
    documents,
    isLoading,
    error,
    loadTranscriptsForCompanyKeys,
    clearLoadedTranscripts,
    importTranscriptDocumentsForCompanyKeys,
  } = useTranscriptStore();
  const [topic, setTopic] = useState<'all' | GuidanceTopic>('all');
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState('');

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

  const textReadyDocuments = useMemo(() => documents.filter(isTranscriptTextExtracted), [documents]);
  const guidanceItems = useMemo(() => extractGuidanceItems(textReadyDocuments), [textReadyDocuments]);
  const visibleItems = topic === 'all'
    ? guidanceItems
    : guidanceItems.filter((item) => item.topic === topic);
  const companyKeys = selectedFinancials.map((financials) => getCompanyKey(financials));
  const needsExtraction = documents.length > 0 && textReadyDocuments.length < documents.length;

  const handleExtractText = async () => {
    if (documents.length === 0 || extracting) return;

    setExtracting(true);
    setExtractStatus('Starting transcript PDF extraction...');
    try {
      const result = await extractTranscriptTextForDocuments(documents, setExtractStatus);
      if (result.updated.length > 0) {
        await importTranscriptDocumentsForCompanyKeys(result.updated, companyKeys);
      }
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
        <p className="text-sm font-semibold text-zinc-500">Select a company to track guidance.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Guidance Tracker</h3>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
              {isLoading
                ? 'Scanning saved transcripts.'
                : `${visibleItems.length} guidance items · ${textReadyDocuments.length}/${documents.length} transcripts text-ready.`}
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={handleExtractText}
              disabled={extracting || !needsExtraction}
              className={`rounded-lg border px-3 py-1.5 text-[10px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                needsExtraction
                  ? 'border-emerald-700 bg-emerald-700 text-white shadow-lg shadow-emerald-950/30 hover:bg-emerald-600'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {extracting ? 'Extracting' : 'Extract Text'}
            </button>
            <div className="flex flex-wrap justify-end gap-1">
              {TOPICS.map((nextTopic) => (
                <button
                  key={nextTopic}
                  onClick={() => setTopic(nextTopic)}
                  className={`rounded-md border px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                    topic === nextTopic
                      ? 'border-emerald-700 bg-emerald-800 text-white'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {nextTopic}
                </button>
              ))}
            </div>
          </div>
        </div>
        {error && <p className="mt-2 text-[11px] font-semibold text-amber-400">{error}</p>}
        {extractStatus && <p className="mt-2 text-[11px] font-semibold text-zinc-500">{extractStatus}</p>}
      </div>

      {visibleItems.length === 0 ? (
        documents.length > 0 && textReadyDocuments.length === 0 ? (
          <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/40">
            <div className="border-b border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-sm font-bold text-zinc-100">Transcript PDFs ready for extraction</p>
              <p className="mt-1 text-xs font-medium leading-relaxed text-zinc-500">
                These links were found on the Screener page. Click Extract Text to read the PDFs locally; Guidance will scan them after extraction.
              </p>
            </div>
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-zinc-800 bg-zinc-900/70 text-[10px] uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="p-3 font-bold">Period</th>
                  <th className="p-3 font-bold">Transcript</th>
                  <th className="p-3 font-bold">Status</th>
                  <th className="p-3 text-right font-bold">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-850">
                {documents.map((document) => (
                  <tr key={document.id} className="hover:bg-zinc-900/40">
                    <td className="p-3 font-mono text-[11px] text-zinc-400">{document.quarter}</td>
                    <td className="p-3">
                      <p className="font-semibold text-zinc-200">{document.title}</p>
                      <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                        {document.date.slice(0, 10)}
                      </p>
                    </td>
                    <td className="p-3">
                      <span className="rounded-full border border-amber-800/70 bg-amber-950/30 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                        needs text
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <a
                        href={document.pdfUrl || document.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold uppercase text-emerald-400 hover:text-emerald-300"
                      >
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
            title={documents.length === 0 ? 'No transcripts available for guidance tracking.' : 'No guidance sentences found yet.'}
            detail={documents.length === 0
              ? 'Open this dashboard on a Screener page with concall links, or import extracted transcript JSON from Settings.'
              : 'The rule-based scanner did not find guidance-style language for the selected topic.'}
          />
        )
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => (
            <div key={item.id} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-4">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-zinc-100">{item.companyName}</p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                    {item.quarter} · {item.date.slice(0, 10)} · Confidence {(item.confidence * 100).toFixed(0)}%
                  </p>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${TOPIC_CLASS[item.topic]}`}>
                  {item.topic}
                </span>
              </div>
              <p className="text-xs font-semibold leading-relaxed text-zinc-300">{item.sentence}</p>
              {item.surroundingText && item.surroundingText !== item.sentence && (
                <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">{item.surroundingText}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
