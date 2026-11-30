import type { ReportRunDetail } from '../types/index.ts';
import { toNarrative, toRun, toValue, type BackendRun, type BackendValue } from './mappers.ts';

export const PRINT_DATA_GLOBAL = '__COBOX_REPORT__';
export const PRINT_READY_GLOBAL = '__COBOX_REPORT_READY__';

export type PrintDocument = { detail: ReportRunDetail; driverNames: Map<string, string> };

/**
 * Documento que inyecta el renderer: `{ run, values, driverNames }` con la forma de la API.
 * null si falta, si el run no esta COMPLETED o si no trae valores: no se imprime nada a medias.
 */
export function readPrintDocument(raw: unknown): PrintDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const { run, values, driverNames, narrative } = raw as {
    run?: BackendRun; values?: BackendValue[]; driverNames?: unknown; narrative?: unknown;
  };
  if (!run || typeof run !== 'object' || run.id == null || run.status !== 'COMPLETED') return null;
  if (!Array.isArray(values)) return null;
  const names = new Map<string, string>();
  if (driverNames && typeof driverNames === 'object') {
    for (const [id, name] of Object.entries(driverNames as Record<string, unknown>)) {
      if (typeof name === 'string' && name.trim()) names.set(String(id), name.trim());
    }
  }
  return { detail: { run: toRun(run), values: values.map(toValue), narrative: toNarrative(narrative) }, driverNames: names };
}
