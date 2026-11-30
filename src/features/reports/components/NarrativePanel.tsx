import { Info, Loader2, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui';
import { cn } from '@/utils';
import { anomalyLine, narrativeBadge } from '../model/narrative';
import type { ReportNarrative } from '../types';
import { usePrintMode } from './printMode';

/** Resumen del periodo y anomalias (spec report-ai-web). */
export function NarrativePanel({ narrative, pending }: { narrative: ReportNarrative | null | undefined; pending: boolean }) {
  const print = usePrintMode();

  if (!narrative) {
    return pending && !print ? (
      <Card className="flex items-center gap-2 p-4 text-sm text-text-muted">
        <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" /> Generando resumen...
      </Card>
    ) : null;
  }

  const badge = narrativeBadge(narrative);
  return (
    <Card className="report-print-block space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-text">Resumen</h2>
        <span
          className={cn(
            'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
            narrative.source === 'LLM' ? 'bg-brand-subtle text-brand' : 'bg-surface-muted text-text-muted',
          )}
        >
          {narrative.source === 'LLM' ? <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" /> : null}
          {badge.label}
        </span>
        {print ? (
          <span className="text-xs text-text-muted">{badge.detail}</span>
        ) : (
          <span title={badge.detail} aria-label={badge.detail} className="text-text-muted">
            <Info className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>

      <p className="text-sm leading-relaxed text-text">{narrative.summary}</p>

      {narrative.highlights.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm text-text-muted">
          {narrative.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
        </ul>
      ) : null}

      <div className="space-y-2 border-t border-border pt-3">
        <h3 className="text-sm font-semibold text-text">Fuera de lo habitual</h3>
        {narrative.anomalies.length === 0 ? (
          <p className="text-sm text-text-muted">Sin anomalias respecto de los periodos anteriores.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {narrative.anomalies.map((anomaly) => (
              <li key={anomaly.metric} className="flex items-start gap-2 text-text">
                {anomaly.direction === 'UP'
                  ? <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" aria-hidden="true" />
                  : <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-status-warning-fg" aria-hidden="true" />}
                {anomalyLine(anomaly)}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-text-muted">
          Una anomalia es un valor muy alejado de la mediana de los periodos anteriores (deteccion estadistica, no IA).
        </p>
      </div>
    </Card>
  );
}
