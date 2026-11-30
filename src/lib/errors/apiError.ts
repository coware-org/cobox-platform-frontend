/**
 * Mensajes de error para el gestor (ux-foundations R9). Movido desde `utils/apiError.ts`, que lo
 * reexporta. Orden de resolución:
 * 1. el `code` del cuerpo, si está en el catálogo;
 * 2. el mensaje, si es uno conocido;
 * 3. el mensaje de un 4xx, solo si no parece inglés (un 5xx nunca expone su detalle);
 * 4. el genérico por estado, o el de "sin conexión".
 */
import { isAxiosError } from 'axios';
import { CODE_MESSAGES, KNOWN_MESSAGES, genericByStatus } from './catalog.ts';

const ALL_KNOWN_MESSAGES = Object.values(KNOWN_MESSAGES).flat();

export function translateBackendMessage(message: string): string | null {
  for (const known of ALL_KNOWN_MESSAGES) {
    const match = message.match(known.pattern);
    if (match) return known.message(match);
  }
  return null;
}

const ENGLISH_SHAPE = /^[A-Z][a-z]+ [a-z]+ .*(status|cannot|not found|invalid)/i;
const SPANISH_HINT = /[áéíóúñü¿¡]|\b(?:el|la|los|las|de|del|que|se|un|una|es|en|por|para|con|debe|puede|ya|su|sus|al|hay|tiene|sin)\b/i;

/**
 * ¿Es un mensaje en inglés? (R9.4) Casa con la forma de las excepciones de Java ("Cannot
 * transition maintenance order status…") o no tiene ni una tilde ni una palabra frecuente del
 * español. Solo decide si un 4xx sin código conocido se enseña o cae en el genérico.
 */
export function looksEnglish(message: string): boolean {
  return ENGLISH_SHAPE.test(message) || !SPANISH_HINT.test(message);
}

function responseBody(error: unknown): Record<string, unknown> | null {
  if (!isAxiosError(error)) return null;
  const data = error.response?.data;
  return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

/** Código estable del cuerpo de error (`ErrorResponseResource.code`), si lo trae. */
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

export const OFFLINE_MESSAGE = 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';

/** Mensaje en español para el gestor a partir de un error de la API. */
export function apiErrorMessage(error: unknown, fallback = 'Ocurrió un error inesperado.'): string {
  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) return OFFLINE_MESSAGE;
    const body = responseBody(error);
    const backendMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    const code = apiErrorCode(error);
    const byCode = code && Object.hasOwn(CODE_MESSAGES, code) ? CODE_MESSAGES[code] : undefined;
    if (byCode) return byCode(backendMessage, body);
    if (backendMessage) {
      const translated = translateBackendMessage(backendMessage);
      if (translated) return translated;
      if (response.status < 500 && !looksEnglish(backendMessage)) return backendMessage;
    }
    return genericByStatus(response.status);
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/**
 * Por qué no se pudo cargar algo, para `ApiErrorState` y `DataBoundary`: el mensaje de la API si
 * es un error de red o HTTP, y si no, el genérico (un `Error` interno no se enseña al gestor).
 */
export function loadErrorReason(error: unknown, fallback = 'Revisa tu conexión o inténtalo en unos minutos.'): string {
  return isAxiosError(error) ? apiErrorMessage(error) : fallback;
}
