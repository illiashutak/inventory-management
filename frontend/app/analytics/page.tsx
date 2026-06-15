'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Boxes, DollarSign, PackageCheck, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent } from '@/components/ui/card';
import { fetchDashboard, type DashboardPayload } from '@/lib/api';
import { cn, formatCompactNumber, formatCurrency } from '@/lib/utils';
import { useCurrency } from '@/lib/workspace-prefs';

const PALETTE = ['#8b5cf6', '#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#22d3ee', '#fb7185'];

const RANGES = [
  { id: '3m', label: '3 months', n: 3 },
  { id: '6m', label: '6 months', n: 6 },
  { id: '12m', label: '12 months', n: 12 },
] as const;
type RangeId = (typeof RANGES)[number]['id'];

const EMPTY: DashboardPayload = {
  kpis: { totalSkus: 0, totalUnits: 0, totalInventoryValue: 0, lowStockAlerts: 0 },
  trends: [],
  categoryDistribution: [],
  lowStock: [],
};

export default function AnalyticsPage() {
  const [data, setData] = useState<DashboardPayload>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeId>('6m');
  const currency = useCurrency();

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchDashboard(12);
      setData(result);
    } catch (err) {
      setError((err as Error).message);
      setData(EMPTY);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const n = RANGES.find((r) => r.id === range)?.n ?? 6;
  const trends = useMemo(() => {
    return data.trends.slice(-n).map((t) => {
      const [year, month] = t.bucket.split('-');
      const d = new Date(Number(year), Number(month) - 1, 1);
      return {
        ...t,
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        net: t.inbound - t.outbound,
      };
    });
  }, [data.trends, n]);

  const totals = useMemo(() => {
    let inbound = 0;
    let outbound = 0;
    for (const t of trends) {
      inbound += t.inbound;
      outbound += t.outbound;
    }
    return { inbound, outbound, net: inbound - outbound };
  }, [trends]);

  const topCategories = useMemo(
    () => [...data.categoryDistribution].sort((a, b) => b.value - a.value),
    [data.categoryDistribution],
  );

  const turnover =
    data.kpis.totalUnits > 0
      ? (totals.outbound * 100) / data.kpis.totalUnits
      : 0;

  const hasAnyData =
    data.kpis.totalSkus > 0 ||
    data.trends.some((t) => t.inbound || t.outbound) ||
    data.categoryDistribution.length > 0;

  return (
    <div className="space-y-8 p-6 lg:p-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">
            <span className="gradient-text">Analytics</span>
          </h1>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Live inventory metrics — turnover, category performance, and movement velocity.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </button>
          <div className="inline-flex rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-all',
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
      </section>

      {error && (
        <div className="rounded-lg bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-500/20">
          Couldn’t load analytics: {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          icon={<Boxes className="h-4 w-4" />}
          label="Total SKUs"
          value={data.kpis.totalSkus.toLocaleString()}
          hint="distinct products"
        />
        <KpiTile
          icon={<PackageCheck className="h-4 w-4" />}
          label="Total units"
          value={formatCompactNumber(data.kpis.totalUnits)}
          hint="in stock right now"
        />
        <KpiTile
          icon={<DollarSign className="h-4 w-4" />}
          label="Inventory value"
          value={formatCurrency(data.kpis.totalInventoryValue, currency)}
          hint="at purchase cost"
          tint="emerald"
        />
        <KpiTile
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Low stock alerts"
          value={data.kpis.lowStockAlerts.toLocaleString()}
          hint="items at/below safety"
          tint={data.kpis.lowStockAlerts > 0 ? 'rose' : undefined}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile label="Inbound (period)" value={formatCompactNumber(totals.inbound)} hint="units received" />
        <SummaryTile label="Outbound (period)" value={formatCompactNumber(totals.outbound)} hint="units shipped" />
        <SummaryTile
          label="Net change"
          value={`${totals.net >= 0 ? '+' : ''}${formatCompactNumber(totals.net)}`}
          tint={totals.net >= 0 ? 'emerald' : 'rose'}
          hint={totals.net >= 0 ? 'stock growing' : 'stock declining'}
        />
        <SummaryTile
          label="Turnover ratio"
          value={`${turnover.toFixed(1)}%`}
          hint="period outbound / units"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardContent className="p-6">
            <div>
              <h3 className="text-[15px] font-semibold tracking-tight">Net flow per month</h3>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Difference between inbound and outbound stock by month.
              </p>
            </div>
            <div className="mt-6 h-[320px] w-full">
              {trends.length === 0 ? (
                <EmptyChart text={loading ? 'Loading…' : 'No movement data yet.'} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trends} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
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
                      cursor={{ fill: 'hsl(0 0% 100% / 0.04)' }}
                      contentStyle={{
                        background: 'hsl(0 0% 0% / 0.8)',
                        border: '1px solid hsl(0 0% 100% / 0.1)',
                        borderRadius: 12,
                        backdropFilter: 'blur(12px)',
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Bar dataKey="inbound" name="Inbound" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="outbound" name="Outbound" fill="#e879f9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div>
              <h3 className="text-[15px] font-semibold tracking-tight">Top categories by value</h3>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Highest-value categories in your inventory.
              </p>
            </div>
            {topCategories.length === 0 ? (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                {loading ? 'Loading…' : 'No categories with stock yet.'}
              </p>
            ) : (
              <div className="mt-5 space-y-3">
                {topCategories.slice(0, 6).map((c, i) => {
                  const max = topCategories[0]?.value ?? 1;
                  const pct = max > 0 ? (c.value / max) * 100 : 0;
                  return (
                    <div key={c.category}>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="flex items-center gap-2.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                          />
                          <span className="font-medium">{c.category}</span>
                        </span>
                        <span className="font-mono text-muted-foreground">
                          {formatCurrency(c.value, currency)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.04]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            background: `linear-gradient(90deg, ${PALETTE[i % PALETTE.length]}, ${PALETTE[i % PALETTE.length]}80)`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardContent className="p-6">
            <div>
              <h3 className="text-[15px] font-semibold tracking-tight">Category units</h3>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Stock units per category — wider bars indicate larger physical inventory.
              </p>
            </div>
            <div className="mt-6 h-[300px] w-full">
              {data.categoryDistribution.length === 0 ? (
                <EmptyChart text={loading ? 'Loading…' : 'No categories with stock yet.'} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.categoryDistribution}
                    margin={{ top: 10, right: 24, left: 8, bottom: 0 }}
                    layout="vertical"
                  >
                    <CartesianGrid stroke="hsl(0 0% 100% / 0.05)" horizontal={false} />
                    <XAxis
                      type="number"
                      stroke="hsl(0 0% 100% / 0.35)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => formatCompactNumber(v as number)}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      stroke="hsl(0 0% 100% / 0.55)"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      width={110}
                    />
                    <Tooltip
                      cursor={{ fill: 'hsl(0 0% 100% / 0.04)' }}
                      contentStyle={{
                        background: 'hsl(0 0% 0% / 0.8)',
                        border: '1px solid hsl(0 0% 100% / 0.1)',
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="units" name="Units" radius={[0, 6, 6, 0]}>
                      {data.categoryDistribution.map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight">Low stock items</h3>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  Items at or below safety threshold.
                </p>
              </div>
              {data.lowStock.length > 0 && (
                <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-300 ring-1 ring-rose-500/20">
                  {data.lowStock.length}
                </span>
              )}
            </div>
            {data.lowStock.length === 0 ? (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                {loading ? 'Loading…' : 'All stock levels are healthy ✓'}
              </p>
            ) : (
              <ul className="mt-4 space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {data.lowStock.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-white/[0.04] bg-white/[0.02] px-3 py-2 text-[13px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {item.sku} · {item.category}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          'font-mono font-semibold',
                          item.currentStock === 0 ? 'text-rose-300' : 'text-amber-300',
                        )}
                      >
                        {item.currentStock}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        of {item.safetyStock}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {!loading && !hasAnyData && !error && (
        <p className="text-center text-xs text-muted-foreground">
          Nothing to analyze yet. Add some products and record stock movements to see live metrics.
        </p>
      )}
    </div>
  );
}

function KpiTile({
  icon,
  label,
  value,
  hint,
  tint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
  tint?: 'emerald' | 'rose';
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-muted-foreground">
          <span
            className={cn(
              'grid h-7 w-7 place-items-center rounded-md bg-white/[0.04]',
              tint === 'emerald' && 'bg-emerald-500/10 text-emerald-300',
              tint === 'rose' && 'bg-rose-500/10 text-rose-300',
            )}
          >
            {icon}
          </span>
          <p className="text-[11px] uppercase tracking-wider">{label}</p>
        </div>
        <p
          className={cn(
            'mt-2 text-3xl font-semibold tracking-tight',
            tint === 'emerald' && 'text-emerald-300',
            tint === 'rose' && 'text-rose-300',
          )}
        >
          {value}
        </p>
        <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  tint,
}: {
  label: string;
  value: string;
  hint: string;
  tint?: 'emerald' | 'rose';
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <p
          className={cn(
            'mt-1 text-3xl font-semibold tracking-tight',
            tint === 'emerald' && 'text-emerald-300',
            tint === 'rose' && 'text-rose-300',
          )}
        >
          {value}
        </p>
        <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="grid h-full w-full place-items-center rounded-lg border border-dashed border-white/[0.06] bg-white/[0.01]">
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  );
}
