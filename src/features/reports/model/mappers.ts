import type { ReportRun, ReportUnit, ReportValue } from '../types/index.ts';

/** Forma del run y de los valores tal como los envia report-service (API y documento de impresion). */
export type BackendRun = Omit<ReportRun, 'id' | 'supersedesRunId'> & { id: number | string; supersedesRunId: number | string | null };
export type BackendValue = Omit<ReportValue, 'value' | 'unit' | 'dims'> & {
  value: number | string | null;
  unit: string;
  dims?: Record<string, string | number> | null;
};

const UNITS: ReportUnit[] = ['count', 'pct', 'hours', 'seconds'];

export function toRun(run: BackendRun): ReportRun {
  return { ...run, id: String(run.id), supersedesRunId: run.supersedesRunId == null ? null : String(run.supersedesRunId) };
}

export function toValue(value: BackendValue): ReportValue {
  const unit = UNITS.includes(value.unit as ReportUnit) ? (value.unit as ReportUnit) : 'count';
  return { ...value, value: value.value == null ? null : Number(value.value), unit, dims: value.dims ?? {} };
}
