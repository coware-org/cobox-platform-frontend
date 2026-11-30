import type { Alert, AlertDetail, AlertStatus } from '../types';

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

export type CreateIncidentAction = {
  label: 'Crear incidente' | 'Ir al incidente';
  disabled: boolean;
  reason: string | null;
};

/**
 * ai-validation rechaza (400) crear un incidente desde una alerta resuelta;
 * navegar a un incidente ya vinculado sigue permitido.
 */
export function createIncidentAction(
  status: AlertStatus | null | undefined,
  hasIncident: boolean,
): CreateIncidentAction {
  if (hasIncident) return { label: 'Ir al incidente', disabled: false, reason: null };
  if (status === 'RESOLVED') {
    return {
      label: 'Crear incidente',
      disabled: true,
      reason: 'La alerta ya está resuelta: no se pueden crear incidentes desde una alerta resuelta.',
    };
  }
  return { label: 'Crear incidente', disabled: false, reason: null };
}
