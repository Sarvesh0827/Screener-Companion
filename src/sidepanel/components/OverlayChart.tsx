import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useComparisonStore } from '../store/comparisonStore';
import { useSettingsStore } from '../store/settingsStore';
import { useTimelineEventStore } from '../store/timelineEventStore';
import { CANONICAL_METRICS } from '../../parser/selectors';
import { getCompanyKey } from '../../events/companyKey';
import { deriveRedFlagEvents } from '../../events/redFlags';
import type { CompanyEvent } from '../../events/types';
import { EventTimeline } from './EventTimeline';

function parsePeriod(p: string): number {
  if (p === 'TTM') return Infinity;
  const parts = p.split(' ');
  if (parts.length === 2) {
    const months: Record<string, number> = {
      jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
      jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
    };
    const month = months[parts[0].toLowerCase()] || 0;
    const year = parseInt(parts[1]) || 0;
    return year * 100 + month;
  }
  return 0;
}

interface SeriesPoint {
  period: string;
  value: number;
  normalizedValue: number;
}

interface MetricSeries {
  id: string; // companyUrl + metricKey
  companyName: string;
  metricLabel: string;
  color: string;
  points: SeriesPoint[];
  unit: string;
}

interface HoverTooltipInfo {
  period: string;
  x: number;
  y: number;
  data: {
    color: string;
    company: string;
    label: string;
    value: string;
  }[];
}

interface EventTooltipInfo {
  x: number;
  y: number;
  event: CompanyEvent;
}

const COMPANY_A_COLORS = ['#10b981', '#34d399', '#059669', '#a7f3d0'];
const COMPANY_B_COLORS = ['#3b82f6', '#60a5fa', '#2563eb', '#bfdbfe'];

const EVENT_COLORS: Record<CompanyEvent['importance'], string> = {
  low: '#a1a1aa',
  medium: '#f59e0b',
  high: '#fb7185',
};

