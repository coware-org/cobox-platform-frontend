import type { CreateRoutePayload } from '../types';
import { parseApiDate } from '../../../utils/dates.ts';

export function validateCreateRoute(payload: CreateRoutePayload): string | null {
  const title = payload.title.trim();
  if (!title) return 'El título de la ruta es obligatorio.';
  if (title.length < 2 || title.length > 50) return 'El título debe tener entre 2 y 50 caracteres.';
  const start = parseApiDate(payload.scheduledStart);
  const end = parseApiDate(payload.estimatedEnd);
  if (!start || !end) return 'Indica el inicio y el fin estimado de la ruta.';
  if (end <= start) return 'El fin estimado debe ser posterior al inicio.';
  return null;
}

export function validatePositiveId(value: string, label: string): string | null {
  const numericValue = Number(value);
  if (!value) return `${label} es obligatorio.`;
  if (!Number.isInteger(numericValue) || numericValue <= 0) return `${label} debe ser un número positivo.`;
  return null;
}
