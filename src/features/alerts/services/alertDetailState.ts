import type { AlertStatus } from '../types';

/**
 * Quien resolvio la alerta (R8.1): el subject del JWT del gestor o `incident:<id>` cuando la cerro
 * su incidente al resolverse (R7.2). null si no consta.
 */
export function resolvedByLabel(resolvedBy: string | null | undefined): string | null {
  if (!resolvedBy || !resolvedBy.trim()) return null;
  if (resolvedBy.startsWith('incident:')) {
    return `Cerrada por el incidente ${resolvedBy.slice('incident:'.length).slice(0, 8)}`;
  }
  return `Por ${resolvedBy}`;
}

export type CreateIncidentAction = {
  label: 'Crear incidente' | 'Ir al incidente';
  disabled: boolean;
  reason: string | null;
};

/**
 * ai-validation rechaza (409 ALERT_INVALID_TRANSITION) crear un incidente desde una alerta resuelta;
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

/** Misma regla que `ResolveAlertResource` y `ReopenAlertResource` en ai-validation (R8.5). */
export const ALERT_NOTE_MIN = 5;
export const ALERT_NOTE_MAX = 2000;

export type AlertNoteValidation = { ok: true; notes: string } | { ok: false; error: string };

export function validateAlertNote(notes: string): AlertNoteValidation {
  const trimmed = notes.trim();
  if (!trimmed) return { ok: false, error: 'La nota es obligatoria.' };
  if (trimmed.length < ALERT_NOTE_MIN) {
    return { ok: false, error: `La nota debe tener al menos ${ALERT_NOTE_MIN} caracteres.` };
  }
  if (trimmed.length > ALERT_NOTE_MAX) {
    return { ok: false, error: `La nota no puede exceder ${ALERT_NOTE_MAX} caracteres.` };
  }
  return { ok: true, notes: trimmed };
}

/** Acciones que el estado de la alerta admite: RESOLVED solo puede reabrirse (R8.2). */
export function alertActions(status: AlertStatus | null | undefined) {
  return {
    canAcknowledge: status === 'OPEN',
    canResolve: status === 'OPEN' || status === 'ACKNOWLEDGED',
    canReopen: status === 'RESOLVED',
  };
}
