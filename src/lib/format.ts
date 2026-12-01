/**
 * Formato único de fechas, números y unidades (ux-foundations R4). Todo con `Intl` es-PE y la
 * zona America/Lima fija, nunca la del navegador. Las fechas entran por el parser de
 * `utils/dates.ts` (fix/utc-dates-profile-topbar, U01): este módulo no lo reimplementa.
 *
 * Un valor ausente sale "—" (R4.3); el motivo, cuando se conoce, lo pinta quien tenga el
 * `Measured<T>` (R5). Números con el formato por defecto de es-PE: "1,450.00" y "S/ 1,450.00" ([D3]).
 */
import { BUSINESS_LOCALE, NO_DATE, formatApiDate, formatApiDateTime, parseApiDate } from '../utils/dates.ts';

export const NO_VALUE = NO_DATE;

/** Espacio fino sin salto entre el número y la unidad. */
const UNIT_SPACE = ' ';

const DATE_PARTS: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
const TIME_PARTS: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };

/** es-PE abrevia el mes con punto ("30 nov. 2026"); el formato del gestor es "30 nov 2026". */
function withoutMonthDot(text: string): string {
  return text.replace(/(?<=\p{L})\.(?=\s)/u, '');
}

/** "30 nov 2026, 15:12": 24 h, sin segundos. */
export function formatDateTime(iso: string | null | undefined): string {
  return withoutMonthDot(formatApiDateTime(iso, { ...DATE_PARTS, ...TIME_PARTS }));
}

/** "30 nov 2026". Un día de calendario (`2026-11-30`) se pinta tal cual, sin correrlo. */
export function formatDate(iso: string | null | undefined): string {
  return withoutMonthDot(formatApiDate(iso, DATE_PARTS));
}

/** "15:12". */
export function formatTime(iso: string | null | undefined): string {
  return formatApiDateTime(iso, TIME_PARTS);
}

const narrowRelative = new Intl.RelativeTimeFormat(BUSINESS_LOCALE, { numeric: 'always', style: 'narrow' });
// "hace 2 m" sería ambiguo con los minutos: meses y años van en forma larga.
const longRelative = new Intl.RelativeTimeFormat(BUSINESS_LOCALE, { numeric: 'always', style: 'long' });

/** "hace 2 h", con la fecha absoluta para el `title`. */
export function formatRelative(
  iso: string | null | undefined,
  now: number = Date.now(),
): { text: string; title: string } {
  const date = parseApiDate(iso);
  if (!date) return { text: NO_VALUE, title: '' };
  const title = formatDateTime(iso);
  const seconds = (date.getTime() - now) / 1000;
  const sign = seconds < 0 ? -1 : 1;
  const abs = Math.abs(seconds);
  if (abs < 45) return { text: 'ahora', title };
  const minutes = Math.round(abs / 60);
  if (minutes < 60) return { text: narrowRelative.format(sign * minutes, 'minute'), title };
  const hours = Math.round(abs / 3600);
  if (hours < 24) return { text: narrowRelative.format(sign * hours, 'hour'), title };
  const days = Math.round(abs / 86_400);
  if (days < 30) return { text: narrowRelative.format(sign * days, 'day'), title };
  const months = Math.round(days / 30.44);
  if (months < 12) return { text: longRelative.format(sign * months, 'month'), title };
  return { text: longRelative.format(sign * Math.round(days / 365.25), 'year'), title };
}

const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options);
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(BUSINESS_LOCALE, options);
    numberFormats.set(key, format);
  }
  return format;
}

function finite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** "1,450". */
export function formatNumber(value: number | null | undefined, options: Intl.NumberFormatOptions = {}): string {
  return finite(value) ? numberFormat(options).format(value) : NO_VALUE;
}

/** "S/ 1,450.00", nunca "1450 PEN". Sin moneda no se puede decir cuánto es: "—". */
export function formatMoney(amount: number | string | null | undefined, currency: string | null | undefined): string {
  const value = typeof amount === 'string' ? (amount.trim() ? Number(amount) : null) : amount;
  if (!finite(value) || !currency || !currency.trim()) return NO_VALUE;
  const code = currency.trim().toUpperCase();
  try {
    return numberFormat({ style: 'currency', currency: code }).format(value);
  } catch {
    // Un código que Intl no reconoce: el importe con el código, mejor que nada.
    return `${formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${code}`;
  }
}

function withUnit(value: number | null | undefined, unit: string, options: Intl.NumberFormatOptions): string {
  return finite(value) ? `${numberFormat(options).format(value)}${UNIT_SPACE}${unit}` : NO_VALUE;
}

/** "1,000 kg". */
export function formatWeight(kg: number | null | undefined): string {
  return withUnit(kg, 'kg', { maximumFractionDigits: 1 });
}

/** "14,000 km". */
export function formatDistance(km: number | null | undefined): string {
  return withUnit(km, 'km', { maximumFractionDigits: 1 });
}

/** Una proporción entre 0 y 1 como "83 %". */
export function formatPercent(ratio01: number | null | undefined, fractionDigits = 0): string {
  return withUnit(finite(ratio01) ? ratio01 * 100 : null, '%', { maximumFractionDigits: fractionDigits });
}

const quantityUnits: Record<string, string> = { EA: 'unid.', GAL: 'gal', L: 'L', KG: 'kg', M: 'm', SET: 'juego' };

export function formatQuantity(quantity: number | null | undefined, unit: string): string {
  const label = Object.hasOwn(quantityUnits, unit) ? quantityUnits[unit] : unit;
  return withUnit(quantity, label, { maximumFractionDigits: 3 });
}

export function formatHours(hours: number | null | undefined): string {
  return withUnit(hours, 'h', { maximumFractionDigits: 2 });
}
