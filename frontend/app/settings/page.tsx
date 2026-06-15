'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Check,
  Info,
  Monitor,
  PackagePlus,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  type Category,
} from '@/lib/api';
import {
  DEFAULT_PREFS,
  ensureDesktopPermission,
  playNotificationChime,
  triggerNotificationsRefresh,
  type NotificationChannel,
  useNotificationPrefs,
} from '@/lib/notification-prefs';
import { cn } from '@/lib/utils';
import {
  CURRENCY_OPTIONS,
  TIMEZONE_OPTIONS,
  useWorkspacePrefs,
  type CurrencyCode,
  type Timezone,
} from '@/lib/workspace-prefs';

const FALLBACK_CATEGORIES: Category[] = [
  { id: 'c1', name: 'Electronics', description: 'Tablets, phones, laptops' },
  { id: 'c2', name: 'Audio',       description: 'Headphones, speakers, microphones' },
  { id: 'c3', name: 'Peripherals', description: 'Keyboards, mice, webcams' },
  { id: 'c4', name: 'Storage',     description: 'SSDs, HDDs, flash drives' },
  { id: 'c5', name: 'Accessories', description: 'Cables, adapters, mounts' },
];

const SECTIONS = [
  { id: 'profile',     label: 'Profile' },
  { id: 'workspace',   label: 'Workspace' },
  { id: 'categories',  label: 'Categories' },
  { id: 'notifications', label: 'Notifications' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

export default function SettingsPage() {
  const [section, setSection] = useState<SectionId>('profile');

  return (
    <div className="space-y-8 p-6 lg:p-10">
      <section className="space-y-2">
        <h1 className="text-4xl font-semibold tracking-tight lg:text-5xl">
          <span className="gradient-text">Settings</span>
        </h1>
        <p className="max-w-xl text-[15px] text-muted-foreground">
          Manage your profile, workspace, and warehouse-wide preferences.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={cn(
                'w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                section === s.id
                  ? 'bg-white/[0.04] text-foreground'
                  : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground',
              )}
            >
              {s.label}
            </button>
          ))}
        </aside>

        <div>
          {section === 'profile' && <ProfileSection />}
          {section === 'workspace' && <WorkspaceSection />}
          {section === 'categories' && <CategoriesSection />}
          {section === 'notifications' && <NotificationsSection />}
        </div>
      </div>
    </div>
  );
}

