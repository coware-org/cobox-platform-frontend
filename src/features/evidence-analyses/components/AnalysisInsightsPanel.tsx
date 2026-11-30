import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { TONE_CLASSES, TONE_ICON } from '@/components/ui/tone';
import type { Tone } from '@/lib/tokens';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/utils';
import { useAnalysisInsights } from '../hooks/useAnalysisInsights';
import { MAX_INSIGHT_ROWS, formatRate, sortFindings } from '../services/insightsMapper';
import type { EvidenceAnalysis, EvidenceAnalysisFilters } from '../types';
import type { AnalysisInsights, InsightSeverity } from '../types/insights';

/** Cada hallazgo con su tono, su forma y su texto: el color nunca va solo (R1.3). */
const SEVERITY: Record<InsightSeverity, { label: string; tone: Tone }> = {
  CRITICAL: { label: 'Crítico', tone: 'critical' },
  WARNING: { label: 'Atención', tone: 'warning' },
  INFO: { label: 'Informativo', tone: 'neutral' },
};

type AnalysisInsightsPanelProps = {
  analyses: EvidenceAnalysis[];
  filters: EvidenceAnalysisFilters;
  disabled?: boolean;
};

const signatureOf = (analyses: EvidenceAnalysis[], filters: EvidenceAnalysisFilters) =>
  JSON.stringify([filters, analyses.length, analyses[0]?.clientEvidenceId ?? null, analyses[0]?.status ?? null]);

/** Las conclusiones ya generadas: resumen, cifras, hallazgos, recomendaciones y su origen. */
export function InsightsResult({ insights, stale }: { insights: AnalysisInsights; stale: boolean }) {
  const findings = useMemo(() => sortFindings(insights.findings), [insights]);
  return (
    <div className="mt-4 space-y-4" aria-live="polite">
      {stale ? (
        <p className={cn('rounded-md border px-3 py-2 text-sm', TONE_CLASSES.warning.border, TONE_CLASSES.warning.bg, TONE_CLASSES.warning.fg)}>
          Los filtros o los datos cambiaron desde la última generación. Regenera para actualizar las conclusiones.
        </p>
      ) : null}

      <p className="text-sm leading-6 text-text">{insights.summary}</p>

      <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        <div><dt className="text-text-muted">Análisis leídos</dt><dd className="font-semibold tabular-nums text-text">{insights.analysesCount}</dd></div>
        <div><dt className="text-text-muted">Requieren atención</dt><dd className="font-semibold tabular-nums text-text">{formatRate(insights.attentionRate)}</dd></div>
        <div><dt className="text-text-muted">Sospecha de fraude</dt><dd className="font-semibold tabular-nums text-text">{formatRate(insights.fraudRate)}</dd></div>
        <div><dt className="text-text-muted">Incidencias</dt><dd className="font-semibold tabular-nums text-text">{insights.incidentsCount}</dd></div>
      </dl>

      {findings.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-text">Hallazgos</h3>
          <ul className="space-y-2">
            {findings.map((finding, index) => {
              const { label, tone } = SEVERITY[finding.severity];
              const Icon = TONE_ICON[tone];
              const classes = TONE_CLASSES[tone];
              return (
                <li key={`${finding.title}-${index}`} data-severity={finding.severity} className="flex gap-3 rounded-md border border-border p-3">
                  <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', classes.fg)} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-text">{finding.title}</span>
                      <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium', classes.fg, classes.bg, classes.border)}>
                        {label}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-muted">{finding.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {insights.recommendations.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-text">Recomendaciones</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-text">
            {insights.recommendations.map((recommendation, index) => (
              <li key={`${recommendation}-${index}`}>{recommendation}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-xs text-text-muted">
        {insights.source === 'AI'
          ? `Generado por IA (${insights.model}). Verifica los datos antes de tomar decisiones.`
          : 'El modelo de IA no estaba disponible: estas conclusiones salen de reglas automáticas sobre los mismos datos.'}
        {insights.generatedAt ? ` · ${formatDateTime(insights.generatedAt)}` : ''}
      </p>
    </div>
  );
}

/**
 * Conclusiones con IA sobre las filas visibles de Evidencias y las incidencias de report-service
 * (`POST /api/v1/reports/insights`). Se generan solo a pedido del gestor: cada generación es una
 * llamada al modelo.
 */
export function AnalysisInsightsPanel({ analyses, filters, disabled = false }: AnalysisInsightsPanelProps) {
  const mutation = useAnalysisInsights();
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  const currentSignature = useMemo(() => signatureOf(analyses, filters), [analyses, filters]);
  const insights = mutation.data;
  const isStale = Boolean(insights) && generatedFor !== currentSignature;

  const generate = () => {
    setGeneratedFor(currentSignature);
    mutation.mutate({ analyses, filters });
  };

  return (
    <section className="rounded-lg border border-border bg-surface p-4" aria-labelledby="analysis-insights-title">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 id="analysis-insights-title" className="flex items-center gap-2 text-base font-semibold text-text">
            <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
            Conclusiones con IA
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Analiza los registros visibles ({Math.min(analyses.length, MAX_INSIGHT_ROWS)}
            {analyses.length > MAX_INSIGHT_ROWS ? ` de ${analyses.length}` : ''}) junto con las incidencias y métricas registradas.
          </p>
        </div>
        <Button onClick={generate} disabled={disabled || mutation.isPending || analyses.length === 0} className="shrink-0 self-start whitespace-nowrap">
          {mutation.isPending ? 'Generando…' : insights ? 'Regenerar conclusiones' : 'Generar conclusiones'}
        </Button>
      </div>

      {mutation.isPending ? (
        <div className="mt-4 space-y-2" aria-live="polite" aria-busy="true">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </div>
      ) : null}

      {mutation.isError && !mutation.isPending ? (
        <p role="alert" className="mt-4 text-sm text-status-critical-fg">
          No se pudieron generar las conclusiones. Inténtalo de nuevo en unos segundos.
        </p>
      ) : null}

      {insights && !mutation.isPending ? <InsightsResult insights={insights} stale={isStale} /> : null}
    </section>
  );
}
