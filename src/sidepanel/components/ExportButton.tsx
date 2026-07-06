import { useState } from 'react';
import { useComparisonStore } from '../store/comparisonStore';
import { exportComparisonState, importComparisonState } from '../utils/export';

export function ExportButton() {
  const {
    companyA,
    companyB,
    selectedMetrics,
    normalizeMode,
    importCompany,
    setCompanyA,
    setCompanyB,
    setSelectedMetrics,
    setNormalizeMode
  } = useComparisonStore();

  const [shareString, setShareString] = useState('');
  const [importString, setImportString] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState(false);

  const handleGenerateShareCode = () => {
    // Pack the complete comparison workspace including the company financials
    const payload = {
      companyA,
      companyB,
      selectedMetrics,
      normalizeMode
    };
    const code = exportComparisonState(payload);
    setShareString(code);
    setShowShareModal(true);
  };

  const handleImportCode = async () => {
    setImportError('');
    setImportSuccess(false);

    const decoded = importComparisonState(importString);
    if (!decoded) {
      setImportError('Invalid or corrupted share code.');
      return;
    }

    try {
      const {
        companyA: impA,
        companyB: impB,
        selectedMetrics: impMetrics,
        normalizeMode: impNormalize
      } = decoded;

      // Save and import Company A
      if (impA?.quarterly) {
        await importCompany(impA.quarterly, impA.annual);
        setCompanyA(impA);
      }

      // Save and import Company B
      if (impB?.quarterly) {
        await importCompany(impB.quarterly, impB.annual);
        setCompanyB(impB);
      }

      if (impMetrics) {
        setSelectedMetrics(impMetrics);
      }

      if (impNormalize !== undefined) {
        setNormalizeMode(impNormalize);
      }

      setImportString('');
      setImportSuccess(true);
      setTimeout(() => setImportSuccess(false), 3000);
    } catch (err) {
      setImportError('Failed to parse or save imported company data.');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex">
        <button
          onClick={handleGenerateShareCode}
          disabled={!companyA}
          className="w-full bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 font-semibold py-2 px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-zinc-750"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 10.742l4.684-2.342m0 5.2l-4.684-2.342M19 12a3 3 0 11-6 0 3 3 0 016 0zM6 19a3 3 0 11-6 0 3 3 0 016 0zm0-14a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          Generate Share Code
        </button>
      </div>

      {/* Share Modal Output */}
      {showShareModal && (
        <div className="bg-zinc-900/80 border border-zinc-800 p-3 rounded-xl flex flex-col gap-2 shadow-inner">
          <div className="flex justify-between items-center">
            <span className="text-[10px] uppercase font-bold text-zinc-500">Copy Share Code</span>
            <button
              onClick={() => setShowShareModal(false)}
              className="text-zinc-400 hover:text-white text-xs cursor-pointer"
            >
              Close
            </button>
          </div>
          <textarea
            readOnly
            value={shareString}
            onClick={(e) => (e.target as HTMLTextAreaElement).select()}
            className="w-full bg-zinc-950 border border-zinc-850 rounded-lg p-2 text-[10px] font-mono text-emerald-400 h-20 resize-none focus:outline-none"
          />
          <span className="text-[9px] text-zinc-500">
            Click inside the box to auto-select, copy, and send this workspace code to another user.
          </span>
        </div>
      )}

      {/* Import Config Form */}
      <div className="bg-zinc-900/30 border border-zinc-800/80 p-3 rounded-xl flex flex-col gap-2">
        <h4 className="text-[10px] uppercase font-bold text-zinc-500">Import Share Code</h4>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Paste comparison workspace code here…"
            value={importString}
            onChange={(e) => setImportString(e.target.value)}
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-700"
          />
          <button
            onClick={handleImportCode}
            disabled={!importString}
            className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer transition-colors"
          >
            Import
          </button>
        </div>
        {importError && (
          <span className="text-[10px] text-rose-400 font-semibold">{importError}</span>
        )}
        {importSuccess && (
          <span className="text-[10px] text-emerald-400 font-semibold">✓ Workspace imported successfully!</span>
        )}
      </div>
    </div>
  );
}
