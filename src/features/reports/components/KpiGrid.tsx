import { Info } from 'lucide-react';
import { Card } from '@/components/ui';
import { cn } from '@/utils';
import { formatDelta, formatValue } from '../model/format';
import { deltaTone, type Kpi } from '../model/templates';

const TONES = {
  good: 'text-[#0F766E]',
  bad: 'text-[#DC2626]',
  neutral: 'text-slate-500',
};

export function KpiGrid({ kpis, previousLabel }: { kpis: Kpi[]; previousLabel: string | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => (
        <Card key={kpi.key} className="report-print-block p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-slate-500">{kpi.label}</p>
            {kpi.hint ? (
              <span title={kpi.hint} aria-label={kpi.hint} className="text-slate-400">
                <Info className="h-4 w-4" aria-hidden="true" />
              </span>
            ) : null}
          </div>
          <p className={cn('mt-2 text-2xl font-bold', kpi.value == null ? 'text-slate-400 text-base' : 'text-slate-950')}>
            {formatValue(kpi.value, kpi.unit)}
          </p>
          {previousLabel ? (
            <p className={cn('mt-1 text-xs', TONES[deltaTone(kpi.delta, kpi.direction)])}>
              {kpi.delta ? `${formatDelta(kpi.delta, kpi.unit)} vs ${previousLabel}` : `Sin dato de ${previousLabel}`}
            </p>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
