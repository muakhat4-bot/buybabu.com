'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@villex/ui';
import type { Order } from './orders-table';

type Timeframe = '7D' | '30D' | '12M';

interface RevenueChartProps {
  orders: Order[];
  storeName?: string;
}

interface ChartPointData {
  label: string;
  value: number;
  formatted: string;
}

function getNiceMaxScale(rawMax: number): number {
  if (rawMax <= 0) return 3000;
  // Choose a clean multiple of 3 so 3-interval grid lines are always exact integers
  const candidates = [
    300, 600, 1500, 3000, 6000, 15000, 30000, 60000, 150000, 300000,
    600000, 1500000, 3000000, 6000000, 15000000, 30000000,
  ];
  for (const c of candidates) {
    if (c >= rawMax) return c;
  }
  const step = Math.ceil(rawMax / 3);
  const magnitude = Math.pow(10, Math.floor(Math.log10(step)));
  return Math.ceil(step / magnitude) * magnitude * 3;
}

function formatYAxisTick(value: number): string {
  if (value <= 0) return '0';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(Math.round(value));
}

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function RevenueChart({ orders, storeName }: RevenueChartProps) {
  const [timeframe, setTimeframe] = React.useState<Timeframe>('7D');

  const { chartData, periodRevenue, prevPeriodRevenue } = React.useMemo(() => {
    const qualifyingOrders = orders.filter(
      (o) => !['CANCELLED', 'REFUNDED'].includes(o.status)
    );

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const parseOrderDay = (dateStr: string): Date | null => {
      if (!dateStr) return null;
      const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    };

    if (timeframe === '7D') {
      const buckets = new Map<string, number>();
      const orderedKeys: { key: string; label: string }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(todayStart);
        d.setDate(todayStart.getDate() - i);
        const key = toLocalDateKey(d);
        const label = d.toLocaleDateString('en-US', { weekday: 'short' });
        buckets.set(key, 0);
        orderedKeys.push({ key, label });
      }

      const prevStart = new Date(todayStart);
      prevStart.setDate(todayStart.getDate() - 13);
      const currStart = new Date(todayStart);
      currStart.setDate(todayStart.getDate() - 6);

      let currSum = 0;
      let prevSum = 0;

      for (const o of qualifyingOrders) {
        const d = parseOrderDay(o.date);
        if (!d) continue;
        const key = toLocalDateKey(d);
        const amt = Number(o.total || 0);
        if (buckets.has(key)) {
          buckets.set(key, (buckets.get(key) || 0) + amt);
          currSum += amt;
        } else if (d >= prevStart && d < currStart) {
          prevSum += amt;
        }
      }

      const data: ChartPointData[] = orderedKeys.map(({ key, label }) => {
        const val = buckets.get(key) || 0;
        return { label, value: val, formatted: `PKR ${val.toLocaleString()}` };
      });
      return { chartData: data, periodRevenue: currSum, prevPeriodRevenue: prevSum };
    }

    if (timeframe === '30D') {
      // 6 five-day buckets covering the last 30 days
      const bucketSums = [0, 0, 0, 0, 0, 0];
      const bucketLabels: string[] = [];
      for (let b = 0; b < 6; b++) {
        const startOffset = 29 - b * 5;
        const d = new Date(todayStart);
        d.setDate(todayStart.getDate() - startOffset);
        bucketLabels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      }

      const currStart = new Date(todayStart);
      currStart.setDate(todayStart.getDate() - 29);
      const prevStart = new Date(todayStart);
      prevStart.setDate(todayStart.getDate() - 59);

      let currSum = 0;
      let prevSum = 0;

      for (const o of qualifyingOrders) {
        const d = parseOrderDay(o.date);
        if (!d) continue;
        const amt = Number(o.total || 0);
        const diffDays = Math.floor((todayStart.getTime() - d.getTime()) / 86400000);
        if (diffDays >= 0 && diffDays <= 29) {
          const bucketIndex = Math.min(5, Math.floor((29 - diffDays) / 5));
          bucketSums[bucketIndex] = (bucketSums[bucketIndex] || 0) + amt;
          currSum += amt;
        } else if (d >= prevStart && d < currStart) {
          prevSum += amt;
        }
      }

      const data: ChartPointData[] = bucketLabels.map((label, idx) => {
        const val = bucketSums[idx] || 0;
        return { label, value: val, formatted: `PKR ${val.toLocaleString()}` };
      });
      return { chartData: data, periodRevenue: currSum, prevPeriodRevenue: prevSum };
    }

    // 12M: last 12 calendar months
    const monthBuckets = new Map<string, number>();
    const monthOrder: { key: string; label: string }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(todayStart.getFullYear(), todayStart.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      monthBuckets.set(key, 0);
      monthOrder.push({ key, label });
    }

    const currYearStart = new Date(todayStart.getFullYear(), todayStart.getMonth() - 11, 1);
    const prevYearStart = new Date(todayStart.getFullYear(), todayStart.getMonth() - 23, 1);

    let currSum = 0;
    let prevSum = 0;

    for (const o of qualifyingOrders) {
      const d = parseOrderDay(o.date);
      if (!d) continue;
      const amt = Number(o.total || 0);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthBuckets.has(monthKey)) {
        monthBuckets.set(monthKey, (monthBuckets.get(monthKey) || 0) + amt);
        currSum += amt;
      } else if (d >= prevYearStart && d < currYearStart) {
        prevSum += amt;
      }
    }

    const data: ChartPointData[] = monthOrder.map(({ key, label }) => {
      const val = monthBuckets.get(key) || 0;
      return { label, value: val, formatted: `PKR ${val.toLocaleString()}` };
    });
    return { chartData: data, periodRevenue: currSum, prevPeriodRevenue: prevSum };
  }, [orders, timeframe]);

  const rawMax = Math.max(0, ...chartData.map((d) => d.value));
  const maxValue = getNiceMaxScale(rawMax);

  const height = 180;
  const width = 500;
  const paddingX = 44;
  const paddingY = 20;

  const points = chartData.map((d, index) => {
    const x =
      chartData.length > 1
        ? paddingX + (index * (width - 2 * paddingX)) / (chartData.length - 1)
        : width / 2;
    const y = height - paddingY - (d.value / maxValue) * (height - 2 * paddingY);
    return { x, y, ...d };
  });

  const linePath = points.reduce((acc, p, i) => {
    return i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
  }, '');

  const lastPoint = points[points.length - 1];
  const firstPoint = points[0];
  const areaPath =
    points.length > 0 && firstPoint && lastPoint
      ? `${linePath} L ${lastPoint.x} ${height - paddingY} L ${firstPoint.x} ${height - paddingY} Z`
      : '';

  const [activePoint, setActivePoint] = React.useState<(typeof points)[0] | null>(null);

  const hasPriorData = prevPeriodRevenue > 0;
  const growthPct = hasPriorData
    ? ((periodRevenue - prevPeriodRevenue) / prevPeriodRevenue) * 100
    : 0;
  const growthLabel = hasPriorData
    ? `${growthPct >= 0 ? '+' : ''}${growthPct.toFixed(1)}% vs prior period`
    : '0% (No prior data)';
  const growthClass = !hasPriorData
    ? 'text-muted-foreground'
    : growthPct >= 0
      ? 'text-emerald-500'
      : 'text-destructive';

  const subtitleText =
    timeframe === '7D'
      ? `7-day sales progress for ${storeName || 'My Store'}`
      : timeframe === '30D'
        ? `30-day sales progress for ${storeName || 'My Store'}`
        : `12-month sales progress for ${storeName || 'My Store'}`;

  return (
    <Card className="col-span-full lg:col-span-4 bg-card/50 border-border backdrop-blur-md">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-lg font-black tracking-wider uppercase text-foreground">
            Sales Analytics
          </CardTitle>
          <CardDescription className="text-xs">{subtitleText}</CardDescription>
        </div>
        <div className="flex items-center space-x-2 bg-secondary/30 rounded-lg p-1 border border-border">
          {(['7D', '30D', '12M'] as Timeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                setActivePoint(null);
              }}
              className={`px-3 py-1.5 text-[10px] uppercase tracking-wider rounded-md transition-colors ${
                timeframe === tf
                  ? 'font-black bg-primary text-primary-foreground'
                  : 'font-bold text-muted-foreground hover:text-foreground'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="flex items-baseline space-x-4 mb-6">
          <span className="text-3xl font-black tracking-tight text-foreground">
            PKR {periodRevenue.toLocaleString()}
          </span>
          <span className={`text-xs font-bold uppercase tracking-wider ${growthClass}`}>
            {growthLabel}
          </span>
        </div>

        <div className="relative w-full h-[200px] select-none">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(139, 92, 246)" stopOpacity="0.25" />
                <stop offset="100%" stopColor="rgb(139, 92, 246)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 1, 2, 3].map((val) => {
              const y = paddingY + (val * (height - 2 * paddingY)) / 3;
              const gridVal = Math.round(maxValue - (val * maxValue) / 3);
              return (
                <g key={val}>
                  <line
                    x1={paddingX}
                    y1={y}
                    x2={width - paddingX}
                    y2={y}
                    stroke="currentColor"
                    className="text-border/40"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={paddingX - 10}
                    y={y + 3}
                    fill="currentColor"
                    className="text-[9px] font-bold text-muted-foreground/80 font-mono text-right"
                    textAnchor="end"
                  >
                    {formatYAxisTick(gridVal)}
                  </text>
                </g>
              );
            })}

            {points.map((p, i) => (
              <text
                key={i}
                x={p.x}
                y={height - 2}
                fill="currentColor"
                className="text-[9px] font-black tracking-wider text-muted-foreground uppercase text-center"
                textAnchor="middle"
              >
                {p.label}
              </text>
            ))}

            {areaPath && <path d={areaPath} fill="url(#chartGradient)" />}

            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="rgb(139, 92, 246)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {points.map((p, i) => (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setActivePoint(p)}
                onMouseLeave={() => setActivePoint(null)}
              >
                <circle cx={p.x} cy={p.y} r="12" fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={activePoint?.label === p.label ? '6' : '4'}
                  className="transition-all duration-200"
                  fill="rgb(139, 92, 246)"
                  stroke="currentColor"
                  strokeWidth="2.5"
                />
              </g>
            ))}
          </svg>

          {activePoint && (
            <div
              className="absolute z-20 bg-popover border border-border p-2 rounded-lg shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-full transition-all duration-150"
              style={{
                left: `${(activePoint.x / width) * 100}%`,
                top: `${(activePoint.y / height) * 100 - 8}%`,
              }}
            >
              <p className="text-[9px] font-black uppercase text-muted-foreground tracking-wider leading-none">
                {activePoint.label} Sales
              </p>
              <p className="text-xs font-black text-foreground mt-1 whitespace-nowrap">
                PKR {activePoint.value.toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
