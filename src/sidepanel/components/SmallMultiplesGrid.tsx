import { useState } from 'react';
import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';
import { Sparkline } from './Sparkline';

export function SmallMultiplesGrid() {
  const { companyA, companyB } = useComparisonStore();
  const { periodType } = useSettingsStore();

  const [activeCompany, setActiveCompany] = useState<'A' | 'B'>('A');

  const entry = activeCompany === 'A' ? companyA : companyB;
  const financials = entry ? (periodType === 'quarterly' ? entry.quarterly : entry.annual) : null;

  if (!companyA) {
    return (
      <div className="text-center py-12 text-gray-400">
        <p className="text-sm">Select a company first.</p>
      </div>
    );
  }

  const metrics = financials?.metrics || [];

  return (
    <div className="flex flex-col gap-4">
      {/* Selector Header */}
      <div className="flex justify-between items-center">
        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Small Multiples Sparklines
        </h4>
        <select
          value={activeCompany}
          onChange={(e) => setActiveCompany(e.target.value as 'A' | 'B')}
          disabled={!companyB}
          className="bg-gray-800 border border-gray-700 rounded px-2.5 py-1 text-xs text-white disabled:opacity-50"
        >
          <option value="A">Company A ({companyA.quarterly.companyName})</option>
          {companyB && <option value="B">Company B ({companyB.quarterly.companyName})</option>}
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 gap-3">
        {metrics.map(metric => {
          const values = metric.values;
          const latestVal = values[values.length - 1];
          const formattedVal = latestVal !== null
            ? latestVal.toLocaleString('en-IN', { maximumFractionDigits: 1 })
            : '-';

          return (
            <div key={metric.key} className="bg-gray-900/60 border border-gray-800 p-3 rounded-lg flex flex-col gap-2">
              <div className="flex justify-between items-start gap-1">
                <span className="text-[10px] font-medium text-gray-400 uppercase truncate">
                  {metric.label}
                </span>
                <span className="text-xs font-bold text-white whitespace-nowrap">
                  {formattedVal}{metric.unit === 'percent' ? '%' : ''}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-center">
                <Sparkline values={values} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
