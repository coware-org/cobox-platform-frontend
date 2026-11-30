/**
 * Reglas de la lista de Evidencias (ux-foundations PR 7) que no son componentes: el orden, el
 * nombre humano de una evidencia y los filtros que se mandan al BFF. Sin alias `@/`: los tests de
 * `node:test` lo importan sin Vite.
 */
import { visionLabel } from '../../../lib/domain/glossary.ts';
import { statusSpec } from '../../../lib/domain/statuses.ts';
import { formatDateTime } from '../../../lib/format.ts';
import { parseApiDate } from '../../../utils/dates.ts';
import { evidenceTypeLabel } from '../../../utils/smartvisionLabels.ts';
import type { EvidenceAlert, EvidenceAnalysisDetailView, EvidenceAnalysisFilters, EvidenceAnalysisStatus } from '../types/index.ts';

/** Valor del filtro de estado en la URL: uno de los del análisis o todos. */
export type StatusFilter = EvidenceAnalysisStatus | 'all';

/** Más grave primero en orden descendente: el del mapa de estados (fraude, revisión, captura…). */
export function compareAnalysisStatus(left: string | null | undefined, right: string | null | undefined): number {
  return statusSpec('analysis.status', right).order - statusSpec('analysis.status', left).order;
}

const time = (value: string | null | undefined) => parseApiDate(value)?.getTime() ?? Number.NaN;

/** Ascendente por fecha: la más antigua primero. Una fecha ilegible va al final. */
export function compareCreatedAt(left: string | null | undefined, right: string | null | undefined): number {
  const a = time(left);
  const b = time(right);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.isNaN(a) ? (Number.isNaN(b) ? 0 : 1) : -1;
  return a - b;
}

/**
 * Nombre humano de una evidencia para el título del panel (R8.2): "Foto de entrega · 29 nov 2026,
 * 09:55". Nunca el UUID, que va en "Detalles técnicos".
 */
export function evidenceTitle(analysis: Pick<EvidenceAnalysisDetailView, 'evidenceType' | 'createdAt'> | null | undefined): string {
  if (!analysis) return 'Evidencia';
  const type = analysis.evidenceType ? evidenceTypeLabel(analysis.evidenceType) : 'Evidencia';
  return analysis.createdAt ? `${type} · ${formatDateTime(analysis.createdAt)}` : type;
}

/** Lo que vio la IA en la foto, traducido: "Caja, Paquete". Vacío si no devolvió etiquetas. */
export function seenLabels(labels: string[] | null | undefined, max = 3): string {
  return (labels ?? []).slice(0, max).map(visionLabel).join(', ');
}

/**
 * El BFF rellena `displayName` del conductor con su correo: un correo o un subject no es un nombre,
 * así que no se pasa como `label` y `EntityName` lo resuelve cruzando fleet con iam (R11.2, U14).
 */
export function personLabel(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text && !text.includes('@') && !text.includes('|') ? text : null;
}

export type HistoryUrlFilters = { status: StatusFilter; driverId: number; routeId: number; orderId: number };

/** Los filtros de la URL como los espera el BFF: 0 o `all` es "sin filtro". */
export function toApiFilters({ status, driverId, routeId, orderId }: HistoryUrlFilters): EvidenceAnalysisFilters {
  return {
    status: status === 'all' ? undefined : status,
    driverId: driverId || undefined,
    routeId: routeId || undefined,
    orderId: orderId || undefined,
  };
}

/** Sección del BFF que dice que no pudo leer las alertas de ai-validation. */
export const ALERTS_SECTION = 'smartvision.alerts';

/**
 * Las alertas de una evidencia en la lista: "Ninguna", "1 sin resolver" o "2 resueltas". Si el BFF
 * no pudo leerlas, "No disponible": una evidencia sin alertas leídas no es una evidencia sin alertas.
 */
export function alertsSummary(alerts: EvidenceAlert[], unavailable = false): string {
  if (unavailable) return 'No disponible';
  if (alerts.length === 0) return 'Ninguna';
  const unresolved = alerts.filter((alert) => alert.status !== 'RESOLVED').length;
  if (unresolved > 0) return `${unresolved} sin resolver`;
  return alerts.length === 1 ? '1 resuelta' : `${alerts.length} resueltas`;
}
