'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Boxes, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import {
  createCategory,
  createProduct,
  deleteProduct,
  fetchCategories,
  fetchProducts,
  updateProduct,
  type Category,
  type CreateProductInput,
  type Product,
} from '@/lib/api';
import { triggerNotificationsRefresh } from '@/lib/notification-prefs';
import { cn, formatCurrency } from '@/lib/utils';
import { getWorkspacePrefs, useCurrency } from '@/lib/workspace-prefs';

const STORAGE_KEY = 'inventory.products.fallback.v1';

function loadFallback(): Product[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Product[]) : null;
  } catch {
    return null;
  }
}

function saveFallback(products: Product[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
  } catch {}
}

const FALLBACK_CATEGORIES: Category[] = [
  { id: 'c1', name: 'Electronics' },
  { id: 'c2', name: 'Audio' },
  { id: 'c3', name: 'Peripherals' },
  { id: 'c4', name: 'Storage' },
  { id: 'c5', name: 'Accessories' },
  { id: 'c6', name: 'Apparel' },
  { id: 'c7', name: 'Groceries' },
  { id: 'c8', name: 'Home & Garden' },
  { id: 'c9', name: 'Books' },
  { id: 'c10', name: 'Sports' },
];

const FALLBACK_PRODUCTS: Product[] = [
  { id: 'p1', sku: 'SKU-001284', name: 'iPad Air 11"',          categoryId: 'c1', category: FALLBACK_CATEGORIES[0], currentStock: 6,  safetyStock: 25, purchasePrice: 499, retailPrice: 699 },
  { id: 'p2', sku: 'SKU-003391', name: 'Sony WH-1000XM5',       categoryId: 'c2', category: FALLBACK_CATEGORIES[1], currentStock: 14, safetyStock: 30, purchasePrice: 248, retailPrice: 399 },
  { id: 'p3', sku: 'SKU-002817', name: 'Logitech MX Keys S',    categoryId: 'c3', category: FALLBACK_CATEGORIES[2], currentStock: 42, safetyStock: 20, purchasePrice: 78,  retailPrice: 119 },
  { id: 'p4', sku: 'SKU-006622', name: 'Samsung T7 Shield 2TB', categoryId: 'c4', category: FALLBACK_CATEGORIES[3], currentStock: 18, safetyStock: 40, purchasePrice: 120, retailPrice: 179 },
  { id: 'p5', sku: 'SKU-004118', name: 'Anker 737 Power Bank',  categoryId: 'c5', category: FALLBACK_CATEGORIES[4], currentStock: 4,  safetyStock: 35, purchasePrice: 92,  retailPrice: 149 },
  { id: 'p6', sku: 'SKU-007731', name: 'Keychron Q1 Pro',       categoryId: 'c3', category: FALLBACK_CATEGORIES[2], currentStock: 33, safetyStock: 15, purchasePrice: 159, retailPrice: 219 },
];

