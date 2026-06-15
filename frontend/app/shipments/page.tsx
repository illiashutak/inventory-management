'use client';

import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Truck, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { getWorkspacePrefs, useCurrency } from '@/lib/workspace-prefs';

type ShipmentStatus = 'PENDING' | 'IN_TRANSIT' | 'DELIVERED' | 'DELAYED';

interface Shipment {
  id: string;
  reference: string;
  carrier: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  units: number;
  value: number;
  eta: string;
  updatedAt: string;
}

const STORAGE_KEY = 'inventory.shipments.v1';

const SEED: Shipment[] = [
  { id: 's1', reference: 'SH-10421', carrier: 'FedEx',  origin: 'Shenzhen, CN',    destination: 'Los Angeles, US', status: 'IN_TRANSIT', units: 480, value: 124_800, eta: '2026-05-28', updatedAt: '2026-05-23T10:14:00Z' },
  { id: 's2', reference: 'SH-10422', carrier: 'DHL',    origin: 'Hamburg, DE',     destination: 'New York, US',    status: 'PENDING',    units: 240, value:  62_400, eta: '2026-06-02', updatedAt: '2026-05-23T08:45:00Z' },
  { id: 's3', reference: 'SH-10418', carrier: 'UPS',    origin: 'Memphis, US',     destination: 'Seattle, US',     status: 'DELIVERED',  units: 120, value:  18_900, eta: '2026-05-22', updatedAt: '2026-05-22T17:02:00Z' },
  { id: 's4', reference: 'SH-10420', carrier: 'Maersk', origin: 'Rotterdam, NL',   destination: 'Newark, US',      status: 'DELAYED',    units: 1100, value: 312_000, eta: '2026-05-30', updatedAt: '2026-05-23T06:30:00Z' },
  { id: 's5', reference: 'SH-10417', carrier: 'FedEx',  origin: 'Tokyo, JP',       destination: 'San Francisco, US', status: 'DELIVERED', units: 80, value: 41_200, eta: '2026-05-21', updatedAt: '2026-05-21T11:45:00Z' },
  { id: 's6', reference: 'SH-10423', carrier: 'DHL',    origin: 'Mumbai, IN',      destination: 'London, GB',      status: 'IN_TRANSIT', units: 300, value:  48_000, eta: '2026-05-29', updatedAt: '2026-05-23T04:18:00Z' },
];

const STATUS_META: Record<ShipmentStatus, { label: string; tint: string; dot: string }> = {
  PENDING:    { label: 'Pending',     tint: 'bg-slate-500/10 text-slate-300 ring-slate-500/20',     dot: 'bg-slate-400' },
  IN_TRANSIT: { label: 'In transit',  tint: 'bg-sky-500/10 text-sky-300 ring-sky-500/20',           dot: 'bg-sky-400' },
  DELIVERED:  { label: 'Delivered',   tint: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/20', dot: 'bg-emerald-400' },
  DELAYED:    { label: 'Delayed',     tint: 'bg-rose-500/10 text-rose-300 ring-rose-500/20',         dot: 'bg-rose-400' },
};

function loadShipments(): Shipment[] {
  if (typeof window === 'undefined') return SEED;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return SEED;
    return parsed as Shipment[];
  } catch {
    return SEED;
  }
}

function saveShipments(shipments: Shipment[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(shipments));
  } catch {}
}

