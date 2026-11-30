import { CircleSlash, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui';
import { cn } from '@/utils';

type DashboardKpiCardProps = {
  title: string;
  /** null = desconocido (seccion degradada o conteo ausente). 0 es un dato y se pinta como tal. */
  value: number | null;
  detail: string;
  unavailableReason?: string | null;
  icon: LucideIcon;
  tone?: 'teal' | 'blue' | 'amber' | 'red' | 'slate';
};

const toneClasses: Record<NonNullable<DashboardKpiCardProps['tone']>, string> = {
  teal: 'bg-teal-50 text-[#0F766E]',
  blue: 'bg-blue-50 text-[#2563EB]',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  slate: 'bg-slate-100 text-slate-700',
};

export function DashboardKpiCard({ title, value, detail, unavailableReason, icon: Icon, tone = 'slate' }: DashboardKpiCardProps) {
  const unavailable = value === null;
  return (
    <Card className={cn('p-4', unavailable && 'border-dashed border-slate-300')}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className={cn('mt-2 text-3xl font-semibold', unavailable ? 'text-slate-500' : 'text-slate-950')}>
            {unavailable ? '—' : value.toLocaleString('es-PE')}
          </p>
          {unavailable ? (
            <>
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-700">
                <CircleSlash className="h-3 w-3 shrink-0" aria-hidden="true" />
                No disponible
              </p>
              {unavailableReason ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500" title={unavailableReason}>
                  {unavailableReason}
                </p>
              ) : null}
            </>
          ) : (
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          )}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', unavailable ? toneClasses.slate : toneClasses[tone])}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}
