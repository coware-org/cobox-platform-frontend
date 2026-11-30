import type { Alert, AlertDetail } from '../types';

function isMissing(value: unknown): boolean {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
}

/**
 * Fusiona la fila del listado (BFF, con conductor/vehiculo/ruta/orden) con el
 * detalle de ai-validation (sin contexto operativo). Los campos definidos del
 * detalle son mas frescos (estado, fechas, notas) y ganan; lo que el detalle no
 * trae se conserva de la fila.
 */
export function mergeAlertDetail(row: Alert | null | undefined, detail: AlertDetail): AlertDetail;
export function mergeAlertDetail(
  row: Alert | null | undefined,
  detail: AlertDetail | null | undefined,
): Alert | AlertDetail | null;
export function mergeAlertDetail(
  row: Alert | null | undefined,
  detail: AlertDetail | null | undefined,
): Alert | AlertDetail | null {
  if (!detail) return row ?? null;
  if (!row || row.alertId !== detail.alertId) return detail;
  const merged: Record<string, unknown> = { ...detail };
  for (const [key, value] of Object.entries(row)) {
    if (isMissing(merged[key]) && !isMissing(value)) merged[key] = value;
  }
  return merged as AlertDetail;
}
