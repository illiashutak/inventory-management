'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogOut, Plus } from 'lucide-react';
import { NotificationsBell } from './notifications-bell';
import { GlobalSearch } from './global-search';
import { useAuth } from '@/lib/auth';
import type { AuthUser } from '@/lib/api';

const TITLES: Record<string, string> = {
  '/': 'Overview',
  '/products': 'Products',
  '/transactions': 'Movements',
  '/shipments': 'Shipments',
  '/analytics': 'Analytics',
  '/settings': 'Settings',
};

function initials(user: AuthUser | null): string {
  if (!user) return '··';
  const source = user.fullName?.trim() || user.email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return '··';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function Topbar() {
  const pathname = usePathname() ?? '/';
  const title = TITLES[pathname] ?? 'Workspace';
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-white/5 bg-background/60 px-6 backdrop-blur-xl lg:px-8">
      <div className="hidden items-center gap-2 text-sm md:flex">
        <span className="font-medium text-foreground">{title}</span>
      </div>

      <div className="ml-auto flex flex-1 items-center justify-end gap-3 md:flex-initial">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-2">
        <NotificationsBell />

        <Link
          href="/transactions"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 px-3.5 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all hover:shadow-violet-500/40"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New transaction
        </Link>

        <div className="relative ml-2" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 text-xs font-bold text-white shadow-lg outline-none ring-violet-400/50 transition-shadow focus-visible:ring-2"
          >
            {initials(user)}
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-11 w-56 overflow-hidden rounded-xl border border-white/[0.08] bg-background/95 shadow-xl backdrop-blur-xl"
            >
              <div className="border-b border-white/5 px-4 py-3">
                <p className="truncate text-sm font-medium text-foreground">
                  {user?.fullName?.trim() || user?.email || 'Signed in'}
                </p>
                {user?.fullName?.trim() && (
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                )}
                {user?.role && (
                  <span className="mt-1.5 inline-block rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {user.role}
                  </span>
                )}
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
