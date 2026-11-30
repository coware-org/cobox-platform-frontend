import { StatusBadge } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import type { Tone } from '@/lib/domain/statuses';
import { cn } from '@/utils';
import type { CategoryRow } from '../model/inbox';

/** La marca de cada barra en el `fill` de su tono; la severidad va también en texto (R1.3). */
const BAR_FILL: Record<Tone, string> = {
  critical: 'bg-status-critical-fill',
  warning: 'bg-status-warning-fill',
  info: 'bg-status-info-fill',
  ok: 'bg-status-ok-fill',
  neutral: 'bg-status-neutral-fill',
  unavailable: 'bg-status-unavailable-fill',
};

type CategoryProgressProps = {
  categories: CategoryRow[];
};

/** Alertas por tipo: el nombre, la severidad más alta, la cifra y una barra relativa al mayor. */
export function CategoryProgress({ categories }: CategoryProgressProps) {
  const maxCount = Math.max(1, ...categories.map((category) => category.count));
  return (
    <ul className="grid gap-x-6 gap-y-4 grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))]">
      {categories.map((category) => (
        <li key={category.id} data-category={category.id} className="relative min-w-0 space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0 text-sm text-text">{category.name}</span>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-text">{formatNumber(category.count)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="sr-only">Severidad más alta:</span>
            <StatusBadge domain="alert.severity" value={category.severity} size="sm" />
            <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
              <div
                className={cn('h-full rounded-full', BAR_FILL[category.tone])}
                style={{ width: `${(category.count / maxCount) * 100}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