function ProductsPageInner() {
  const currency = useCurrency();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  useEffect(() => {
    setSearch(searchParams.get('q') ?? '');
  }, [searchParams]);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function load() {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([fetchProducts(), fetchCategories()]);
      setProducts(p);
      setCategories(c);
      setUsingFallback(false);
    } catch {
      setProducts(loadFallback() ?? FALLBACK_PRODUCTS);
      setCategories(FALLBACK_CATEGORIES);
      setUsingFallback(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (usingFallback && !loading) saveFallback(products);
  }, [products, usingFallback, loading]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const totalUnits = filtered.reduce((s, p) => s + (p.currentStock ?? 0), 0);
  const totalValue = filtered.reduce(
    (s, p) => s + (p.currentStock ?? 0) * Number(p.purchasePrice ?? 0),
    0,
  );

  async function performDelete(product: Product) {
    setDeleting(true);
    try {
      if (!usingFallback) {
        await deleteProduct(product.id);
      }
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      setToast({ kind: 'success', text: `Deleted "${product.name}".` });
      setConfirmDelete(null);
      triggerNotificationsRefresh();
    } catch (err) {
      setToast({ kind: 'error', text: `Failed to delete: ${(err as Error).message}` });
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateCategory(name: string): Promise<Category> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Category name is required');
    if (usingFallback) {
      const fake: Category = { id: crypto.randomUUID(), name: trimmed };
      setCategories((prev) => [...prev, fake]);
      return fake;
    }
    const created = await createCategory({ name: trimmed });
    setCategories((prev) => [...prev, created]);
    triggerNotificationsRefresh();
    return created;
  }

  async function handleCreate(input: CreateProductInput) {
    if (usingFallback) {
      const cat = categories.find((c) => c.id === input.categoryId);
      const fake: Product = {
        id: crypto.randomUUID(),
        sku: input.sku,
        name: input.name,
        description: input.description ?? null,
        categoryId: input.categoryId,
        category: cat,
        currentStock: input.currentStock ?? 0,
        safetyStock: input.safetyStock,
        purchasePrice: input.purchasePrice,
        retailPrice: input.retailPrice,
      };
      setProducts((prev) => [fake, ...prev]);
      setShowCreate(false);
      setToast({ kind: 'success', text: `Created "${fake.name}".` });
      return;
    }
    const created = await createProduct(input);
    setProducts((prev) => [created, ...prev]);
    setShowCreate(false);
    setToast({ kind: 'success', text: `Created "${created.name}".` });
    triggerNotificationsRefresh();
  }

  async function handleUpdate(id: string, input: CreateProductInput) {
    const cat = categories.find((c) => c.id === input.categoryId);
    if (usingFallback) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                sku: input.sku,
                name: input.name,
                description: input.description ?? null,
                categoryId: input.categoryId,
                category: cat,
                currentStock: input.currentStock ?? p.currentStock,
                safetyStock: input.safetyStock,
                purchasePrice: input.purchasePrice,
                retailPrice: input.retailPrice,
              }
            : p,
        ),
      );
      setEditing(null);
      setToast({ kind: 'success', text: `Updated "${input.name}".` });
      return;
    }
    const updated = await updateProduct(id, input);
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updated, category: cat ?? p.category } : p)),
    );
    setEditing(null);
    setToast({ kind: 'success', text: `Updated "${updated.name}".` });
    triggerNotificationsRefresh();
  }

  return (
    <div className="space-y-8 p-6 lg:p-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">
            <span className="gradient-text">Products</span>
          </h1>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Manage your catalog — {filtered.length} SKUs · {totalUnits.toLocaleString()} units ·{' '}
            <span className="font-medium text-emerald-300">{formatCurrency(totalValue, currency)}</span> in
            inventory value.
          </p>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New product
        </button>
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
                placeholder="Search by name, SKU, description..."
                className="h-9 w-full rounded-lg border border-white/5 bg-white/[0.03] pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-violet-500/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
              <button
                onClick={() => setCategoryFilter('all')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                  categoryFilter === 'all'
                    ? 'bg-white/[0.07] text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategoryFilter(c.id)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                    categoryFilter === c.id
                      ? 'bg-white/[0.07] text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 text-left font-medium">SKU</th>
                  <th className="px-4 py-2.5 text-left font-medium">Product</th>
                  <th className="px-4 py-2.5 text-left font-medium">Category</th>
                  <th className="px-4 py-2.5 text-right font-medium">Stock</th>
                  <th className="px-4 py-2.5 text-right font-medium">Safety</th>
                  <th className="px-4 py-2.5 text-right font-medium">Cost</th>
                  <th className="px-4 py-2.5 text-right font-medium">Retail</th>
                  <th className="px-4 py-2.5 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                      Loading products…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <div className="grid h-12 w-12 mx-auto place-items-center rounded-full bg-white/[0.04]">
                        <Boxes className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <p className="mt-3 text-sm font-medium">No products match your filters</p>
                      <p className="text-xs text-muted-foreground">Try clearing the search or category filter.</p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const low = p.currentStock <= p.safetyStock;
                    return (
                      <tr
                        key={p.id}
                        className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]"
                      >
                        <td className="px-4 py-3 font-mono text-[12px] text-muted-foreground">
                          {p.sku}
                        </td>
                        <td className="px-4 py-3 font-medium">{p.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {p.category?.name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={cn(
                              'font-mono font-semibold',
                              low ? 'text-rose-300' : 'text-foreground',
                            )}
                          >
                            {p.currentStock}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                          {p.safetyStock}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-muted-foreground">
                          {formatCurrency(Number(p.purchasePrice), currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {formatCurrency(Number(p.retailPrice), currency)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setEditing(p)}
                              className="inline-grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirmDelete(p)}
                              className="inline-grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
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
        <ProductModal
          mode="create"
          categories={categories}
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
          onCreateCategory={handleCreateCategory}
        />
      )}
      {editing && (
        <ProductModal
          mode="edit"
          categories={categories}
          initial={editing}
          onClose={() => setEditing(null)}
          onSubmit={(input) => handleUpdate(editing.id, input)}
          onCreateCategory={handleCreateCategory}
        />
      )}

      {confirmDelete && (
        <ConfirmDeleteModal
          product={confirmDelete}
          loading={deleting}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => void performDelete(confirmDelete)}
        />
      )}

      {toast && (
        <div
          className={cn(
            'fixed bottom-6 right-6 z-50 max-w-sm rounded-lg px-4 py-3 text-sm shadow-2xl ring-1 backdrop-blur-md',
            toast.kind === 'success'
              ? 'bg-emerald-500/10 text-emerald-200 ring-emerald-500/30'
              : 'bg-rose-500/10 text-rose-200 ring-rose-500/30',
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={null}>
      <ProductsPageInner />
    </Suspense>
  );
}

function ConfirmDeleteModal({
  product,
  loading,
  onCancel,
  onConfirm,
}: {
  product: Product;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={loading ? undefined : onCancel} />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-card p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-500/10 ring-1 ring-rose-500/20">
            <Trash2 className="h-5 w-5 text-rose-300" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold tracking-tight">Delete product?</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              <span className="font-medium text-foreground">{product.name}</span>{' '}
              <span className="font-mono text-[12px]">({product.sku})</span> will be permanently removed.
              Related stock movements will be cascaded.
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="h-9 rounded-lg border border-white/10 bg-white/[0.02] px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-rose-500/90 px-4 text-sm font-medium text-white shadow-lg shadow-rose-500/20 transition-all hover:bg-rose-500 disabled:opacity-60"
          >
            {loading ? 'Deleting…' : 'Delete product'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductModal({
  mode,
  categories,
  initial,
  onClose,
  onSubmit,
  onCreateCategory,
}: {
  mode: 'create' | 'edit';
  categories: Category[];
  initial?: Product;
  onClose: () => void;
  onSubmit: (input: CreateProductInput) => Promise<void>;
  onCreateCategory: (name: string) => Promise<Category>;
}) {
  const [form, setForm] = useState<CreateProductInput>(
    initial
      ? {
          sku: initial.sku,
          name: initial.name,
          description: initial.description ?? '',
          categoryId: initial.categoryId,
          currentStock: initial.currentStock,
          safetyStock: initial.safetyStock,
          purchasePrice: Number(initial.purchasePrice),
          retailPrice: Number(initial.retailPrice),
        }
      : {
          sku: '',
          name: '',
          description: '',
          categoryId: categories[0]?.id ?? '',
          currentStock: 0,
          safetyStock: getWorkspacePrefs().lowStockThreshold,
          purchasePrice: 0,
          retailPrice: 0,
        },
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNewCategory, setShowNewCategory] = useState(categories.length === 0);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const isEdit = mode === 'edit';

  async function handleAddCategory() {
    const name = newCategoryName.trim();
    if (!name) return;
    setCreatingCategory(true);
    setError(null);
    try {
      const created = await onCreateCategory(name);
      setForm((prev) => ({ ...prev, categoryId: created.id }));
      setNewCategoryName('');
      setShowNewCategory(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreatingCategory(false);
    }
  }

  function update<K extends keyof CreateProductInput>(key: K, value: CreateProductInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.categoryId) {
      setError('Please select or create a category first.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payload: CreateProductInput = {
        ...form,
        sku: form.sku.trim(),
        name: form.name.trim(),
        description: form.description?.trim() || undefined,
      };
      await onSubmit(payload);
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
            <h3 className="text-lg font-semibold tracking-tight">
              {isEdit ? 'Edit product' : 'New product'}
            </h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {isEdit ? 'Update item details.' : 'Add an item to your catalog.'}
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

        <div className="mt-5 grid grid-cols-2 gap-3">
          <Field label="SKU" required>
            <input
              required
              value={form.sku}
              onChange={(e) => update('sku', e.target.value)}
              className={inputClass}
              placeholder="SKU-000001"
            />
          </Field>
          <Field label="Category" required>
            {showNewCategory ? (
              <div className="flex items-center gap-1.5">
                <input
                  autoFocus
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddCategory();
                    }
                  }}
                  placeholder="New category name"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={creatingCategory || !newCategoryName.trim()}
                  className="h-9 shrink-0 rounded-lg bg-violet-500/20 px-2.5 text-xs font-medium text-violet-200 ring-1 ring-violet-500/30 transition-colors hover:bg-violet-500/30 disabled:opacity-50"
                >
                  {creatingCategory ? '…' : 'Add'}
                </button>
                {categories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCategory(false);
                      setNewCategoryName('');
                    }}
                    className="h-9 shrink-0 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) => update('categoryId', e.target.value)}
                  className={inputClass}
                >
                  <option value="" disabled>
                    Select…
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewCategory(true)}
                  title="New category"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/5 bg-white/[0.03] text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </Field>
          <Field label="Name" required full>
            <input
              required
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              className={inputClass}
              placeholder="Product name"
            />
          </Field>
          <Field label="Description" full>
            <textarea
              rows={2}
              value={form.description ?? ''}
              onChange={(e) => update('description', e.target.value)}
              className={cn(inputClass, 'resize-none')}
              placeholder="Optional"
            />
          </Field>
          <Field label="Starting stock">
            <NumberInput
              min={0}
              value={form.currentStock ?? 0}
              onChange={(v) => update('currentStock', v)}
              placeholder="0"
              className={inputClass}
            />
          </Field>
          <Field label="Safety stock" required>
            <NumberInput
              required
              min={0}
              value={form.safetyStock}
              onChange={(v) => update('safetyStock', v)}
              placeholder="0"
              className={inputClass}
            />
          </Field>
          <Field label="Purchase price" required>
            <NumberInput
              required
              min={0}
              step="0.01"
              value={form.purchasePrice}
              onChange={(v) => update('purchasePrice', v)}
              placeholder="0.00"
              className={inputClass}
            />
          </Field>
          <Field label="Retail price" required>
            <NumberInput
              required
              min={0}
              step="0.01"
              value={form.retailPrice}
              onChange={(v) => update('retailPrice', v)}
              placeholder="0.00"
              className={inputClass}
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
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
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
  full,
  children,
}: {
  label: string;
  required?: boolean;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', full && 'col-span-2')}>
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
        {required && <span className="text-rose-300"> *</span>}
      </span>
      {children}
    </label>
  );
}

function NumberInput({
  value,
  onChange,
  ...rest
}: {
  value: number;
  onChange: (v: number) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const [text, setText] = useState<string>(value === 0 ? '' : String(value));

  return (
    <input
      type="number"
      value={text}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        if (v === '' || v === '-' || v === '.') {
          onChange(0);
          return;
        }
        const n = Number(v);
        if (!Number.isNaN(n)) onChange(n);
      }}
      {...rest}
    />
  );
}
