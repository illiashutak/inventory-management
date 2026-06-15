'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, Plus, Search, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import {
  createTransaction,
  fetchProducts,
  fetchTransactions,
  type CreateTransactionInput,
  type Product,
  type Transaction,
  type TransactionType,
} from '@/lib/api';
import { triggerNotificationsRefresh } from '@/lib/notification-prefs';
import { cn, formatCompactNumber, formatCurrency, formatDate } from '@/lib/utils';
import { useCurrency } from '@/lib/workspace-prefs';

const STORAGE_KEY = 'inventory.transactions.fallback.v1';

function loadFallback(): Transaction[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Transaction[]) : null;
  } catch {
    return null;
  }
}

function saveFallback(transactions: Transaction[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch {}
}

const FALLBACK_PRODUCTS: Product[] = [
  { id: 'p1', sku: 'SKU-001284', name: 'iPad Air 11"',          categoryId: 'c1', currentStock: 6,  safetyStock: 25, purchasePrice: 499, retailPrice: 699 },
  { id: 'p2', sku: 'SKU-003391', name: 'Sony WH-1000XM5',       categoryId: 'c2', currentStock: 14, safetyStock: 30, purchasePrice: 248, retailPrice: 399 },
  { id: 'p3', sku: 'SKU-002817', name: 'Logitech MX Keys S',    categoryId: 'c3', currentStock: 42, safetyStock: 20, purchasePrice: 78,  retailPrice: 119 },
];

function makeFallbackTx(): Transaction[] {
  const now = Date.now();
  return [
    { id: 't1', productId: 'p1', product: FALLBACK_PRODUCTS[0], type: 'INBOUND',  quantity: 240, unitPrice: 499, reference: 'PO-8842', note: 'TechSupply',    occurredAt: new Date(now - 2 * 60_000).toISOString() },
    { id: 't2', productId: 'p2', product: FALLBACK_PRODUCTS[1], type: 'OUTBOUND', quantity: 38,  unitPrice: 399, reference: 'SO-3318', note: 'Northwind',    occurredAt: new Date(now - 14 * 60_000).toISOString() },
    { id: 't3', productId: 'p3', product: FALLBACK_PRODUCTS[2], type: 'INBOUND',  quantity: 120, unitPrice: 78,  reference: 'PO-8839', note: 'Anker Direct', occurredAt: new Date(now - 3 * 3600_000).toISOString() },
    { id: 't4', productId: 'p1', product: FALLBACK_PRODUCTS[0], type: 'OUTBOUND', quantity: 12,  unitPrice: 699, reference: 'SO-3311', note: 'Initech',      occurredAt: new Date(now - 5 * 3600_000).toISOString() },
    { id: 't5', productId: 'p3', product: FALLBACK_PRODUCTS[2], type: 'INBOUND',  quantity: 80,  unitPrice: 78,  reference: 'PO-8835', note: 'Logitech Co.', occurredAt: new Date(now - 26 * 3600_000).toISOString() },
  ];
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

function TransactionsPageInner() {
  const currency = useCurrency();
  const searchParams = useSearchParams();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');

  useEffect(() => {
    setSearch(searchParams.get('q') ?? '');
  }, [searchParams]);
  const [showCreate, setShowCreate] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [tx, p] = await Promise.all([fetchTransactions(200), fetchProducts()]);
      setTransactions(tx);
      setProducts(p);
      setUsingFallback(false);
    } catch {
      setTransactions(loadFallback() ?? makeFallbackTx());
      setProducts(FALLBACK_PRODUCTS);
      setUsingFallback(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (usingFallback && !loading) saveFallback(transactions);
  }, [transactions, usingFallback, loading]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (!q) return true;
      return (
        (t.product?.name ?? '').toLowerCase().includes(q) ||
        (t.product?.sku ?? '').toLowerCase().includes(q) ||
        (t.reference ?? '').toLowerCase().includes(q) ||
        (t.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter]);

  const totals = useMemo(() => {
    let inbound = 0;
    let outbound = 0;
    let inboundValue = 0;
    let outboundValue = 0;
    for (const t of filtered) {
      const v = t.quantity * Number(t.unitPrice ?? 0);
      if (t.type === 'INBOUND') {
        inbound += t.quantity;
        inboundValue += v;
      } else {
        outbound += t.quantity;
        outboundValue += v;
      }
    }
    return { inbound, outbound, inboundValue, outboundValue };
  }, [filtered]);

  async function handleCreate(input: CreateTransactionInput) {
    if (usingFallback) {
      const product = products.find((p) => p.id === input.productId);
      const fake: Transaction = {
        id: crypto.randomUUID(),
        productId: input.productId,
        product,
        type: input.type,
        quantity: input.quantity,
        unitPrice:
          input.unitPrice ??
          Number(input.type === 'INBOUND' ? product?.purchasePrice ?? 0 : product?.retailPrice ?? 0),
        reference: input.reference ?? null,
        note: input.note ?? null,
        occurredAt: new Date().toISOString(),
      };
      setTransactions((prev) => [fake, ...prev]);
      setShowCreate(false);
      return;
    }
    const created = await createTransaction(input);
    setTransactions((prev) => [created, ...prev]);
    void load();
    setShowCreate(false);
    triggerNotificationsRefresh();
  }

  return (
    <div className="space-y-8 p-6 lg:p-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">
            Stock <span className="gradient-text">Movements</span>
          </h1>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Inbound deliveries and outbound shipments across the warehouse.
          </p>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New movement
        </button>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Inbound units"  value={formatCompactNumber(totals.inbound)}      tint="sky" />
        <StatTile label="Outbound units" value={formatCompactNumber(totals.outbound)}     tint="fuchsia" />
        <StatTile label="Inbound value"  value={formatCurrency(totals.inboundValue, currency)}  tint="emerald" />
        <StatTile label="Outbound value" value={formatCurrency(totals.outboundValue, currency)} tint="amber" />
      </section>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by SKU, product, reference..."
                className="h-9 w-full rounded-lg border border-white/5 bg-white/[0.03] pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-violet-500/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div className="inline-flex rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
              {(['all', 'INBOUND', 'OUTBOUND'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium transition-all',
                    typeFilter === t
                      ? 'bg-white/[0.07] text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t === 'all' ? 'All' : t.charAt(0) + t.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 text-left font-medium">Type</th>
                  <th className="px-4 py-2.5 text-left font-medium">Product</th>
                  <th className="px-4 py-2.5 text-left font-medium">Reference</th>
                  <th className="px-4 py-2.5 text-right font-medium">Qty</th>
                  <th className="px-4 py-2.5 text-right font-medium">Unit price</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 text-right font-medium">When</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      Loading movements…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      No movements match your filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => {
                    const isIn = t.type === 'INBOUND';
                    const total = t.quantity * Number(t.unitPrice ?? 0);
                    return (
                      <tr
                        key={t.id}
                        className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]"
                      >
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1',
                              isIn
                                ? 'bg-sky-500/10 text-sky-300 ring-sky-500/20'
                                : 'bg-fuchsia-500/10 text-fuchsia-300 ring-fuchsia-500/20',
                            )}
                          >
                            {isIn ? (
                              <ArrowDownLeft className="h-3 w-3" strokeWidth={2.5} />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" strokeWidth={2.5} />
                            )}
                            {isIn ? 'Inbound' : 'Outbound'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{t.product?.name ?? '—'}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {t.product?.sku ?? '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-muted-foreground">{t.reference ?? '—'}</div>
                          {t.note && (
                            <div className="text-[11px] text-muted-foreground/70">{t.note}</div>
                          )}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-3 text-right font-mono font-semibold',
                            isIn ? 'text-sky-300' : 'text-fuchsia-300',
                          )}
                        >
                          {isIn ? '+' : '−'}
                          {t.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                          {formatCurrency(Number(t.unitPrice ?? 0), currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">{formatCurrency(total, currency)}</td>
                        <td className="px-4 py-3 text-right text-[12px] text-muted-foreground">
                          {formatRelativeTime(t.occurredAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {showCreate && (
        <CreateTransactionModal
          products={products}
          onClose={() => setShowCreate(false)}
          onCreate={handleCreate}
        />
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={null}>
      <TransactionsPageInner />
    </Suspense>
  );
}

function StatTile({
  label,
  value,
  tint,
}: {
  label: string;
  value: string;
  tint: 'sky' | 'fuchsia' | 'emerald' | 'amber';
}) {
  const tints: Record<typeof tint, string> = {
    sky: 'from-sky-500/15 to-sky-500/0 text-sky-200',
    fuchsia: 'from-fuchsia-500/15 to-fuchsia-500/0 text-fuchsia-200',
    emerald: 'from-emerald-500/15 to-emerald-500/0 text-emerald-200',
    amber: 'from-amber-500/15 to-amber-500/0 text-amber-200',
  };
  return (
    <Card>
      <CardContent className={cn('p-5')}>
        <div className={cn('rounded-xl bg-gradient-to-br p-3', tints[tint])}>
          <p className="text-[11px] uppercase tracking-wider opacity-80">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function CreateTransactionModal({
  products,
  onClose,
  onCreate,
}: {
  products: Product[];
  onClose: () => void;
  onCreate: (input: CreateTransactionInput) => Promise<void>;
}) {
  const [form, setForm] = useState<CreateTransactionInput>({
    productId: products[0]?.id ?? '',
    type: 'INBOUND',
    quantity: 1,
    unitPrice: undefined,
    reference: '',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof CreateTransactionInput>(key: K, value: CreateTransactionInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        ...form,
        reference: form.reference || undefined,
        note: form.note || undefined,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-card p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">New movement</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Record inbound or outbound stock activity.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-1">
            {(['INBOUND', 'OUTBOUND'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => update('type', t)}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium transition-all',
                  form.type === t
                    ? t === 'INBOUND'
                      ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/30'
                      : 'bg-fuchsia-500/15 text-fuchsia-200 ring-1 ring-fuchsia-500/30'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t === 'INBOUND' ? (
                  <ArrowDownLeft className="h-4 w-4" strokeWidth={2.5} />
                ) : (
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
                )}
                {t === 'INBOUND' ? 'Inbound' : 'Outbound'}
              </button>
            ))}
          </div>

          <Field label="Product" required>
            <select
              required
              value={form.productId}
              onChange={(e) => update('productId', e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Select a product…
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantity" required>
              <input
                required
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) => update('quantity', Number(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Unit price (optional)">
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.unitPrice ?? ''}
                onChange={(e) =>
                  update('unitPrice', e.target.value === '' ? undefined : Number(e.target.value))
                }
                placeholder="Defaults from product"
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Reference">
            <input
              value={form.reference ?? ''}
              onChange={(e) => update('reference', e.target.value)}
              placeholder="PO-1234, SO-5678"
              className={inputClass}
            />
          </Field>

          <Field label="Note">
            <textarea
              rows={2}
              value={form.note ?? ''}
              onChange={(e) => update('note', e.target.value)}
              className={cn(inputClass, 'resize-none')}
              placeholder="Optional"
            />
          </Field>
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-white/10 bg-white/[0.02] px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40 disabled:opacity-60"
          >
            {submitting ? 'Saving…' : 'Record movement'}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputClass =
  'h-9 w-full rounded-lg border border-white/5 bg-white/[0.03] px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-violet-500/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-violet-500/20';

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
        {required && <span className="text-rose-300"> *</span>}
      </span>
      {children}
    </label>
  );
}
