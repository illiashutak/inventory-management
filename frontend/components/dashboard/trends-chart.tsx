'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent } from '@/components/ui/card';
import type { TrendBucket } from '@/lib/api';
import { cn, formatCompactNumber } from '@/lib/utils';

interface TrendsChartProps {
  data: TrendBucket[];
}

function formatBucket(bucket: string): string {
  const [year, month] = bucket.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short' });
}

const RANGES = [
  { id: '3m', label: '3M', n: 3 },
  { id: '6m', label: '6M', n: 6 },
  { id: '12m', label: '12M', n: 12 },
] as const;

export function TrendsChart({ data }: TrendsChartProps) {
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('6m');

  const chartData = useMemo(() => {
    const n = RANGES.find((r) => r.id === range)?.n ?? 6;
    return data.slice(-n).map((d) => ({ ...d, label: formatBucket(d.bucket) }));
  }, [data, range]);

  const totals = useMemo(
    () => ({
      inbound: chartData.reduce((s, d) => s + d.inbound, 0),
      outbound: chartData.reduce((s, d) => s + d.outbound, 0),
    }),
    [chartData],
  );
  const net = totals.inbound - totals.outbound;

  return (
    <Card className="xl:col-span-2">
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight">Stock Movement</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Inbound vs outbound flow across selected period
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                  range === r.id
                    ? 'bg-white/[0.07] text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="mt-5 flex flex-wrap gap-6">
          <Total label="Inbound"  value={totals.inbound}  color="bg-sky-400" />
          <Total label="Outbound" value={totals.outbound} color="bg-fuchsia-400" />
          <Total
            label="Net"
            value={net}
            color={net >= 0 ? 'bg-emerald-400' : 'bg-rose-400'}
            highlight={net >= 0 ? 'text-emerald-300' : 'text-rose-300'}
            prefix={net >= 0 ? '+' : ''}
          />
        </div>

        {/* Chart */}
        <div className="mt-6 h-[300px] w-full">
          {chartData.length === 0 || totals.inbound + totals.outbound === 0 ? (
            <div className="grid h-full w-full place-items-center rounded-lg border border-dashed border-white/[0.06] bg-white/[0.01]">
              <p className="text-xs text-muted-foreground">No movements in this period yet.</p>
            </div>
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="inbFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#38bdf8" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="outFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#e879f9" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#e879f9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(0 0% 100% / 0.05)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="hsl(0 0% 100% / 0.35)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                dy={6}
              />
              <YAxis
                stroke="hsl(0 0% 100% / 0.35)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => formatCompactNumber(v as number)}
              />
              <Tooltip
                cursor={{ stroke: 'hsl(0 0% 100% / 0.15)', strokeWidth: 1 }}
                content={<CustomTooltip />}
              />
              <Area
                type="monotone"
                dataKey="inbound"
                name="Inbound"
                stroke="#38bdf8"
                strokeWidth={2}
                fill="url(#inbFill)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: '#38bdf8' }}
              />
              <Area
                type="monotone"
                dataKey="outbound"
                name="Outbound"
                stroke="#e879f9"
                strokeWidth={2}
                fill="url(#outFill)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: '#e879f9' }}
              />
            </AreaChart>
          </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Total({
  label,
  value,
  color,
  highlight,
  prefix,
}: {
  label: string;
  value: number;
  color: string;
  highlight?: string;
  prefix?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <span className={cn('h-2 w-2 rounded-full', color)} />
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <p className={cn('text-xl font-semibold tracking-tight', highlight)}>
        {prefix}
        {formatCompactNumber(value)}
      </p>
    </div>
  );
}

interface TipPayload {
  name: string;
  value: number;
  color: string;
}
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TipPayload[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-black/80 px-3 py-2.5 text-xs shadow-2xl backdrop-blur-md">
      <p className="mb-1.5 font-semibold text-foreground">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-mono font-medium text-foreground">
            {p.value.toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
}
