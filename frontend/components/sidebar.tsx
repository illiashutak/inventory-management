'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  PackageSearch,
  Settings,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useWorkspacePrefs } from '@/lib/workspace-prefs';

const PRIMARY = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/products', label: 'Products', icon: Boxes },
  { href: '/transactions', label: 'Movements', icon: PackageSearch },
  { href: '/shipments', label: 'Shipments', icon: Truck },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const SECONDARY = [{ href: '/settings', label: 'Settings', icon: Settings }];

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const pathname = usePathname() ?? '/';
  const [prefs] = useWorkspacePrefs();

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-black/20 backdrop-blur-xl lg:flex">
      <div className="flex h-16 items-center gap-3 px-6">
        <div className="relative">
          <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 blur-md opacity-60" />
          <div className="relative grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-lg shadow-violet-500/30">
            <Sparkles className="h-4 w-4 text-white" strokeWidth={2.5} />
          </div>
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">{prefs.workspaceName}</span>
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
            Warehouse OS
          </span>
        </div>
      </div>

      <nav className="mt-2 flex-1 space-y-0.5 px-3">
        <p className="px-3 pb-2 text-[10px] font-medium uppercase tracking-widest text-muted-foreground/70">
          Operations
        </p>
        {PRIMARY.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-white/[0.04] text-foreground'
                  : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-400 to-fuchsia-500" />
              )}
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.25 : 1.75} />
              <span>{label}</span>
            </Link>
          );
        })}

        <p className="px-3 pb-2 pt-6 text-[10px] font-medium uppercase tracking-widest text-muted-foreground/70">
          Workspace
        </p>
        {SECONDARY.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-white/[0.04] text-foreground'
                  : 'text-muted-foreground hover:bg-white/[0.03] hover:text-foreground'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-400 to-fuchsia-500" />
              )}
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.25 : 1.75} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
