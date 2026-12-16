import type { ReactNode } from 'react';

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  unit?: string;
  color?: 'grove' | 'harvest' | 'clay' | 'sky' | 'earth';
  trend?: string;
}

const colorMap = {
  grove: { bg: 'bg-grove-100 dark:bg-grove-500/15', text: 'text-grove-700 dark:text-grove-300', ring: 'ring-grove-200 dark:ring-grove-500/30' },
  harvest: { bg: 'bg-harvest-100 dark:bg-harvest-500/15', text: 'text-harvest-700 dark:text-harvest-300', ring: 'ring-harvest-200 dark:ring-harvest-500/30' },
  clay: { bg: 'bg-clay-100 dark:bg-clay-500/15', text: 'text-clay-700 dark:text-clay-300', ring: 'ring-clay-200 dark:ring-clay-500/30' },
  sky: { bg: 'bg-sky-100 dark:bg-sky-500/15', text: 'text-sky-700 dark:text-sky-300', ring: 'ring-sky-200 dark:ring-sky-500/30' },
  earth: { bg: 'bg-earth-100 dark:bg-zinc-800', text: 'text-earth-700 dark:text-zinc-200', ring: 'ring-earth-200 dark:ring-zinc-700' },
};

export function StatCard({ icon, label, value, unit, color = 'grove', trend }: StatCardProps) {
  const c = colorMap[color];
  return (
    <div className="card p-4 animate-slide-up">
      <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl ${c.bg} ${c.text} ring-1 ${c.ring}`}>
        {icon}
      </div>
      <p className="text-xs font-medium text-earth-500 uppercase tracking-wide dark:text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-earth-900 dark:text-zinc-100">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-earth-500 dark:text-zinc-400">{unit}</span>}
      </p>
      {trend && <p className={`mt-1 text-xs font-medium ${c.text}`}>{trend}</p>}
    </div>
  );
}
