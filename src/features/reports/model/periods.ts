import type { IsoDate, ReportPeriod, ReportPeriodType } from '../types/index.ts';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Zona del negocio: debe coincidir con business_timezone de dbt y cobox.reporting.zone. */
export const BUSINESS_TIME_ZONE = 'America/Lima';

function toUtc(date: IsoDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toIso(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

/** Fecha de hoy en la zona del negocio, no en la del navegador. */
export function businessToday(now: Date = new Date()): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const result = toUtc(date);
  result.setUTCDate(result.getUTCDate() + days);
  return toIso(result);
}

export function startOfPeriod(type: ReportPeriodType, date: IsoDate): IsoDate {
  const value = toUtc(date);
  if (type === 'MONTH') {
    return toIso(new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1)));
  }
  const isoWeekday = (value.getUTCDay() + 6) % 7; // lunes = 0
  return addDays(date, -isoWeekday);
}

export function addPeriods(type: ReportPeriodType, start: IsoDate, count: number): IsoDate {
  if (type === 'WEEK') return addDays(start, 7 * count);
  const value = toUtc(start);
  return toIso(new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + count, 1)));
}

/** Los `count` periodos cerrados mas recientes, del mas nuevo al mas viejo. El de hoy no esta cerrado. */
export function closedPeriods(type: ReportPeriodType, today: IsoDate, count: number): ReportPeriod[] {
  const current = startOfPeriod(type, today);
  return Array.from({ length: count }, (_, index) => {
    const start = addPeriods(type, current, -(index + 1));
    return { start, end: addPeriods(type, start, 1) };
  });
}

function shortDate(date: Date, withYear: boolean): string {
  const text = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return withYear ? `${text} ${date.getUTCFullYear()}` : text;
}

/** "noviembre de 2026" para un mes completo; "23 nov - 29 nov 2026" para otro rango (fin inclusivo). */
export function formatPeriod(start: IsoDate, endExclusive: IsoDate): string {
  const from = toUtc(start);
  const to = toUtc(addDays(endExclusive, -1));
  const isMonth = from.getUTCDate() === 1 && addPeriods('MONTH', start, 1) === endExclusive;
  if (isMonth) return `${MONTHS_LONG[from.getUTCMonth()]} de ${from.getUTCFullYear()}`;
  const sameYear = from.getUTCFullYear() === to.getUTCFullYear();
  return `${shortDate(from, !sameYear)} - ${shortDate(to, true)}`;
}

/** Etiqueta corta para ejes: "nov 2026" o "23 nov". */
export function shortPeriodLabel(type: ReportPeriodType, start: IsoDate): string {
  const value = toUtc(start);
  return type === 'MONTH'
    ? `${MONTHS[value.getUTCMonth()]} ${value.getUTCFullYear()}`
    : shortDate(value, false);
}