export function OverlayChart() {
  const { companyA, companyB, normalizeMode, dateRange, hoveredPeriodIndex, setHoveredPeriodIndex } = useComparisonStore();
  const { periodType } = useSettingsStore();
  const {
    events: storedEvents,
    isRefreshing,
    error: timelineError,
    loadEventsForCompanyKeys,
    refreshAnnouncements,
    clearLoadedEvents,
  } = useTimelineEventStore();

  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeMetrics, setActiveMetrics] = useState<string[]>(['sales', 'net_profit']);
  const [tooltip, setTooltip] = useState<HoverTooltipInfo | null>(null);
  const [eventTooltip, setEventTooltip] = useState<EventTooltipInfo | null>(null);

  const compA = companyA ? (periodType === 'quarterly' ? companyA.quarterly : companyA.annual) : null;
  const compB = companyB ? (periodType === 'quarterly' ? companyB.quarterly : companyB.annual) : null;

  useEffect(() => {
    const keys = [
      compA ? getCompanyKey(compA) : '',
      compB ? getCompanyKey(compB) : '',
    ].filter(Boolean);

    if (keys.length === 0) {
      clearLoadedEvents();
      return;
    }

    loadEventsForCompanyKeys(keys);
  }, [clearLoadedEvents, compA, compB, loadEventsForCompanyKeys]);

  const seriesList = useMemo<MetricSeries[]>(() => {
    const nextSeries: MetricSeries[] = [];

    const buildSeries = (
      idPrefix: 'A' | 'B',
      companyName: string,
      financials: typeof compA,
      colorPalette: string[]
    ) => {
      if (!financials) return;

      financials.metrics.forEach((metric) => {
        const metricIndex = activeMetrics.indexOf(metric.key);
        if (metricIndex === -1) return;

        const points: SeriesPoint[] = [];
        financials.periods.forEach((period, idx) => {
          const val = metric.values[idx];
          if (val !== null) {
            points.push({
              period,
              value: val,
              normalizedValue: 100,
            });
          }
        });

        let filteredPoints = points;
        if (dateRange && dateRange.length === 2) {
          const [start, end] = dateRange;
          const startVal = parsePeriod(start);
          const endVal = parsePeriod(end);
          filteredPoints = points.filter((p) => {
            const t = parsePeriod(p.period);
            return t >= startVal && t <= endVal;
          });
        }

        if (filteredPoints.length > 0) {
          const baseValue = filteredPoints[0].value || 1;
          filteredPoints.forEach((p) => {
            p.normalizedValue = baseValue !== 0 ? (p.value / baseValue) * 100 : 100;
          });
        }

        nextSeries.push({
          id: `${idPrefix}-${metric.key}`,
          companyName,
          metricLabel: metric.label,
          color: colorPalette[metricIndex % colorPalette.length],
          points: filteredPoints.sort((a, b) => parsePeriod(a.period) - parsePeriod(b.period)),
          unit: metric.unit,
        });
      });
    };

    buildSeries('A', companyA?.quarterly.companyName || '', compA, COMPANY_A_COLORS);
    buildSeries('B', companyB?.quarterly.companyName || '', compB, COMPANY_B_COLORS);

    return nextSeries;
  }, [activeMetrics, compA, compB, companyA?.quarterly.companyName, companyB?.quarterly.companyName, dateRange]);

  const timelineEvents = useMemo(() => {
    const allEvents = [
      ...(compA ? deriveRedFlagEvents(compA) : []),
      ...(compB ? deriveRedFlagEvents(compB) : []),
      ...storedEvents,
    ];
    const uniqueEvents = Array.from(new Map(allEvents.map((event) => [event.id, event])).values());

    if (!dateRange) return uniqueEvents;

    const [start, end] = dateRange;
    const startVal = parsePeriod(start);
    const endVal = parsePeriod(end);

    return uniqueEvents.filter((event) => {
      if (!event.period) return true;
      const periodVal = parsePeriod(event.period);
      return periodVal >= startVal && periodVal <= endVal;
    });
  }, [compA, compB, dateRange, storedEvents]);

  // Render SVG D3 chart
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    d3.select(svgRef.current).selectAll('*').remove();

    const width = containerRef.current.clientWidth || 360;
    const height = 280;
    const margin = { top: 25, right: 45, bottom: 50, left: 45 };

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    if (seriesList.length === 0) {
      svg.append('text')
        .attr('x', width / 2)
        .attr('y', height / 2)
        .attr('text-anchor', 'middle')
        .attr('fill', '#6b7280')
        .attr('font-size', '12px')
        .text('Select at least one metric below');
      setTooltip(null);
      return;
    }

    // Align periods
    const allUniquePeriods = Array.from(new Set(seriesList.flatMap(s => s.points.map(p => p.period))))
      .sort((a, b) => parsePeriod(a) - parsePeriod(b));

    const xScale = d3.scalePoint()
      .domain(allUniquePeriods)
      .range([margin.left, width - margin.right])
      .padding(0.2);

    // Y scales
    let yScaleLeft: d3.ScaleLinear<number, number>;
    let yScaleRight: d3.ScaleLinear<number, number>;

    if (normalizeMode) {
      const allVals = seriesList.flatMap(s => s.points.map(p => p.normalizedValue));
      const minVal = d3.min(allVals) || 0;
      const maxVal = d3.max(allVals) || 200;

      yScaleLeft = d3.scaleLinear()
        .domain([minVal * 0.9, maxVal * 1.1])
        .range([height - margin.bottom, margin.top]);

      yScaleRight = yScaleLeft;
    } else {
      const leftVals = seriesList.filter(s => s.unit !== 'percent').flatMap(s => s.points.map(p => p.value));
      const rightVals = seriesList.filter(s => s.unit === 'percent').flatMap(s => s.points.map(p => p.value));

      const minLeft = d3.min(leftVals) || 0;
      const maxLeft = d3.max(leftVals) || 1000;
      yScaleLeft = d3.scaleLinear()
        .domain([minLeft < 0 ? minLeft * 1.1 : minLeft * 0.9, maxLeft * 1.1])
        .range([height - margin.bottom, margin.top]);

      const minRight = d3.min(rightVals) || 0;
      const maxRight = d3.max(rightVals) || 100;
      yScaleRight = d3.scaleLinear()
        .domain([minRight < 0 ? minRight * 1.1 : minRight * 0.9, maxRight * 1.1])
        .range([height - margin.bottom, margin.top]);
    }

    // Gridlines
    svg.append('g')
      .attr('class', 'grid')
      .attr('opacity', 0.05)
      .call(d3.axisLeft(yScaleLeft).tickSize(-width + margin.left + margin.right).tickFormat(() => ''));

    // X Axis with rotation and padding
    const xAxis = d3.axisBottom(xScale)
      .tickValues(allUniquePeriods.filter((_, i) => i % Math.max(1, Math.ceil(allUniquePeriods.length / 5)) === 0));

    svg.append('g')
      .attr('transform', `translate(0, ${height - margin.bottom})`)
      .call(xAxis)
      .selectAll('text')
      .attr('fill', '#9ca3af')
      .attr('font-size', '9px')
      .style('text-anchor', 'end')
      .attr('dx', '-.8em')
      .attr('dy', '.15em')
      .attr('transform', 'rotate(-30)');

    // Left Y Axis
    const yAxisLeft = d3.axisLeft(yScaleLeft).ticks(5);
    svg.append('g')
      .attr('transform', `translate(${margin.left}, 0)`)
      .call(yAxisLeft)
      .selectAll('text')
      .attr('fill', '#9ca3af')
      .attr('font-size', '9px');

    // Right Y Axis
    const hasPercentSeries = seriesList.some(s => s.unit === 'percent');
    if (!normalizeMode && hasPercentSeries) {
      const yAxisRight = d3.axisRight(yScaleRight).ticks(5);
      svg.append('g')
        .attr('transform', `translate(${width - margin.right}, 0)`)
        .call(yAxisRight)
        .selectAll('text')
        .attr('fill', '#9ca3af')
        .attr('font-size', '9px');
    }

    // Glow Filter Definition
    const defs = svg.append('defs');
    const glow = defs.append('filter')
      .attr('id', 'glow-effect')
      .attr('x', '-20%')
      .attr('y', '-20%')
      .attr('width', '140%')
      .attr('height', '140%');
    glow.append('feGaussianBlur')
      .attr('stdDeviation', '2.5')
      .attr('result', 'blur');
    glow.append('feMerge')
      .selectAll('feMergeNode')
      .data(['blur', 'SourceGraphic'])
      .enter()
      .append('feMergeNode')
      .attr('in', d => d);

    // Draw lines
    seriesList.forEach((s) => {
      const line = d3.line<SeriesPoint>()
        .x(d => xScale(d.period)!)
        .y(d => {
          const val = normalizeMode ? d.normalizedValue : d.value;
          const scale = (!normalizeMode && s.unit === 'percent') ? yScaleRight : yScaleLeft;
          return scale(val);
        })
        .curve(d3.curveMonotoneX);

      // Area fill underneath line
      const area = d3.area<SeriesPoint>()
        .x(d => xScale(d.period)!)
        .y0(height - margin.bottom)
        .y1(d => {
          const val = normalizeMode ? d.normalizedValue : d.value;
          const scale = (!normalizeMode && s.unit === 'percent') ? yScaleRight : yScaleLeft;
          return scale(val);
        })
        .curve(d3.curveMonotoneX);

      svg.append('path')
        .datum(s.points)
        .attr('fill', s.color)
        .attr('opacity', 0.03)
        .attr('d', area);

      // Glowing backup line
      svg.append('path')
        .datum(s.points)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', 3)
        .attr('opacity', 0.15)
        .attr('filter', 'url(#glow-effect)')
        .attr('d', line);

      // Main line
      svg.append('path')
        .datum(s.points)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', 1.5)
        .attr('d', line);

      // Draw dots
      svg.selectAll(`.dot-${s.id}`)
        .data(s.points)
        .enter()
        .append('circle')
        .attr('cx', d => xScale(d.period)!)
        .attr('cy', d => {
          const val = normalizeMode ? d.normalizedValue : d.value;
          const scale = (!normalizeMode && s.unit === 'percent') ? yScaleRight : yScaleLeft;
          return scale(val);
        })
        .attr('r', 2.5)
        .attr('fill', '#09090b')
        .attr('stroke', s.color)
        .attr('stroke-width', 1.5);
    });

    // Linked Hover interaction line
    if (hoveredPeriodIndex !== null && hoveredPeriodIndex < allUniquePeriods.length) {
      const hoveredPeriod = allUniquePeriods[hoveredPeriodIndex];
      const hoverX = xScale(hoveredPeriod);
      if (hoverX) {
        svg.append('line')
          .attr('x1', hoverX)
          .attr('x2', hoverX)
          .attr('y1', margin.top)
          .attr('y2', height - margin.bottom)
          .attr('stroke', '#71717a')
          .attr('stroke-dasharray', '4,4')
          .attr('stroke-width', 1);

        // Gather hovered values
        const tooltipData: HoverTooltipInfo['data'] = [];
        seriesList.forEach(s => {
          const pt = s.points.find(p => p.period === hoveredPeriod);
          if (pt) {
            const val = normalizeMode ? pt.normalizedValue : pt.value;
            tooltipData.push({
              color: s.color,
              company: s.companyName.split(' ')[0],
              label: s.metricLabel,
              value: val.toLocaleString('en-IN', { maximumFractionDigits: 1 }) + (normalizeMode ? '' : s.unit === 'percent' ? '%' : ' cr')
            });
          }
        });

        // Determine tooltips coordinates
        const isLeft = hoverX < width / 2;
        setTooltip({
          period: hoveredPeriod,
          x: isLeft ? hoverX + 15 : hoverX - 165,
          y: margin.top + 10,
          data: tooltipData
        });
      }
    } else {
      setTooltip(null);
    }

    // Capture mouse moves
    const rect = svg.append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair');

    rect.on('mousemove', (event) => {
      const [mx] = d3.pointer(event);
      let closestPeriodIdx = 0;
      let minDiff = Infinity;
      allUniquePeriods.forEach((period, idx) => {
        const px = xScale(period);
        if (px) {
          const diff = Math.abs(px - mx);
          if (diff < minDiff) {
            minDiff = diff;
            closestPeriodIdx = idx;
          }
        }
      });
      setHoveredPeriodIndex(closestPeriodIdx);
    });

    rect.on('mouseleave', () => {
      setHoveredPeriodIndex(null);
    });

    const markerEvents = timelineEvents.filter((event) => event.period && xScale(event.period));
    const periodEventCounts = new Map<string, number>();

    svg.selectAll('.timeline-event-marker')
      .data(markerEvents)
      .enter()
      .append('circle')
      .attr('class', 'timeline-event-marker')
      .attr('cx', (event) => xScale(event.period!)!)
      .attr('cy', (event) => {
        const currentCount = periodEventCounts.get(event.period!) ?? 0;
        periodEventCounts.set(event.period!, currentCount + 1);
        return margin.top - 10 + currentCount * 8;
      })
      .attr('r', 4)
      .attr('fill', (event) => EVENT_COLORS[event.importance])
      .attr('stroke', '#09090b')
      .attr('stroke-width', 1.5)
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, chartEvent) => {
        const x = xScale(chartEvent.period!) ?? margin.left;
        setEventTooltip({
          x: x + 10,
          y: margin.top + 2,
          event: chartEvent,
        });
      })
      .on('mouseleave', () => setEventTooltip(null));

  }, [seriesList, normalizeMode, hoveredPeriodIndex, setHoveredPeriodIndex, timelineEvents]);

  const toggleMetric = (key: string) => {
    setActiveMetrics(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const metricKeys = CANONICAL_METRICS.map(m => m.key);

  const handleRefreshTimeline = () => {
    const financialsList = [compA, compB].filter((item): item is NonNullable<typeof compA> => item !== null);
    refreshAnnouncements(financialsList);
  };

  if (!compA) {
    return (
      <div className="text-center py-12 text-zinc-500">
        <p className="text-sm">Select at least Company A to view charts.</p>
      </div>
    );
  }

  return (
    <div className="bg-zinc-900/40 p-4 rounded-xl border border-zinc-800/80 flex flex-col gap-4 relative" ref={containerRef}>
      {/* Chart Canvas */}
      <div className="relative">
        <svg ref={svgRef} className="mx-auto" />

        {/* Dynamic HTML Tooltip */}
        {tooltip && (
          <div
            className="absolute z-30 bg-zinc-900/95 backdrop-blur-md border border-zinc-800 p-2.5 rounded-lg shadow-xl pointer-events-none flex flex-col gap-1 w-[150px]"
            style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
          >
            <p className="text-[10px] font-bold text-zinc-400 border-b border-zinc-800/80 pb-1 mb-1">
              {tooltip.period}
            </p>
            <div className="space-y-1.5">
              {tooltip.data.map((d, i) => (
                <div key={i} className="flex flex-col text-[10px] leading-tight">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="font-semibold text-zinc-200">{d.company}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400 pl-2.5 mt-0.5">
                    <span>{d.label}</span>
                    <span className="font-bold text-zinc-100">{d.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {eventTooltip && (
          <div
            className="absolute z-40 w-[220px] rounded-lg border border-zinc-800 bg-zinc-900/95 p-2.5 text-[11px] shadow-xl pointer-events-none"
            style={{ left: `${eventTooltip.x}px`, top: `${eventTooltip.y}px` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-zinc-500">
                {eventTooltip.event.period || eventTooltip.event.date.slice(0, 10)}
              </span>
              <span className="rounded-full border border-rose-800/60 bg-rose-950/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-300">
                {eventTooltip.event.importance}
              </span>
            </div>
            <p className="mt-1 font-semibold text-zinc-100">{eventTooltip.event.title}</p>
            {eventTooltip.event.summary && (
              <p className="mt-1 leading-relaxed text-zinc-400">{eventTooltip.event.summary}</p>
            )}
            <p className="mt-1.5 text-[10px] font-medium uppercase tracking-wide text-zinc-600">
              {eventTooltip.event.companyName}
            </p>
          </div>
        )}
      </div>

      <EventTimeline
        events={timelineEvents}
        isRefreshing={isRefreshing}
        error={timelineError}
        onRefresh={handleRefreshTimeline}
      />

      {/* Unified Metric Selection Controls */}
      <div className="border-t border-zinc-800 pt-3">
        <h4 className="text-[10px] uppercase font-bold tracking-wider text-zinc-500 mb-2.5">
          Select Metrics to Compare (Unified)
        </h4>
        <div className="grid grid-cols-2 gap-2.5">
          {metricKeys.slice(0, 10).map(key => {
            const label = key.replace(/_/g, ' ');
            const isActive = activeMetrics.includes(key);
            return (
              <button
                key={key}
                onClick={() => toggleMetric(key)}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition-all cursor-pointer font-medium
                  ${isActive
                    ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800/80'
                    : 'bg-zinc-900/20 text-zinc-400 border-zinc-850 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
              >
                <span className="capitalize">{label}</span>
                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500 shadow shadow-emerald-500/50' : 'bg-zinc-800'}`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
