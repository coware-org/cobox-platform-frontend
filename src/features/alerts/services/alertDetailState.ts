import type { Alert, AlertStatus, CreateIncidentFromAlertResult } from '../types';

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

/** Lee `IncidentFromAlertResource` (`alertId`, `clientEvidenceId`, `incidentId`, `created`, `reason`). */
export function toCreateIncidentResult(resource: Record<string, unknown>): CreateIncidentFromAlertResult {
  const incidentId = resource.incidentId;
  const reason = resource.reason;
  return {
    incidentId: typeof incidentId === 'string' && incidentId.trim() ? incidentId : null,
    created: resource.created === true,
    reason: typeof reason === 'string' && reason.trim() ? reason : null,
  };
}

/**
 * La confirmación de "Crear incidente" anuncia los dos resultados posibles (R3.6, U33):
 * ai-validation vincula la alerta al reporte del conductor si ya existe (`DRIVER_REPORT_EXISTS`).
 */
export const CREATE_INCIDENT_CONFIRMATION = {
  title: 'Crear incidente desde la alerta',
  intro: 'Pueden pasar dos cosas:',
  outcomes: [
    'Si el conductor ya reportó un incidente de esta entrega, la alerta se vincula a ese reporte.',
    'Si no, se crea un incidente nuevo vinculado a la alerta.',
  ],
  after: 'En los dos casos se abre el incidente al terminar.',
  confirmLabel: 'Crear o vincular incidente',
} as const;

/** Aviso y destino tras crear (o vincular) el incidente de una alerta. */
export function createIncidentOutcome(result: CreateIncidentFromAlertResult): { title: string; incidentId: string | null } {
  const title = result.reason === 'DRIVER_REPORT_EXISTS'
    ? 'Vinculada al reporte que ya hizo el conductor'
    : result.created
      ? 'Incidente creado desde la alerta'
      : 'La alerta ya tenía un incidente vinculado';
  return { title, incidentId: result.incidentId };
}

export type AlertContextLabels = { driver: string; vehicle: string; route: string; order: string };

const NO_CONTEXT = '—';

/**
 * Conductor, vehículo, ruta y orden con su nombre humano (R11.2): el nombre o la placa que trae el
 * BFF; si falta, el último recurso dice qué no se sabe ("Vehículo 5 (sin placa)"), nunca "#5".
 */
export function alertContextLabels(
  alert: Pick<Alert, 'driverName' | 'driverId' | 'vehiclePlate' | 'vehicleId' | 'routeTitle' | 'routeId' | 'orderLabel' | 'orderId'>,
): AlertContextLabels {
  const label = (name: string | null, id: number | null, fallback: (id: number) => string) =>
    name?.trim() || (id ? fallback(id) : NO_CONTEXT);
  return {
    driver: label(alert.driverName, alert.driverId, (id) => `Conductor ${id} (sin nombre)`),
    vehicle: label(alert.vehiclePlate, alert.vehicleId, (id) => `Vehículo ${id} (sin placa)`),
    route: label(alert.routeTitle, alert.routeId, (id) => `Ruta ${id} (sin título)`),
    order: label(alert.orderLabel, alert.orderId, (id) => `Orden ${id} (sin dirección)`),
  };
}
