import type { ReportAnomaly, ReportNarrative, ReportRunDetail } from '../types/index.ts';
import { formatValue } from './format.ts';

export const NARRATIVE_POLL_LIMIT_MS = 120_000;

/** Etiqueta del origen del resumen y su detalle. */
export function narrativeBadge(narrative: ReportNarrative): { label: string; detail: string } {
  if (narrative.source === 'LLM') {
    const checked = narrative.numbersChecked ? ` (${narrative.numbersChecked} comprobadas)` : '';
    return { label: 'Redactado con IA', detail: `Cifras verificadas contra el reporte${checked}.` };
  }
  return { label: 'Resumen automatico', detail: narrative.fallbackReason ?? 'Redactado por reglas a partir del reporte.' };
}

/** "Pedidos cancelados: 12, por encima de lo habitual (0)". */
export function anomalyLine(anomaly: ReportAnomaly): string {
  const side = anomaly.direction === 'UP' ? 'por encima' : 'por debajo';
  return `${anomaly.label}: ${formatValue(anomaly.value, anomaly.unit)}, ${side} de lo habitual (${formatValue(anomaly.baseline, anomaly.unit)})`;
}

/** Seguir consultando el run mientras este COMPLETED sin narrativa y no hayan pasado 2 min. */
export function shouldPollNarrative(detail: ReportRunDetail | undefined, now: number = Date.now()): boolean {
  if (!detail || detail.run.status !== 'COMPLETED' || detail.narrative) return false;
  const since = Date.parse(detail.run.completedAt ?? detail.run.requestedAt);
  return now - since < NARRATIVE_POLL_LIMIT_MS;
}
