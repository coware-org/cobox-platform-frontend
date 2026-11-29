import { Card } from '@/components/ui';
import type { InsightsResponse } from '../../reports/types';

const severityStyles = {
  INFO: 'bg-blue-100 text-blue-800',
  WARNING: 'bg-amber-100 text-amber-800',
  CRITICAL: 'bg-red-100 text-red-800',
} as const;

function formatMetric(key: string, value: unknown) {
  if (value == null) return '—';
  if (typeof value === 'number' && key.endsWith('Rate')) return `${Math.round(value * 100)}%`;
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export function InsightsPanel({
  result,
  isLoading,
  error,
  truncatedFrom,
}: {
  result?: InsightsResponse;
  isLoading?: boolean;
  error?: string | null;
  truncatedFrom?: number;
}) {
  if (!result && !isLoading && !error) return null;

  return (
    <Card className="space-y-5 p-6" aria-live="polite">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Conclusiones del historial</h2>
        {isLoading ? <p className="mt-2 text-sm text-slate-600">Generando conclusiones…</p> : null}
        {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
      </div>

      {result ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="rounded-full bg-teal-100 px-3 py-1 font-medium text-teal-800">
              Fuente: {result.source === 'AI' ? 'IA' : 'Reglas'}
            </span>
            {result.model ? <span>Modelo: {result.model}</span> : null}
            {result.generatedAt ? (
              <span>
                Generado: {Number.isFinite(Date.parse(result.generatedAt))
                  ? new Date(result.generatedAt).toLocaleString('es-PE')
                  : result.generatedAt}
              </span>
            ) : null}
            <span>Alcance: {result.scope.analyses} análisis · {result.scope.incidents} incidencias</span>
          </div>
          {truncatedFrom ? (
            <p className="text-xs text-slate-500">
              Se enviaron los {result.scope.analyses} análisis más recientes de {truncatedFrom} disponibles.
            </p>
          ) : null}

          <section>
            <h3 className="mb-1 text-sm font-semibold text-slate-800">Resumen</h3>
            <p className="whitespace-pre-line text-sm text-slate-700">
              {result.summary || 'No se generó un resumen.'}
            </p>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800">Hallazgos</h3>
            {result.findings.length ? (
              <ul className="space-y-3">
                {result.findings.map((finding, index) => (
                  <li key={`${finding.title}-${index}`} className="rounded-lg border border-slate-200 p-3">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${severityStyles[finding.severity]}`}>
                        {finding.severity === 'INFO' ? 'Informativo' : finding.severity === 'WARNING' ? 'Advertencia' : 'Crítico'}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900">{finding.title}</h4>
                    </div>
                    <p className="text-sm text-slate-700">{finding.detail}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-600">Sin hallazgos.</p>}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800">Recomendaciones</h3>
            {result.recommendations.length ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {result.recommendations.map((recommendation, index) => (
                  <li key={`${recommendation}-${index}`}>{recommendation}</li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-600">Sin recomendaciones.</p>}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800">Métricas</h3>
            <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(result.metrics).map(([key, value]) => (
                <div key={key} className="rounded-md bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">{key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}</dt>
                  <dd className="mt-1 break-words text-sm font-medium text-slate-800">
                    {formatMetric(key, value)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      ) : null}
    </Card>
  );
}