function ProfileSection() {
  const [prefs, setPrefs] = useWorkspacePrefs();
  const [name, setName] = useState(prefs.profileName);
  const [email, setEmail] = useState(prefs.profileEmail);
  const [role, setRole] = useState(prefs.profileRole);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(prefs.profileName);
    setEmail(prefs.profileEmail);
    setRole(prefs.profileRole);
  }, [prefs.profileName, prefs.profileEmail, prefs.profileRole]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setPrefs({ ...prefs, profileName: name, profileEmail: email, profileRole: role });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight">Profile</h3>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Personal details visible across the workspace.
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-5 grid gap-3 sm:grid-cols-2">
          <Field label="Full name">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Role" full>
            <input value={role} onChange={(e) => setRole(e.target.value)} className={inputClass} />
          </Field>

          <div className="col-span-full flex items-center justify-end gap-3">
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Saved
              </span>
            )}
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
            >
              Save changes
            </button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function WorkspaceSection() {
  const [prefs, setPrefs] = useWorkspacePrefs();
  const [name, setName] = useState(prefs.workspaceName);
  const [currency, setCurrency] = useState<CurrencyCode>(prefs.currency);
  const [timezone, setTimezone] = useState<Timezone>(prefs.timezone);
  const [lowThreshold, setLowThreshold] = useState(prefs.lowStockThreshold);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(prefs.workspaceName);
    setCurrency(prefs.currency);
    setTimezone(prefs.timezone);
    setLowThreshold(prefs.lowStockThreshold);
  }, [prefs.workspaceName, prefs.currency, prefs.timezone, prefs.lowStockThreshold]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setPrefs({
      ...prefs,
      workspaceName: name.trim() || prefs.workspaceName,
      currency,
      timezone,
      lowStockThreshold: Math.max(0, Math.floor(lowThreshold || 0)),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight">Workspace</h3>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Defaults applied across products, transactions, and reports.
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-5 grid gap-3 sm:grid-cols-2">
          <Field label="Workspace name" full>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Default currency">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className={inputClass}
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Timezone">
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value as Timezone)}
              className={inputClass}
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Default low-stock threshold" full>
            <input
              type="number"
              min={0}
              value={lowThreshold}
              onChange={(e) => setLowThreshold(Number(e.target.value))}
              className={inputClass}
            />
          </Field>

          <div className="col-span-full flex items-center justify-end gap-3">
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Saved
              </span>
            )}
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
            >
              Save changes
            </button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function CategoriesSection() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const c = await fetchCategories();
      setCategories(c);
      setUsingFallback(false);
    } catch {
      setCategories(FALLBACK_CATEGORIES);
      setUsingFallback(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return;

    if (usingFallback) {
      setCategories((prev) => [
        ...prev,
        { id: crypto.randomUUID(), name: name.trim(), description: description.trim() || null },
      ]);
      setName('');
      setDescription('');
      return;
    }

    try {
      const created = await createCategory({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setCategories((prev) => [...prev, created]);
      setName('');
      setDescription('');
      triggerNotificationsRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this category? Products using it will need reassignment.')) return;
    if (usingFallback) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      return;
    }
    try {
      await deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      triggerNotificationsRefresh();
    } catch (err) {
      alert(`Failed to delete: ${(err as Error).message}`);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight">Categories</h3>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Group products into categories used across analytics and filters.
          </p>
        </div>

        <form onSubmit={handleAdd} className="mt-5 grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
            className={inputClass}
            required
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className={inputClass}
          />
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-4 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add
          </button>
        </form>

        {error && (
          <p className="mt-3 rounded-md bg-rose-500/10 px-3 py-2 text-xs text-rose-300 ring-1 ring-rose-500/20">
            {error}
          </p>
        )}

        <div className="mt-5 space-y-2">
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : categories.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No categories yet.</p>
          ) : (
            categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/10 text-violet-300 ring-1 ring-violet-500/20">
                    <Tag className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{c.name}</p>
                    {c.description && (
                      <p className="text-[12px] text-muted-foreground">{c.description}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(c.id)}
                  className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                  title="Delete category"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

type ChannelItem = {
  key: NotificationChannel;
  label: string;
  description: string;
  icon: typeof Info;
  accent: string;
};

const CHANNEL_ITEMS: ChannelItem[] = [
  {
    key: 'products',
    label: 'New products',
    description: 'Notify me when products are created, updated, or removed from the catalog.',
    icon: PackagePlus,
    accent: 'text-violet-300 bg-violet-500/10 ring-violet-500/20',
  },
  {
    key: 'categories',
    label: 'New categories',
    description: 'Notify me when categories are added or removed.',
    icon: Tag,
    accent: 'text-fuchsia-300 bg-fuchsia-500/10 ring-fuchsia-500/20',
  },
  {
    key: 'inbound',
    label: 'Inbound supplies',
    description: 'Get a notification every time new stock is received (inbound transaction).',
    icon: ArrowDownToLine,
    accent: 'text-emerald-300 bg-emerald-500/10 ring-emerald-500/20',
  },
  {
    key: 'outbound',
    label: 'Outbound shipments',
    description: 'Get a notification every time stock leaves the warehouse (outbound transaction).',
    icon: ArrowUpFromLine,
    accent: 'text-sky-300 bg-sky-500/10 ring-sky-500/20',
  },
  {
    key: 'lowStock',
    label: 'Low / out-of-stock alerts',
    description: 'Critical alerts when SKUs drop below their safety threshold or hit zero.',
    icon: AlertTriangle,
    accent: 'text-amber-300 bg-amber-500/10 ring-amber-500/20',
  },
  {
    key: 'restocked',
    label: 'Restock recovery',
    description: 'Confirm when previously low SKUs are back above their safety threshold.',
    icon: RefreshCw,
    accent: 'text-teal-300 bg-teal-500/10 ring-teal-500/20',
  },
  {
    key: 'system',
    label: 'System events',
    description: 'Operational messages: backups, maintenance, and general announcements.',
    icon: Boxes,
    accent: 'text-slate-300 bg-slate-500/10 ring-slate-500/20',
  },
];

function NotificationsSection() {
  const [prefs, setPrefs] = useNotificationPrefs();
  const [saved, setSaved] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(
    'default',
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
    } else {
      setPermissionState(Notification.permission);
    }
  }, []);

  function flashSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  function toggleChannel(key: NotificationChannel) {
    setPrefs({
      ...prefs,
      channels: { ...prefs.channels, [key]: !prefs.channels[key] },
    });
    flashSaved();
  }

  async function toggleDesktop() {
    const next = !prefs.desktop;
    if (next) {
      const granted = await ensureDesktopPermission();
      setPermissionState(
        typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
      );
      if (!granted) return;
    }
    setPrefs({ ...prefs, desktop: next });
    flashSaved();
  }

  function toggleSound() {
    const next = !prefs.sound;
    setPrefs({ ...prefs, sound: next });
    if (next) playNotificationChime();
    flashSaved();
  }

  function resetAll() {
    setPrefs(DEFAULT_PREFS);
    flashSaved();
  }

  function selectAll(value: boolean) {
    const next = { ...prefs.channels };
    CHANNEL_ITEMS.forEach((c) => {
      next[c.key] = value;
    });
    setPrefs({ ...prefs, channels: next });
    flashSaved();
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight">Notifications</h3>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Pick which warehouse events show up in the bell. Preferences are saved on this device.
            </p>
          </div>
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectAll(true)}
            className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          >
            Enable all
          </button>
          <button
            type="button"
            onClick={() => selectAll(false)}
            className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          >
            Mute all
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          >
            Reset to defaults
          </button>
        </div>

        <div className="mt-5">
          <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
            Event categories
          </p>
          <div className="space-y-3">
            {CHANNEL_ITEMS.map(({ key, label, description, icon: Icon, accent }) => (
              <div
                key={key}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={cn(
                      'grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1',
                      accent,
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-[12px] text-muted-foreground">{description}</p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={prefs.channels[key]}
                  onChange={() => toggleChannel(key)}
                  ariaLabel={label}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
            Delivery
          </p>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-500/10 text-violet-300 ring-1 ring-violet-500/20">
                  <Monitor className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Desktop notifications</p>
                  <p className="text-[12px] text-muted-foreground">
                    Show native OS notifications for new alerts in the categories you enabled
                    above.
                    {permissionState === 'denied' && (
                      <span className="ml-1 text-rose-300">
                        Browser permission is denied — enable it in site settings.
                      </span>
                    )}
                    {permissionState === 'unsupported' && (
                      <span className="ml-1 text-amber-300">
                        Your browser does not support desktop notifications.
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={prefs.desktop && permissionState === 'granted'}
                onChange={toggleDesktop}
                disabled={permissionState === 'unsupported' || permissionState === 'denied'}
                ariaLabel="Desktop notifications"
              />
            </div>

            <div className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20">
                  <Volume2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Play sound on new notifications</p>
                  <p className="text-[12px] text-muted-foreground">
                    A subtle chime when new bell items arrive.
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={prefs.sound}
                onChange={toggleSound}
                ariaLabel="Notification sound"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
        checked ? 'bg-violet-500' : 'bg-white/[0.08]',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

const inputClass =
  'h-9 w-full rounded-lg border border-white/5 bg-white/[0.03] px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-violet-500/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-violet-500/20';

function Field({
  label,
  full,
  children,
}: {
  label: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', full && 'sm:col-span-2')}>
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
