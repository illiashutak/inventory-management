'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, Boxes, Search, X } from 'lucide-react';
import {
  fetchProducts,
  fetchTransactions,
  type Product,
  type Transaction,
} from '@/lib/api';
import { cn } from '@/lib/utils';

const PRODUCTS_FALLBACK_KEY = 'inventory.products.fallback.v1';
const TX_FALLBACK_KEY = 'inventory.transactions.fallback.v1';
const MAX_PER_GROUP = 6;

type ResultItem = {
  kind: 'product' | 'movement';
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

function readFallback<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function GlobalSearch() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Transaction[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);

  async function ensureLoaded() {
    if (loaded || loading) return;
    setLoading(true);
    try {
      const [p, t] = await Promise.all([fetchProducts(), fetchTransactions(200)]);
      setProducts(p);
      setMovements(t);
    } catch {
      setProducts(readFallback<Product>(PRODUCTS_FALLBACK_KEY));
      setMovements(readFallback<Transaction>(TX_FALLBACK_KEY));
    } finally {
      setLoaded(true);
      setLoading(false);
    }
  }

  const results = useMemo<ResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const productMatches: ResultItem[] = products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q),
      )
      .slice(0, MAX_PER_GROUP)
      .map((p) => ({
        kind: 'product',
        id: p.id,
        title: p.name,
        subtitle: `${p.sku} · ${p.category?.name ?? 'Uncategorized'}`,
        href: `/products?q=${encodeURIComponent(p.sku)}`,
      }));

    const movementMatches: ResultItem[] = movements
      .filter(
        (t) =>
          (t.reference ?? '').toLowerCase().includes(q) ||
          (t.note ?? '').toLowerCase().includes(q) ||
          (t.product?.name ?? '').toLowerCase().includes(q) ||
          (t.product?.sku ?? '').toLowerCase().includes(q),
      )
      .slice(0, MAX_PER_GROUP)
      .map((t) => {
        const isIn = t.type === 'INBOUND';
        const key = t.reference || t.product?.sku || t.product?.name || '';
        return {
          kind: 'movement',
          id: t.id,
          title: t.reference || `${isIn ? 'Inbound' : 'Outbound'} movement`,
          subtitle: `${isIn ? 'Inbound' : 'Outbound'} · ${t.quantity} × ${
            t.product?.name ?? t.product?.sku ?? '—'
          }`,
          href: `/transactions?q=${encodeURIComponent(key)}`,
        };
      });

    return [...productMatches, ...movementMatches];
  }, [query, products, movements]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  function go(item: ResultItem) {
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      const item = results[active];
      if (item) {
        e.preventDefault();
        go(item);
      }
    } else if (e.key === 'Escape') {
      if (query) setQuery('');
      else {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
  }

  const showDropdown = open && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-xs md:w-80">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        placeholder="Search products, SKUs, orders..."
        autoComplete="off"
        onFocus={() => {
          void ensureLoaded();
          if (query.trim()) setOpen(true);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(e.target.value.trim().length > 0);
          void ensureLoaded();
        }}
        onKeyDown={onKeyDown}
        className="h-9 w-full rounded-lg border border-white/5 bg-white/[0.03] pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-violet-500/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            inputRef.current?.focus();
          }}
          className="absolute right-2.5 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-white/10 bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {loading && results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No matches for “{query.trim()}”.
            </p>
          ) : (
            results.map((item, i) => {
              const isProduct = item.kind === 'product';
              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(item)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                    i === active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1',
                      isProduct
                        ? 'bg-violet-500/10 text-violet-300 ring-violet-500/20'
                        : 'bg-sky-500/10 text-sky-300 ring-sky-500/20',
                    )}
                  >
                    {isProduct ? (
                      <Boxes className="h-4 w-4" />
                    ) : item.subtitle.startsWith('Inbound') ? (
                      <ArrowDownLeft className="h-4 w-4" strokeWidth={2.5} />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {item.title}
                    </span>
                    <span className="block truncate text-[12px] text-muted-foreground">
                      {item.subtitle}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground/60">
                    {isProduct ? 'Product' : 'Movement'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
