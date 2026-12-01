/**
 * Fechas que llegan de la API. Algunos servicios envian marcas ISO sin zona
 * (`2026-11-30T09:08:00`, en UTC) y otros con `Z` u offset; todas se leen como
 * instantes y se pintan en la zona del negocio con locale es-PE.
 */
export const BUSINESS_TIME_ZONE = 'America/Lima';
export const BUSINESS_LOCALE = 'es-PE';
/** Texto de una fecha ausente o ilegible: nunca "Invalid Date". */
export const NO_DATE = '—';

const LIMA_INPUT_FORMAT = new Intl.DateTimeFormat('sv-SE', {
  timeZone: BUSINESS_TIME_ZONE, dateStyle: 'short', timeStyle: 'short',
});

/** Valor para un datetime-local de planificación en hora de Lima. */
export function toLimaDateTimeInput(instant: Date): string {
  return LIMA_INPUT_FORMAT.format(instant).replace(' ', 'T');
}

export function parseLimaDateTimeInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const parsed = parseApiDate(value + '-05:00');
  return parsed && toLimaDateTimeInput(parsed) === value ? parsed : null;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ZONELESS_DATE_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;
const ISO_PREFIX = /^\d{4}-\d{2}-\d{2}/;

const DEFAULT_DATE_TIME: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
const DEFAULT_DATE: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(BUSINESS_LOCALE, options);
    formatters.set(key, formatter);
  }
  return formatter;
}

/** Instante de una marca ISO de la API; sin zona se interpreta como UTC. `null` si falta o no es valida. */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!ISO_PREFIX.test(text)) return null;
  const zoneless = ZONELESS_DATE_TIME.exec(text);
  // Mas de 3 decimales (microsegundos de Java) no los admite todo navegador: se recortan.
  const iso = zoneless ? `${zoneless[1]}T${zoneless[2].replace(/(\.\d{3})\d+$/, '$1')}Z` : text;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Fecha y hora en America/Lima (es-PE), o "—". La zona no se puede sobrescribir. */
export function formatApiDateTime(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = DEFAULT_DATE_TIME,
): string {
  const date = parseApiDate(value);
  if (!date) return NO_DATE;
  return formatterFor({ ...options, timeZone: BUSINESS_TIME_ZONE }).format(date);
}

/**
 * Solo la fecha, en America/Lima. Un dia de calendario sin hora (`2026-11-30`) no tiene zona
 * y se pinta tal cual, sin correrlo al dia anterior.
 */
export function formatApiDate(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = DEFAULT_DATE,
): string {
  const date = parseApiDate(value);
  if (!date) return NO_DATE;
  const timeZone = DATE_ONLY.test(value?.trim() ?? '') ? 'UTC' : BUSINESS_TIME_ZONE;
  return formatterFor({ ...options, timeZone }).format(date);
}
