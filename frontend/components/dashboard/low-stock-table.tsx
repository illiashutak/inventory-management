import { AlertTriangle, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { LowStockItem } from '@/lib/api';
import { cn } from '@/lib/utils';

interface LowStockTableProps {
  items: LowStockItem[];
}

export function LowStockTable({ items }: LowStockTableProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-semibold tracking-tight">Replenishment Queue</h3>
              {items.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-300 ring-1 ring-rose-500/20">
                  <AlertTriangle className="h-3 w-3" strokeWidth={2.5} />
                  {items.length} critical
                </span>
              )}
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">
              SKUs at or below their safety threshold
            </p>
          </div>
          <button className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
            View all <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center py-12 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-500/20">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 pulse-glow" />
            </div>
            <p className="mt-3 text-sm font-medium">All stock levels healthy</p>
            <p className="text-xs text-muted-foreground">No replenishment required right now.</p>
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 text-left font-medium">SKU</th>
                  <th className="px-4 py-2.5 text-left font-medium">Product</th>
                  <th className="px-4 py-2.5 text-left font-medium">Category</th>
                  <th className="px-4 py-2.5 text-right font-medium">Stock</th>
                  <th className="px-4 py-2.5 text-right font-medium">Safety</th>
                  <th className="px-4 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const ratio = item.safetyStock > 0 ? item.currentStock / item.safetyStock : 0;
                  const isCritical = ratio < 0.5;
                  return (
                    <tr
                      key={item.id}
                      className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3 font-mono text-[12px] text-muted-foreground">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3 font-medium">{item.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{item.category}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {item.currentStock}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                        {item.safetyStock}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1',
                            isCritical
                              ? 'bg-rose-500/10 text-rose-300 ring-rose-500/20'
                              : 'bg-amber-500/10 text-amber-300 ring-amber-500/20',
                          )}
                        >
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              isCritical ? 'bg-rose-400' : 'bg-amber-400',
                            )}
                          />
                          {isCritical ? 'Critical' : 'Low'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
