import { isAxiosError } from 'axios';
import { incidentStatusLabels } from '../features/incidents/labels.ts';

/**
 * Mensajes de dominio conocidos de ai-validation-service e incident-service
 * (excepciones de transicion y de "no encontrado"), traducidos para el gestor.
 */
const knownMessages: { pattern: RegExp; message: (match: RegExpMatchArray) => string }[] = [
  {
    pattern: /^Resolved alerts cannot be linked to new incidents/i,
    message: () => 'La alerta ya está resuelta: no se pueden crear incidentes desde ella.',
  },
  {
    pattern: /^Resolved alerts cannot be acknowledged/i,
    message: () => 'La alerta ya está resuelta: no se puede reconocer.',
  },
  {
    pattern: /^AI alert not found/i,
    message: () => 'La alerta no existe o ya no está disponible.',
  },
  {
    pattern: /^Evidence analysis not found/i,
    message: () => 'Todavía no hay un análisis registrado para esta evidencia.',
  },
  {
    pattern: /^Incident not found/i,
    message: () => 'El incidente no existe o ya no está disponible.',
  },
  {
    pattern: /^Cannot transition incident status from (\w+) to (\w+)/i,
    message: ([, from, to]) =>
      `No se puede cambiar el incidente de "${statusLabel(from)}" a "${statusLabel(to)}".`,
  },
  {
    pattern: /^Invalid incident request/i,
    message: () => 'Los datos del incidente no son válidos. Revisa el formulario.',
  },
];

function statusLabel(status: string): string {
  return incidentStatusLabels[status as keyof typeof incidentStatusLabels] ?? status;
}

function genericByStatus(status: number): string {
  if (status === 400) return 'La solicitud no es válida. Revisa los datos e inténtalo de nuevo.';
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'No tienes permiso para realizar esta acción.';
  if (status === 404) return 'El recurso solicitado no existe o ya no está disponible.';
  if (status === 409) return 'La operación no es compatible con el estado actual. Actualiza la vista e inténtalo de nuevo.';
  if (status >= 500) return 'El servicio no está disponible en este momento. Inténtalo más tarde.';
  return 'No se pudo completar la operación.';
}

export function translateBackendMessage(message: string): string | null {
  for (const known of knownMessages) {
    const match = message.match(known.pattern);
    if (match) return known.message(match);
  }
  return null;
}

function responseBody(error: unknown): Record<string, unknown> | null {
  if (!isAxiosError(error)) return null;
  const data = error.response?.data;
  return data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : null;
}

/** Codigo estable del cuerpo de error (`ErrorResponseResource.code`), si lo trae. */
export function apiErrorCode(error: unknown): string | null {
  const code = responseBody(error)?.code;
  return typeof code === 'string' && code.trim() ? code.trim() : null;
}

/** UUID del incidente que ya existe, en un 409 `INCIDENT_SOURCE_ALERT_EXISTS` (va en el cuerpo). */
export function conflictIncidentId(error: unknown): string | null {
  const incident = responseBody(error)?.incident;
  if (!incident || typeof incident !== 'object') return null;
  const incidentId = (incident as Record<string, unknown>).incidentId;
  return typeof incidentId === 'string' && incidentId.trim() ? incidentId : null;
}

/** `campo: regla; campo: regla` -> `Regla. Regla.` */
function validationDetail(message: string): string | null {
  const rules = message
    .split(';')
    .map((part) => part.replace(/^\s*[\w.[\]]+:\s*/, '').trim())
    .filter(Boolean)
    .map((rule) => (/[.!?]$/.test(rule) ? rule : `${rule}.`));
  return rules.length ? rules.join(' ') : null;
}

/**
 * Codigos estables de ai-validation-service e incident-service (R8.3). Se traducen antes que el
 * mensaje: el mensaje puede cambiar de redaccion, el codigo no.
 */
const knownCodes: Record<string, (message: string) => string> = {
  ALERT_INVALID_TRANSITION: () =>
    'La alerta ya no admite esta acción en su estado actual (por ejemplo, ya está resuelta o se reabrió). Se actualizó el detalle: revísalo e inténtalo de nuevo.',
  ALERT_ALREADY_LINKED: () =>
    'Esta alerta ya se vinculó a un incidente desde otra sesión. Se actualizó el detalle: abre el incidente vinculado.',
  INCIDENT_SOURCE_ALERT_EXISTS: () =>
    'Esta alerta ya tiene un incidente. Abre el incidente existente en lugar de crear otro.',
  VALIDATION_ERROR: (message) =>
    validationDetail(message) ?? genericByStatus(400),
};

/**
 * Mensaje en español para el gestor a partir de un error de la API:
 * 1. `code` del cuerpo reconocido -> traducido;
 * 2. mensaje del backend reconocido -> traducido;
 * 3. si no, `error.response.data.message` (solo en 4xx: un 5xx no expone detalle tecnico);
 * 4. si no, un generico por status o por fallo de red.
 */
export function apiErrorMessage(error: unknown, fallback = 'Ocurrió un error inesperado.'): string {
  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) {
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    }
    const data = response.data as { message?: unknown } | null | undefined;
    const backendMessage = typeof data?.message === 'string' ? data.message.trim() : '';
    const code = apiErrorCode(error);
    const byCode = code ? knownCodes[code] : undefined;
    if (byCode) return byCode(backendMessage);
    if (backendMessage) {
      const translated = translateBackendMessage(backendMessage);
      if (translated) return translated;
      if (response.status < 500) return backendMessage;
    }
    return genericByStatus(response.status);
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
