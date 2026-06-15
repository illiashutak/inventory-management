'use client';

import type { ReactNode } from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  title: string;
  value: string;
  delta: string;
  trend: 'up' | 'down';
  icon: ReactNode;
  accent: 'violet' | 'sky' | 'emerald' | 'rose';
  sparkline?: number[];
}

const ACCENTS: Record<
  KpiCardProps['accent'],
  { glow: string; ring: string; chip: string; line: string; fill: string; gradId: string }
> = {
  violet: {
    glow: 'from-violet-500/30 via-violet-500/10',
    ring: 'ring-violet-500/20',
    chip: 'bg-violet-500/10 text-violet-300',
    line: '#a78bfa',
    fill: '#8b5cf6',
    gradId: 'spark-violet',
  },
  sky: {
    glow: 'from-sky-500/30 via-sky-500/10',
    ring: 'ring-sky-500/20',
    chip: 'bg-sky-500/10 text-sky-300',
    line: '#38bdf8',
    fill: '#0ea5e9',
    gradId: 'spark-sky',
  },
  emerald: {
    glow: 'from-emerald-500/30 via-emerald-500/10',
    ring: 'ring-emerald-500/20',
    chip: 'bg-emerald-500/10 text-emerald-300',
    line: '#34d399',
    fill: '#10b981',
    gradId: 'spark-emerald',
  },
  rose: {
    glow: 'from-rose-500/30 via-rose-500/10',
    ring: 'ring-rose-500/20',
    chip: 'bg-rose-500/10 text-rose-300',
    line: '#fb7185',
    fill: '#f43f5e',
    gradId: 'spark-rose',
  },
};

export function KpiCard({ title, value, delta, trend, icon, accent, sparkline }: KpiCardProps) {
  const a = ACCENTS[accent];
  const spark = sparkline?.map((v, i) => ({ i, v })) ?? [];

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/10">
      {/* radial glow */}
      <div
        className={cn(
          'absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gradient-radial blur-2xl opacity-60 transition-opacity duration-500 group-hover:opacity-100',
          'bg-gradient-to-br to-transparent',
          a.glow,
        )}
      />

      <div className="relative flex items-start justify-between">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <p className="text-3xl font-semibold tracking-tight text-foreground">{value}</p>
        </div>
        <div
          className={cn(
            'grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.04] ring-1',
            a.ring,
          )}
          style={{ color: a.line }}
        >
          {icon}
        </div>
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-4">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
            a.chip,
          )}
        >
          {trend === 'up' ? (
            <ArrowUpRight className="h-3 w-3" strokeWidth={2.5} />
          ) : (
            <ArrowDownRight className="h-3 w-3" strokeWidth={2.5} />
          )}
          {delta}
        </span>

        {spark.length > 0 && (
          <div className="h-10 w-24">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spark} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={a.gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={a.fill} stopOpacity={0.55} />
                    <stop offset="100%" stopColor={a.fill} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={a.line}
                  strokeWidth={1.75}
                  fill={`url(#${a.gradId})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
