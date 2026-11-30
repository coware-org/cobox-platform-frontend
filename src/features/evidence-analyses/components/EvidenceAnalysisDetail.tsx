import { isAxiosError } from 'axios';
import { Button, Skeleton } from '@/components/ui';
import { apiErrorMessage } from '@/utils/apiError';
import type { AiAnalysisContext } from '../services/aiAnalysis';
import type { EvidenceAnalysisDetailView } from '../types';
import { AiAnalysisCard, type AiAnalysisCardAlert } from './AiAnalysisCard';
import { EvidencePhoto } from './EvidencePhoto';

type EvidenceAnalysisDetailProps = {
  analysis?: EvidenceAnalysisDetailView | null;
  evidenceId?: string | null;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  emptyMessage?: string;
  /** Vista que lo usa: historial (`evidence`), alerta (`alert`) o incidente (`incident`). */
  context?: AiAnalysisContext;
  /** Alerta que se esta viendo, en el contexto `alert`. */
  alert?: AiAnalysisCardAlert | null;
};

function errorMessage(error: unknown, evidenceId?: string | null) {
  if (isAxiosError(error) && error.response?.status === 404) {
    return evidenceId
      ? `Todavía no hay un análisis registrado para la evidencia ${evidenceId}.`
      : 'Todavía no hay un análisis registrado para esta evidencia.';
  }
  return apiErrorMessage(error, 'No se pudo cargar el análisis de evidencia.');
}

/**
 * Detalle compartido de analisis de evidencia: foto + `<AiAnalysisCard>`. Lo usan:
 * - el historial completo de analisis (`/evidence-analyses`), contexto `evidence`
 * - el detalle integrado de la alerta en SmartVision IA, contexto `alert`
 * - el bloque "analisis asociado" del detalle de incidente, contexto `incident`
 */
function EvidenceAnalysisResult({
  analysis,
  isLoading = false,
  error = null,
  onRetry,
  emptyMessage = 'Esta evidencia aun no tiene un analisis de IA registrado.',
  context = 'evidence',
  alert = null,
}: EvidenceAnalysisDetailProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-24" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 rounded-lg border border-dashed border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-800">{errorMessage(error, analysis?.evidenceId)}</p>
        {onRetry ? (
          <Button variant="secondary" className="h-8" onClick={onRetry}>
            Reintentar
          </Button>
        ) : null}
      </div>
    );
  }

  if (!analysis) {
    return (
      <p className="rounded-lg border border-dashed border-[#E5E7EB] p-4 text-sm text-[#6B7280]">
        {emptyMessage}
      </p>
    );
  }

  return <AiAnalysisCard context={context} analysis={analysis} alert={alert} />;
}

export function EvidenceAnalysisDetail(props: EvidenceAnalysisDetailProps) {
  const evidenceId = props.evidenceId ?? props.analysis?.evidenceId;
  return (
    <div className="space-y-5">
      {evidenceId ? <EvidencePhoto key={evidenceId} evidenceId={evidenceId} /> : null}
      {props.error && props.analysis ? <p role="alert" className="text-sm text-red-800">No se pudo actualizar el análisis. Se muestran los últimos datos disponibles.</p> : null}
      <EvidenceAnalysisResult {...props} error={props.analysis ? null : props.error} />
      {props.onRetry && props.analysis && !props.isLoading ? (
        <Button variant="secondary" onClick={props.onRetry}>Actualizar análisis</Button>
      ) : null}
    </div>
  );
}
