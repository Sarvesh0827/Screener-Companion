import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';

export function WaterfallChart() {
  const { companyA, companyB } = useComparisonStore();
  const { periodType } = useSettingsStore();

  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeCompany, setActiveCompany] = useState<'A' | 'B'>('A');

  const entry = activeCompany === 'A' ? companyA : companyB;
  const financials = entry ? (periodType === 'quarterly' ? entry.quarterly : entry.annual) : null;
  const periods = financials?.periods || [];

  const [selectedPeriod, setSelectedPeriod] = useState<string>('');

  // Set default period
  useEffect(() => {
    if (periods.length > 0 && !selectedPeriod) {
      setSelectedPeriod(periods[periods.length - 1]);
    }
  }, [periods, selectedPeriod]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || !financials || !selectedPeriod) return;

    d3.select(svgRef.current).selectAll('*').remove();

    const periodIdx = financials.periods.indexOf(selectedPeriod);
    if (periodIdx === -1) return;

    // Helper to get metric value at active period
    const getVal = (key: string) => {
      const metric = financials.metrics.find(m => m.key === key);
      return metric ? (metric.values[periodIdx] ?? 0) : 0;
    };

    const sales = getVal('sales');
    const expenses = getVal('expenses');
    const op = getVal('operating_profit');
    const otherIncome = getVal('other_income');
    const interest = getVal('interest');
    const dep = getVal('depreciation');
    const pbt = getVal('profit_before_tax');
    const taxPercent = getVal('tax_percent');
    const netProfit = getVal('net_profit');

    // Compute absolute tax amount in Crores
    const taxAmount = pbt * (taxPercent / 100);

    // Construct waterfall steps
    // Each step: { label, start, end, type: 'total' | 'positive' | 'negative' }
    interface WaterfallStep {
      label: string;
      start: number;
      end: number;
      type: 'total' | 'positive' | 'negative';
      value: number;
    }

    const steps: WaterfallStep[] = [
      { label: 'Sales', start: 0, end: sales, type: 'total', value: sales },
      { label: 'Expenses', start: sales, end: sales - expenses, type: 'negative', value: -expenses },
      { label: 'OP', start: 0, end: op, type: 'total', value: op },
      { label: 'Other Inc', start: op, end: op + otherIncome, type: 'positive', value: otherIncome },
      { label: 'Interest', start: op + otherIncome, end: op + otherIncome - interest, type: 'negative', value: -interest },
      { label: 'Depr', start: op + otherIncome - interest, end: op + otherIncome - interest - dep, type: 'negative', value: -dep },
      { label: 'PBT', start: 0, end: pbt, type: 'total', value: pbt },
      { label: 'Tax', start: pbt, end: pbt - taxAmount, type: 'negative', value: -taxAmount },
      { label: 'Net Profit', start: 0, end: netProfit, type: 'total', value: netProfit }
    ];

    const width = containerRef.current.clientWidth || 360;
    const height = 260;
    const margin = { top: 20, right: 15, bottom: 40, left: 45 };

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    // Compute scales
    const maxVal = d3.max(steps, d => Math.max(d.start, d.end)) || 100;
    const minVal = d3.min(steps, d => Math.min(d.start, d.end)) || 0;

    const xScale = d3.scaleBand()
      .domain(steps.map(d => d.label))
      .range([margin.left, width - margin.right])
      .padding(0.25);

    const yScale = d3.scaleLinear()
      .domain([minVal < 0 ? minVal * 1.1 : 0, maxVal * 1.1])
      .range([height - margin.bottom, margin.top]);

    // X Axis
    svg.append('g')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .call(d3.axisBottom(xScale))
      .selectAll('text')
      .attr('fill', '#9ca3af')
      .attr('font-size', '9px');

    // Y Axis
    svg.append('g')
      .attr('transform', `translate(${margin.left}, 0)`)
      .call(d3.axisLeft(yScale).ticks(5))
      .selectAll('text')
      .attr('fill', '#9ca3af')
      .attr('font-size', '10px');

    // Draw bars
    svg.selectAll('.bar')
      .data(steps)
      .enter()
      .append('rect')
      .attr('x', d => xScale(d.label)!)
      .attr('y', d => yScale(Math.max(d.start, d.end)))
      .attr('width', xScale.bandwidth())
      .attr('height', d => Math.abs(yScale(d.start) - yScale(d.end)))
      .attr('rx', 3)
      .attr('fill', d => {
        if (d.type === 'total') return '#3b82f6'; // neutral total
        return d.type === 'positive' ? '#22c55e' : '#ef4444'; // green positive, red negative
      });

    // Draw connecting lines between bars
    for (let i = 0; i < steps.length - 1; i++) {
      const current = steps[i];
      const next = steps[i + 1];
      const startX = xScale(current.label)! + xScale.bandwidth();
      const endX = xScale(next.label)!;
      const y = yScale(current.end);

      svg.append('line')
        .attr('x1', startX)
        .attr('x2', endX)
        .attr('y1', y)
        .attr('y2', y)
        .attr('stroke', '#4b5563')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '2,2');
    }

  }, [financials, selectedPeriod]);

  if (!companyA) {
    return (
      <div className="text-center py-12 text-gray-400">
        <p className="text-sm">Select a company first.</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-900/60 p-4 rounded-lg border border-gray-800 flex flex-col gap-4" ref={containerRef}>
      {/* Selector Headers */}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={activeCompany}
          onChange={(e) => {
            setActiveCompany(e.target.value as 'A' | 'B');
            setSelectedPeriod(''); // Reset period
          }}
          disabled={!companyB}
          className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white disabled:opacity-50"
        >
          <option value="A">Company A ({companyA.quarterly.companyName})</option>
          {companyB && <option value="B">Company B ({companyB.quarterly.companyName})</option>}
        </select>

        <select
          value={selectedPeriod}
          onChange={(e) => setSelectedPeriod(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white"
        >
          <option value="">Select Period...</option>
          {periods.map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {/* Waterfall Chart Canvas */}
      <div className="relative">
        <svg ref={svgRef} className="mx-auto" />
      </div>
    </div>
  );
}
