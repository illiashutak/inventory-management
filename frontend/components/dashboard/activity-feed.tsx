import { ArrowDownLeft, ArrowUpRight, PackageSearch } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { Transaction } from '@/lib/api';
import { formatDate } from '@/lib/utils';

interface ActivityFeedProps {
  items: Transaction[];
}

function formatRelativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

export function ActivityFeed({ items }: ActivityFeedProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight">Recent Activity</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">Latest warehouse movements</p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 flex flex-col items-center justify-center py-10 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.04]">
              <PackageSearch className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm font-medium">No movements yet</p>
            <p className="text-xs text-muted-foreground">
              Record inbound or outbound stock to see it here.
            </p>
          </div>
        ) : (
          <ul className="mt-5 space-y-1">
            {items.map((it, idx) => {
              const isLast = idx === items.length - 1;
              const isIn = it.type === 'INBOUND';
              const styles = isIn
                ? { Icon: ArrowDownLeft, color: 'text-sky-300', ring: 'ring-sky-500/20', bg: 'bg-sky-500/10' }
                : { Icon: ArrowUpRight, color: 'text-fuchsia-300', ring: 'ring-fuchsia-500/20', bg: 'bg-fuchsia-500/10' };
              const Icon = styles.Icon;
              const productName = it.product?.name ?? 'Unknown product';
              const productSku = it.product?.sku ?? '—';
              const refOrNote = it.reference
                ? it.note
                  ? `${it.reference} · ${it.note}`
                  : it.reference
                : it.note ?? productSku;

              return (
                <li key={it.id} className="relative flex gap-4 py-2.5">
                  {!isLast && (
                    <span className="absolute left-[18px] top-10 h-[calc(100%-1rem)] w-px bg-white/[0.06]" />
                  )}
                  <div
                    className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ${styles.ring} ${styles.bg}`}
                  >
                    <Icon className={`h-4 w-4 ${styles.color}`} strokeWidth={2.25} />
                  </div>
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{productName}</p>
                      <p className="truncate text-[12px] text-muted-foreground">{refOrNote}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${styles.color}`}>
                        {isIn ? '+' : '−'}
                        {it.quantity}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatRelativeTime(it.occurredAt)}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
