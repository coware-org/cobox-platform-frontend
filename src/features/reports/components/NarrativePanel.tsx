import { Info, Loader2, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { anomalyLine, narrativeBadge } from '../model/narrative';
import type { ReportNarrative } from '../types';
import { usePrintMode } from './printMode';

/** Resumen del periodo y anomalias (spec report-ai-web). */
export function NarrativePanel({ narrative, pending }: { narrative: ReportNarrative | null | undefined; pending: boolean }) {
  const print = usePrintMode();

  if (!narrative) {
    return pending && !print ? (
      <Card className="flex items-center gap-2 p-4 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" aria-hidden="true" /> Generando resumen...
      </Card>
    ) : null;
  }

  const badge = narrativeBadge(narrative);
  return (
    <Card className="report-print-block space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-slate-950">Resumen</h2>
        <Badge className={narrative.source === 'LLM' ? 'bg-violet-50 text-[#6D28D9]' : 'bg-slate-100 text-slate-600'}>
          {narrative.source === 'LLM' ? <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" /> : null}
          {badge.label}
        </Badge>
        {print ? (
          <span className="text-xs text-slate-500">{badge.detail}</span>
        ) : (
          <span title={badge.detail} aria-label={badge.detail} className="text-slate-400">
            <Info className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>

      <p className="text-sm leading-relaxed text-slate-800">{narrative.summary}</p>

      {narrative.highlights.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          {narrative.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
        </ul>
      ) : null}

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <h3 className="text-sm font-semibold text-slate-950">Fuera de lo habitual</h3>
        {narrative.anomalies.length === 0 ? (
          <p className="text-sm text-slate-500">Sin anomalias respecto de los periodos anteriores.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {narrative.anomalies.map((anomaly) => (
              <li key={anomaly.metric} className="flex items-start gap-2 text-slate-800">
                {anomaly.direction === 'UP'
                  ? <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                  : <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />}
                {anomalyLine(anomaly)}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">
          Una anomalia es un valor muy alejado de la mediana de los periodos anteriores (deteccion estadistica, no IA).
        </p>
      </div>
    </Card>
  );
}
