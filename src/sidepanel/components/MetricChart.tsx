import { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, LineSeries } from 'lightweight-charts';
import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';
import { METRIC_KEY_MAP } from '../../parser/selectors';

function periodToDateString(p: string): string {
  const parts = p.split(' ');
  if (parts.length === 2) {
    const year = parts[1];
    const month = parts[0].toLowerCase();
    const monthsMap: Record<string, string> = {
      jan: '01-31', feb: '02-28', mar: '03-31', apr: '04-30',
      may: '05-31', jun: '06-30', jul: '07-31', aug: '08-31',
      sep: '09-30', oct: '10-31', nov: '11-30', dec: '12-31'
    };
    return `${year}-${monthsMap[month] || '01-01'}`;
  }
  if (p === 'TTM') return new Date().toISOString().split('T')[0];
  return '2020-01-01';
}

export function MetricChart() {
  const { companyA, companyB, dateRange } = useComparisonStore();
  const { periodType } = useSettingsStore();

  const [activeCompany, setActiveCompany] = useState<'A' | 'B'>('A');
  const [selectedMetric, setSelectedMetric] = useState<string>('sales');

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null);

  const entry = activeCompany === 'A' ? companyA : companyB;
  const financials = entry ? (periodType === 'quarterly' ? entry.quarterly : entry.annual) : null;
  const metric = financials?.metrics.find(m => m.key === selectedMetric);

  useEffect(() => {
    if (!chartContainerRef.current || !financials || !metric) return;

    // Build data points
    let dataPoints = financials.periods.map((period, idx) => {
      const val = metric.values[idx];
      return { time: periodToDateString(period) as `${number}-${number}-${number}`, value: val ?? 0, _period: period };
    }).filter(d => d.value !== 0);

    dataPoints.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

    if (dateRange) {
      const [start, end] = dateRange;
      const s = new Date(periodToDateString(start)).getTime();
      const e = new Date(periodToDateString(end)).getTime();
      dataPoints = dataPoints.filter(d => {
        const t = new Date(d.time).getTime();
        return t >= s && t <= e;
      });
    }

    if (dataPoints.length === 0) return;

    // Remove previous chart
    if (chartRef.current) { chartRef.current.remove(); chartRef.current = null; }

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#9ca3af',
      },
      grid: {
        vertLines: { color: '#1f2937' },
        horzLines: { color: '#1f2937' },
      },
      width: chartContainerRef.current.clientWidth || 340,
      height: 240,
    });

    const series = chart.addSeries(LineSeries, {
      color: '#22c55e',
      lineWidth: 2,
      priceLineVisible: false,
    });

    series.setData(dataPoints);
    chart.timeScale().fitContent();

    chartRef.current = chart;

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
    };
  }, [financials?.scrapedAt, metric?.key, dateRange]);

  if (!companyA) {
    return (
      <div className="text-center py-12 text-gray-400">
        <p className="text-sm">Select a company first.</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-900/60 p-4 rounded-lg border border-gray-800 flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2">
        <select
          value={activeCompany}
          onChange={(e) => setActiveCompany(e.target.value as 'A' | 'B')}
          disabled={!companyB}
          className="bg-gray-800 border border-gray-700 rounded px-2.5 py-1 text-xs text-white disabled:opacity-50"
        >
          <option value="A">Company A ({companyA.quarterly.companyName})</option>
          {companyB && <option value="B">Company B ({companyB.quarterly.companyName})</option>}
        </select>

        <select
          value={selectedMetric}
          onChange={(e) => setSelectedMetric(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded px-2.5 py-1 text-xs text-white"
        >
          {Object.values(METRIC_KEY_MAP).map(m => (
            <option key={m.key} value={m.key}>{m.key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
          ))}
        </select>
      </div>

      <div className="relative w-full" ref={chartContainerRef} />
    </div>
  );
}
