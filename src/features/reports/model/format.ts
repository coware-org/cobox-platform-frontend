import type { ReportUnit } from '../types/index.ts';
import type { Delta } from './delta.ts';

export const NOT_AVAILABLE = 'No disponible';

const LOCALE = 'es-PE';

function number(value: number, decimals: number): string {
  return value.toLocaleString(LOCALE, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function formatValue(value: number | null | undefined, unit: ReportUnit): string {
  if (value == null) return NOT_AVAILABLE;
  switch (unit) {
    case 'pct':
      return `${number(value, 2)} %`;
    case 'hours':
      return `${number(value, 1)} h`;
    case 'seconds':
      return `${number(value, 2)} s`;
    case 'count':
      return number(Math.round(value), 0);
  }
}

/** "+3 (+25.00 %)", "-1.50 pp" o "+2 (sin base)" (formato es-PE). */
export function formatDelta(delta: Delta, unit: ReportUnit): string {
  const sign = delta.absolute > 0 ? '+' : delta.absolute < 0 ? '-' : '±';
  const magnitude = Math.abs(delta.absolute);
  if (delta.points) return `${sign}${number(magnitude, 2)} pp`;
  const base = unit === 'count' ? number(Math.round(magnitude), 0) : formatValue(magnitude, unit);
  const relative = delta.relative == null
    ? 'sin base'
    : `${delta.relative > 0 ? '+' : delta.relative < 0 ? '-' : '±'}${number(Math.abs(delta.relative), 2)} %`;
  return `${sign}${base} (${relative})`;
}

/** Fecha y hora en la zona del negocio; '-' si no hay. */
export function formatDateTime(value: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' });
}
