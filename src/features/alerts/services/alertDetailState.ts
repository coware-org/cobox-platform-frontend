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
