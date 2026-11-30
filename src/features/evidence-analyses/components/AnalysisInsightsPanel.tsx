import { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, Info, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '@/components/ui';
import { formatApiDateTime } from '@/utils/dates';
import { useAnalysisInsights } from '../hooks/useAnalysisInsights';
import { MAX_INSIGHT_ROWS, formatRate, sortFindings } from '../services/insightsMapper';
import type { EvidenceAnalysis, EvidenceAnalysisFilters } from '../types';
import type { InsightSeverity } from '../types/insights';

const severityStyles: Record<InsightSeverity, { label: string; className: string; Icon: typeof Info }> = {
  CRITICAL: { label: 'Crítico', className: 'bg-red-50 text-red-700 border border-red-200', Icon: AlertOctagon },
  WARNING: { label: 'Atención', className: 'bg-amber-50 text-amber-700 border border-amber-200', Icon: AlertTriangle },
  INFO: { label: 'Informativo', className: 'bg-slate-100 text-slate-700 border border-slate-200', Icon: Info },
};

type AnalysisInsightsPanelProps = {
  analyses: EvidenceAnalysis[];
  filters: EvidenceAnalysisFilters;
  disabled?: boolean;
};

const signatureOf = (analyses: EvidenceAnalysis[], filters: EvidenceAnalysisFilters) =>
  JSON.stringify([filters, analyses.length, analyses[0]?.clientEvidenceId ?? null, analyses[0]?.status ?? null]);

/**
 * Conclusiones con IA sobre las filas visibles del historial y las incidencias de report-service.
 * Se generan solo a pedido del gestor: cada generacion es una llamada al modelo.
 */
export function AnalysisInsightsPanel({ analyses, filters, disabled = false }: AnalysisInsightsPanelProps) {
  const mutation = useAnalysisInsights();
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  const currentSignature = useMemo(() => signatureOf(analyses, filters), [analyses, filters]);
  const insights = mutation.data;
  const isStale = Boolean(insights) && generatedFor !== currentSignature;
  const findings = useMemo(() => sortFindings(insights?.findings ?? []), [insights]);

  const generate = () => {
    setGeneratedFor(currentSignature);
    mutation.mutate({ analyses, filters });
  };

  return (
    <Card className="p-4" aria-labelledby="analysis-insights-title">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 id="analysis-insights-title" className="flex items-center gap-2 text-base font-semibold text-gray-900">
            <Sparkles className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Conclusiones con IA
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Analiza los registros visibles ({Math.min(analyses.length, MAX_INSIGHT_ROWS)}
            {analyses.length > MAX_INSIGHT_ROWS ? ` de ${analyses.length}` : ''}) junto con las incidencias y métricas registradas.
          </p>
        </div>
        <Button onClick={generate} disabled={disabled || mutation.isPending || analyses.length === 0}>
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
        <p role="alert" className="mt-4 text-sm text-red-800">
          No se pudieron generar las conclusiones. Inténtalo de nuevo en unos segundos.
        </p>
      ) : null}

      {insights && !mutation.isPending ? (
        <div className="mt-4 space-y-4" aria-live="polite">
          {isStale ? (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Los filtros o los datos cambiaron desde la última generación. Regenera para actualizar las conclusiones.
            </p>
          ) : null}

          <p className="text-sm leading-6 text-gray-800">{insights.summary}</p>

          <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <div><dt className="text-gray-500">Análisis leídos</dt><dd className="font-semibold">{insights.analysesCount}</dd></div>
            <div><dt className="text-gray-500">Requieren atención</dt><dd className="font-semibold">{formatRate(insights.attentionRate)}</dd></div>
            <div><dt className="text-gray-500">Sospecha de fraude</dt><dd className="font-semibold">{formatRate(insights.fraudRate)}</dd></div>
            <div><dt className="text-gray-500">Incidencias</dt><dd className="font-semibold">{insights.incidentsCount}</dd></div>
          </dl>

          {findings.length > 0 ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-900">Hallazgos</h3>
              <ul className="space-y-2">
                {findings.map((finding, index) => {
                  const style = severityStyles[finding.severity];
                  return (
                    <li key={`${finding.title}-${index}`} className="flex gap-3 rounded-md border border-gray-100 p-3">
                      <style.Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{finding.title}</span>
                          <Badge className={style.className}>{style.label}</Badge>
                        </div>
                        <p className="mt-1 text-sm text-gray-600">{finding.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {insights.recommendations.length > 0 ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-900">Recomendaciones</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
                {insights.recommendations.map((recommendation, index) => (
                  <li key={`${recommendation}-${index}`}>{recommendation}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="text-xs text-gray-500">
            {insights.source === 'AI'
              ? `Generado por IA (${insights.model}). Verifica los datos antes de tomar decisiones.`
              : 'El modelo de IA no estaba disponible: estas conclusiones salen de reglas automáticas sobre los mismos datos.'}
            {insights.generatedAt ? ` · ${formatApiDateTime(insights.generatedAt)}` : ''}
          </p>
        </div>
      ) : null}
    </Card>
  );
}
