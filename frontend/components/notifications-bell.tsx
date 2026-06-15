'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  CheckCheck,
  FolderPlus,
  FolderX,
  Info,
  PackagePlus,
  PackageX,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearReadNotifications,
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notification,
  type NotificationSeverity,
  type NotificationType,
} from '@/lib/api';
import {
  fireDesktopNotification,
  isTypeEnabled,
  NOTIFY_REFRESH_EVENT,
  playNotificationChime,
  useNotificationPrefs,
} from '@/lib/notification-prefs';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const TYPE_ICON: Record<NotificationType, typeof Bell> = {
  LOW_STOCK: AlertTriangle,
  OUT_OF_STOCK: PackageX,
  RESTOCKED: RefreshCw,
  INBOUND: ArrowDownToLine,
  OUTBOUND: ArrowUpFromLine,
  PRODUCT_CREATED: PackagePlus,
  PRODUCT_UPDATED: Pencil,
  PRODUCT_DELETED: PackageX,
  CATEGORY_CREATED: FolderPlus,
  CATEGORY_DELETED: FolderX,
  SYSTEM: Info,
};

const SEVERITY_STYLES: Record<NotificationSeverity, string> = {
  INFO: 'text-sky-300 bg-sky-500/10',
  WARNING: 'text-amber-300 bg-amber-500/10',
  CRITICAL: 'text-rose-300 bg-rose-500/10',
};

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const s = Math.round(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [prefs] = useNotificationPrefs();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const visibleItems = useMemo(
    () => items.filter((n) => isTypeEnabled(n.type, prefs)),
    [items, prefs],
  );
  const unread = useMemo(() => visibleItems.filter((n) => !n.isRead).length, [visibleItems]);

  const load = useCallback(async () => {
    try {
      const list = await fetchNotifications({ limit: 50 });
      setItems(list);

      if (!initializedRef.current) {
        list.forEach((n) => seenIdsRef.current.add(n.id));
        initializedRef.current = true;
        return;
      }

      let hasNewVisible = false;
      list.forEach((n) => {
        const isNew = !seenIdsRef.current.has(n.id);
        if (isNew && !n.isRead && isTypeEnabled(n.type, prefs)) {
          if (prefs.desktop) fireDesktopNotification(n.title, n.message);
          hasNewVisible = true;
        }
        seenIdsRef.current.add(n.id);
      });
      if (hasNewVisible && prefs.sound) playNotificationChime();
    } catch {
      // best-effort
    }
  }, [prefs]);

  const refreshList = useCallback(async () => {
    setLoading(true);
    await load();
    setLoading(false);
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (open) void refreshList();
  }, [open, refreshList]);

  // Real-time push via Server-Sent Events
  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const open = () => {
      if (cancelled) return;
      es = new EventSource(`${BASE_URL}/api/notifications/stream`);

      const refresh = () => void load();
      es.addEventListener('created', refresh);
      es.addEventListener('updated', refresh);
      es.addEventListener('deleted', refresh);
      es.addEventListener('bulk', refresh);

      es.onerror = () => {
        es?.close();
        es = null;
        // Auto-reconnect after 3s
        if (!cancelled) retryTimer = setTimeout(open, 3_000);
      };
    };

    open();

    const onFocus = () => void load();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const onCustomRefresh = () => void load();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener(NOTIFY_REFRESH_EVENT, onCustomRefresh);

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      es?.close();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(NOTIFY_REFRESH_EVENT, onCustomRefresh);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const onMarkRead = async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n)),
    );
    try {
      await markNotificationRead(id);
    } catch {
      void refreshList();
    }
  };

  const onMarkAllRead = async () => {
    setItems((prev) =>
      prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt ?? new Date().toISOString() })),
    );
    try {
      await markAllNotificationsRead();
    } catch {
      void refreshList();
    }
  };

  const onDelete = async (id: string) => {
    const prevItems = items;
    setItems((prev) => prev.filter((n) => n.id !== id));
    try {
      await deleteNotification(id);
    } catch {
      setItems(prevItems);
    }
  };

  const onClearRead = async () => {
    const prevItems = items;
    setItems((prev) => prev.filter((n) => !n.isRead));
    try {
      await clearReadNotifications();
    } catch {
      setItems(prevItems);
    }
  };

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative grid h-9 w-9 place-items-center rounded-lg border border-white/5 bg-white/[0.02] text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white shadow">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[380px] overflow-hidden rounded-xl border border-white/10 bg-background/95 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">Notifications</span>
              {unread > 0 && (
                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-300">
                  {unread} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onMarkAllRead}
                disabled={unread === 0}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground disabled:opacity-40"
                title="Mark all as read"
              >
                <CheckCheck className="h-3 w-3" />
                Read all
              </button>
              <button
                type="button"
                onClick={onClearRead}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
                title="Remove read notifications"
              >
                <Trash2 className="h-3 w-3" />
                Clear read
              </button>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {loading && visibleItems.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-muted-foreground">Loading…</div>
            ) : visibleItems.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                You&rsquo;re all caught up.
              </div>
            ) : (
              <ul className="divide-y divide-white/5">
                {visibleItems.map((n) => {
                  const Icon = TYPE_ICON[n.type] ?? Bell;
                  return (
                    <li
                      key={n.id}
                      className={`group relative flex gap-3 px-4 py-3 transition-colors ${
                        n.isRead ? 'opacity-70' : 'bg-white/[0.02]'
                      }`}
                    >
                      <div
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${SEVERITY_STYLES[n.severity]}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-medium text-foreground">{n.title}</p>
                          {!n.isRead && (
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {n.message}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground/70">
                          <span>{formatRelative(n.createdAt)}</span>
                          <div className="flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => onMarkRead(n.id)}
                                className="text-muted-foreground hover:text-foreground"
                              >
                                Mark read
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDelete(n.id)}
                              className="text-muted-foreground hover:text-rose-300"
                              aria-label="Delete notification"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
