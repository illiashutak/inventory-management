'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, DollarSign, Layers, RefreshCw, TrendingUp } from 'lucide-react';
import { KpiCard } from '@/components/dashboard/kpi-card';
import { TrendsChart } from '@/components/dashboard/trends-chart';
import { CategoryChart } from '@/components/dashboard/category-chart';
import { LowStockTable } from '@/components/dashboard/low-stock-table';
import { ActivityFeed } from '@/components/dashboard/activity-feed';
import {
  fetchDashboard,
  fetchTransactions,
  type DashboardPayload,
  type Transaction,
} from '@/lib/api';
import { cn, formatCompactNumber, formatCurrency, formatDate } from '@/lib/utils';
import { useCurrency } from '@/lib/workspace-prefs';

const EMPTY: DashboardPayload = {
  kpis: { totalSkus: 0, totalUnits: 0, totalInventoryValue: 0, lowStockAlerts: 0 },
  trends: [],
  categoryDistribution: [],
  lowStock: [],
};

function formatDelta(curr: number, prev: number): { delta: string; trend: 'up' | 'down' } {
  if (prev === 0 && curr === 0) return { delta: 'no change', trend: 'up' };
  if (prev === 0) return { delta: 'new activity', trend: 'up' };
  const pct = ((curr - prev) / prev) * 100;
  const sign = pct >= 0 ? '+' : '';
  return { delta: `${sign}${pct.toFixed(1)}% MoM`, trend: pct >= 0 ? 'up' : 'down' };
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardPayload>(EMPTY);
  const [recentTx, setRecentTx] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const currency = useCurrency();

  async function load() {
    setLoading(true);
    setError(null);
    const [dashRes, txRes] = await Promise.allSettled([
      fetchDashboard(6),
      fetchTransactions(8),
    ]);
    if (dashRes.status === 'fulfilled') {
      setDashboard(dashRes.value);
    } else {
      setDashboard(EMPTY);
      setError(
        (dashRes.reason as Error)?.message ??
          'Failed to load dashboard — is the backend running on :4000?',
      );
    }
    setRecentTx(txRes.status === 'fulfilled' ? txRes.value : []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const { kpis, trends, categoryDistribution, lowStock } = dashboard;

  const inboundSpark = trends.map((t) => t.inbound);
  const outboundSpark = trends.map((t) => t.outbound);

  let runningStock = 0;
  const stockSpark = trends.map((t) => {
    runningStock += t.inbound - t.outbound;
    return runningStock;
  });

  const last = trends.at(-1);
  const prev = trends.at(-2);
  const inboundDelta = formatDelta(last?.inbound ?? 0, prev?.inbound ?? 0);
  const outboundDelta = formatDelta(last?.outbound ?? 0, prev?.outbound ?? 0);

  return (
    <div className="space-y-8 p-6 lg:p-10">
      {/* Hero */}
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">
            <span className="gradient-text">Overview</span>
          </h1>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Live snapshot of your warehouse — {kpis.totalSkus.toLocaleString()} SKUs ·{' '}
            {formatCompactNumber(kpis.totalUnits)} units in stock ·{' '}
            <span className="font-medium text-emerald-300">{formatCurrency(kpis.totalInventoryValue, currency)}</span>{' '}
            on hand.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </button>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Today</p>
            <p className="font-mono text-sm font-medium">
              {formatDate(new Date(), {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-lg bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-500/20">
          <div>
            <p className="font-medium">Couldn’t load dashboard</p>
            <p className="text-xs opacity-80">{error}</p>
          </div>
          <button
            onClick={() => void load()}
            className="shrink-0 rounded-md bg-rose-500/20 px-2.5 py-1 text-xs font-medium hover:bg-rose-500/30"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total SKUs"
          value={kpis.totalSkus.toLocaleString()}
          delta={`${categoryDistribution.length} categories`}
          trend="up"
          icon={<Layers className="h-4 w-4" strokeWidth={2.2} />}
          accent="violet"
          sparkline={inboundSpark}
        />
        <KpiCard
          title="Units in Stock"
          value={formatCompactNumber(kpis.totalUnits)}
          delta={inboundDelta.delta}
          trend={inboundDelta.trend}
          icon={<TrendingUp className="h-4 w-4" strokeWidth={2.2} />}
          accent="sky"
          sparkline={stockSpark}
        />
        <KpiCard
          title="Inventory Value"
          value={formatCurrency(kpis.totalInventoryValue, currency)}
          delta={outboundDelta.delta}
          trend={outboundDelta.trend === 'up' ? 'down' : 'up'}
          icon={<DollarSign className="h-4 w-4" strokeWidth={2.2} />}
          accent="emerald"
          sparkline={outboundSpark}
        />
        <KpiCard
          title="Low Stock Alerts"
          value={kpis.lowStockAlerts.toString()}
          delta={kpis.lowStockAlerts > 0 ? 'Action needed' : 'All healthy'}
          trend={kpis.lowStockAlerts > 0 ? 'down' : 'up'}
          icon={<AlertTriangle className="h-4 w-4" strokeWidth={2.2} />}
          accent="rose"
          sparkline={lowStock.length > 0 ? lowStock.map((i) => i.currentStock) : undefined}
        />
      </section>

      {/* Charts row */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <TrendsChart data={trends} />
        <CategoryChart data={categoryDistribution} />
      </section>

      {/* Bottom row */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <LowStockTable items={lowStock} />
        </div>
        <ActivityFeed items={recentTx} />
      </section>
    </div>
  );
}
