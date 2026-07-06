import { useComparisonStore } from '../store/comparisonStore';

export function CompanySelector() {
  const {
    companyA,
    companyB,
    savedCompanies,
    setCompanyA,
    setCompanyB,
  } = useComparisonStore();

  return (
    <div className="grid grid-cols-2 gap-3">
      {/* Company A */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
          Company A <span className="text-emerald-500">(Primary)</span>
        </label>
        <select
          value={companyA?.screenerUrl || ''}
          onChange={(e) => {
            const selected = savedCompanies.find(c => c.screenerUrl === e.target.value) || null;
            setCompanyA(selected);
          }}
          className="w-full bg-zinc-950 border border-zinc-800 hover:border-zinc-600 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-700 transition-colors cursor-pointer"
        >
          <option value="">Select Company A…</option>
          {savedCompanies.map((c) => (
            <option key={c.screenerUrl} value={c.screenerUrl}>
              {c.quarterly.companyName}
            </option>
          ))}
        </select>
        {companyA && (
          <div className="flex items-center gap-1.5 px-1 flex-wrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-mono text-zinc-400">
              {companyA.quarterly.nseSymbol || companyA.quarterly.bseCode || '—'}
            </span>
            <span className="text-zinc-700">·</span>
            <span className="text-[10px] text-zinc-500">
              {companyA.quarterly.isConsolidated ? 'Consolidated' : 'Standalone'}
            </span>
            {companyA.quarterly.topRatios?.['Current Price'] && (
              <>
                <span className="text-zinc-700">·</span>
                <span className="text-[10px] font-bold text-emerald-400">
                  {companyA.quarterly.topRatios['Current Price']}
                </span>
              </>
            )}
            {companyA.quarterly.topRatios?.['Stock P/E'] && (
              <>
                <span className="text-zinc-700">·</span>
                <span className="text-[10px] text-zinc-500">
                  P/E: <span className="font-semibold text-zinc-300">{companyA.quarterly.topRatios['Stock P/E']}</span>
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Company B */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
          Company B <span className="text-blue-400">(Compare)</span>
        </label>
        <select
          value={companyB?.screenerUrl || ''}
          onChange={(e) => {
            const selected = savedCompanies.find(c => c.screenerUrl === e.target.value) || null;
            setCompanyB(selected);
          }}
          className="w-full bg-zinc-950 border border-zinc-800 hover:border-zinc-600 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-blue-700 transition-colors cursor-pointer"
        >
          <option value="">Select Company B…</option>
          {savedCompanies
            .filter((c) => c.screenerUrl !== companyA?.screenerUrl)
            .map((c) => (
              <option key={c.screenerUrl} value={c.screenerUrl}>
                {c.quarterly.companyName}
              </option>
            ))}
        </select>
        {companyB && (
          <div className="flex items-center gap-1.5 px-1 flex-wrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            <span className="text-[10px] font-mono text-zinc-400">
              {companyB.quarterly.nseSymbol || companyB.quarterly.bseCode || '—'}
            </span>
            <span className="text-zinc-700">·</span>
            <span className="text-[10px] text-zinc-500">
              {companyB.quarterly.isConsolidated ? 'Consolidated' : 'Standalone'}
            </span>
            {companyB.quarterly.topRatios?.['Current Price'] && (
              <>
                <span className="text-zinc-700">·</span>
                <span className="text-[10px] font-bold text-blue-400">
                  {companyB.quarterly.topRatios['Current Price']}
                </span>
              </>
            )}
            {companyB.quarterly.topRatios?.['Stock P/E'] && (
              <>
                <span className="text-zinc-700">·</span>
                <span className="text-[10px] text-zinc-500">
                  P/E: <span className="font-semibold text-zinc-300">{companyB.quarterly.topRatios['Stock P/E']}</span>
                </span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