export default function ShipmentsPage() {
  const currency = useCurrency();
  const [shipments, setShipments] = useState<Shipment[]>(SEED);
  const [hydrated, setHydrated] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ShipmentStatus>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Shipment | null>(null);

  useEffect(() => {
    setShipments(loadShipments());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveShipments(shipments);
  }, [shipments, hydrated]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shipments.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.reference.toLowerCase().includes(q) ||
        s.carrier.toLowerCase().includes(q) ||
        s.origin.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q)
      );
    });
  }, [shipments, search, statusFilter]);

  const counts = useMemo(() => {
    const c: Record<ShipmentStatus, number> = { PENDING: 0, IN_TRANSIT: 0, DELIVERED: 0, DELAYED: 0 };
    for (const s of shipments) c[s.status]++;
    return c;
  }, [shipments]);

  function handleCreate(s: Omit<Shipment, 'id' | 'updatedAt'>) {
    const created: Shipment = {
      ...s,
      id: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    };
    setShipments((prev) => [created, ...prev]);
    setShowCreate(false);
  }

  function handleUpdate(updated: Shipment) {
    setShipments((prev) =>
      prev.map((s) => (s.id === updated.id ? { ...updated, updatedAt: new Date().toISOString() } : s)),
    );
    setEditing(null);
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this shipment?')) return;
    setShipments((prev) => prev.filter((s) => s.id !== id));
  }

  function advanceStatus(id: string) {
    const order: ShipmentStatus[] = ['PENDING', 'IN_TRANSIT', 'DELIVERED'];
    setShipments((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const idx = order.indexOf(s.status);
        const next = idx === -1 || idx === order.length - 1 ? s.status : order[idx + 1];
        return { ...s, status: next, updatedAt: new Date().toISOString() };
      }),
    );
  }

  return (
    <div className="space-y-8 p-6 lg:p-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">
            <span className="gradient-text">Shipments</span>
          </h1>
          <p className="max-w-xl text-[15px] text-muted-foreground">
            Track active deliveries and incoming containers across carriers.
          </p>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New shipment
        </button>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(['PENDING', 'IN_TRANSIT', 'DELIVERED', 'DELAYED'] as ShipmentStatus[]).map((s) => (
          <Card key={s}>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {STATUS_META[s].label}
                </p>
                <p className="mt-1 text-2xl font-semibold tracking-tight">{counts[s]}</p>
              </div>
              <span className={cn('h-2.5 w-2.5 rounded-full', STATUS_META[s].dot)} />
            </CardContent>
          </Card>
        ))}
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
                placeholder="Search by reference, carrier, route..."
                className="h-9 w-full rounded-lg border border-white/5 bg-white/[0.03] pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-violet-500/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div className="inline-flex rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
              {(['all', 'PENDING', 'IN_TRANSIT', 'DELIVERED', 'DELAYED'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                    statusFilter === s
                      ? 'bg-white/[0.07] text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {s === 'all' ? 'All' : STATUS_META[s].label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-white/[0.06]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 text-left font-medium">Reference</th>
                  <th className="px-4 py-2.5 text-left font-medium">Carrier</th>
                  <th className="px-4 py-2.5 text-left font-medium">Route</th>
                  <th className="px-4 py-2.5 text-right font-medium">Units</th>
                  <th className="px-4 py-2.5 text-right font-medium">Value</th>
                  <th className="px-4 py-2.5 text-right font-medium">ETA</th>
                  <th className="px-4 py-2.5 text-right font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <div className="grid h-12 w-12 mx-auto place-items-center rounded-full bg-white/[0.04]">
                        <Truck className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <p className="mt-3 text-sm font-medium">No shipments to show</p>
                      <p className="text-xs text-muted-foreground">
                        Try a different filter or add a new shipment.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => {
                    const meta = STATUS_META[s.status];
                    return (
                      <tr
                        key={s.id}
                        className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.02]"
                      >
                        <td className="px-4 py-3 font-mono text-[12px] text-muted-foreground">
                          {s.reference}
                        </td>
                        <td className="px-4 py-3 font-medium">{s.carrier}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          <div className="text-foreground">{s.origin}</div>
                          <div className="text-[11px] text-muted-foreground/70">→ {s.destination}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">{s.units.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-mono">{formatCurrency(s.value, currency)}</td>
                        <td className="px-4 py-3 text-right text-[12px] text-muted-foreground">
                          {formatDate(s.eta, { month: 'short', day: 'numeric' })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => advanceStatus(s.id)}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 transition-opacity hover:opacity-80',
                              meta.tint,
                            )}
                            title={
                              s.status === 'DELIVERED' || s.status === 'DELAYED'
                                ? meta.label
                                : 'Advance status'
                            }
                          >
                            <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
                            {meta.label}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setEditing(s)}
                              className="inline-grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(s.id)}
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
        <ShipmentModal
          mode="create"
          onClose={() => setShowCreate(false)}
          onSubmit={(data) => handleCreate(data)}
        />
      )}
      {editing && (
        <ShipmentModal
          mode="edit"
          initial={editing}
          onClose={() => setEditing(null)}
          onSubmit={(data) => handleUpdate({ ...editing, ...data })}
        />
      )}
    </div>
  );
}

function ShipmentModal({
  mode,
  initial,
  onClose,
  onSubmit,
}: {
  mode: 'create' | 'edit';
  initial?: Shipment;
  onClose: () => void;
  onSubmit: (s: Omit<Shipment, 'id' | 'updatedAt'>) => void;
}) {
  const [form, setForm] = useState<Omit<Shipment, 'id' | 'updatedAt'>>(
    initial
      ? {
          reference: initial.reference,
          carrier: initial.carrier,
          origin: initial.origin,
          destination: initial.destination,
          status: initial.status,
          units: initial.units,
          value: initial.value,
          eta: initial.eta,
        }
      : {
          reference: `SH-${Math.floor(10_000 + Math.random() * 90_000)}`,
          carrier: 'FedEx',
          origin: '',
          destination: '',
          status: 'PENDING',
          units: 0,
          value: 0,
          eta: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
        },
  );

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit(form);
  }

  const isEdit = mode === 'edit';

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
              {isEdit ? 'Edit shipment' : 'New shipment'}
            </h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {isEdit
                ? 'Update shipment details.'
                : 'Schedule an outbound or inbound shipment.'}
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
          <Field label="Reference" required>
            <input
              required
              value={form.reference}
              onChange={(e) => update('reference', e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Carrier" required>
            <select
              required
              value={form.carrier}
              onChange={(e) => update('carrier', e.target.value)}
              className={inputClass}
            >
              {['FedEx', 'UPS', 'DHL', 'Maersk', 'USPS', 'Other'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Origin" required>
            <input
              required
              value={form.origin}
              onChange={(e) => update('origin', e.target.value)}
              placeholder="City, Country"
              className={inputClass}
            />
          </Field>
          <Field label="Destination" required>
            <input
              required
              value={form.destination}
              onChange={(e) => update('destination', e.target.value)}
              placeholder="City, Country"
              className={inputClass}
            />
          </Field>
          <Field label="Units" required>
            <input
              required
              type="number"
              min={0}
              value={form.units}
              onChange={(e) => update('units', Number(e.target.value))}
              className={inputClass}
            />
          </Field>
          <Field label={`Value (${getWorkspacePrefs().currency})`} required>
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={form.value}
              onChange={(e) => update('value', Number(e.target.value))}
              className={inputClass}
            />
          </Field>
          <Field label="ETA" required>
            <input
              required
              type="date"
              value={form.eta}
              onChange={(e) => update('eta', e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Status">
            <select
              value={form.status}
              onChange={(e) => update('status', e.target.value as ShipmentStatus)}
              className={inputClass}
            >
              {(['PENDING', 'IN_TRANSIT', 'DELIVERED', 'DELAYED'] as ShipmentStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
          </Field>
        </div>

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
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
          >
            {isEdit ? 'Save changes' : 'Create shipment'}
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
