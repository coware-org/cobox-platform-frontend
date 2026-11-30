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

/**
 * Mensaje en español para el gestor a partir de un error de la API:
 * 1. mensaje del backend reconocido -> traducido;
 * 2. si no, `error.response.data.message` (solo en 4xx: un 5xx no expone detalle tecnico);
 * 3. si no, un generico por status o por fallo de red.
 */
export function apiErrorMessage(error: unknown, fallback = 'Ocurrió un error inesperado.'): string {
  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) {
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    }
    const data = response.data as { message?: unknown } | null | undefined;
    const backendMessage = typeof data?.message === 'string' ? data.message.trim() : '';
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
