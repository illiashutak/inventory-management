'use client';

import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { Card, CardContent } from '@/components/ui/card';
import type { CategoryDistribution } from '@/lib/api';
import { formatCompactNumber, formatCurrency } from '@/lib/utils';
import { useCurrency } from '@/lib/workspace-prefs';

const PALETTE = ['#8b5cf6', '#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#22d3ee', '#fb7185'];

interface CategoryChartProps {
  data: CategoryDistribution[];
}

export function CategoryChart({ data }: CategoryChartProps) {
  const currency = useCurrency();
  const total = data.reduce((s, d) => s + d.units, 0);
  const totalValue = data.reduce((s, d) => s + d.value, 0);

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight">Category Mix</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Inventory allocation across categories
            </p>
          </div>
        </div>

        <div className="relative mt-4 h-[230px]">
          {total === 0 ? (
            <div className="grid h-full w-full place-items-center rounded-lg border border-dashed border-white/[0.06] bg-white/[0.01]">
              <p className="text-xs text-muted-foreground">No stock in any category yet.</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="units"
                    nameKey="category"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={2}
                    stroke="hsl(240 10% 4%)"
                    strokeWidth={3}
                    isAnimationActive
                    animationDuration={700}
                  >
                    {data.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Inventory value
                </span>
                <span className="mt-0.5 text-2xl font-semibold tracking-tight">
                  {formatCurrency(totalValue, currency)}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {formatCompactNumber(total)} units
                </span>
              </div>
            </>
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          {data.slice(0, 5).map((d, i) => {
            const pct = total > 0 ? (d.units / total) * 100 : 0;
            return (
              <div key={d.category} className="group">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                    />
                    <span className="font-medium">{d.category}</span>
                  </span>
                  <span className="font-mono text-muted-foreground">{pct.toFixed(1)}%</span>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.04]">
                  <div
                    className="h-full rounded-full transition-all duration-700"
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
      </CardContent>
    </Card>
  );
}
