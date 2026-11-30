import type { ReportAnomaly, ReportNarrative, ReportRun, ReportUnit, ReportValue } from '../types/index.ts';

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

function unitOf(raw: unknown): ReportUnit {
  return UNITS.includes(raw as ReportUnit) ? (raw as ReportUnit) : 'count';
}

/** Narrativa del backend (API o documento de impresion). null si falta o no tiene resumen. */
export function toNarrative(raw: unknown): ReportNarrative | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  if (typeof n.summary !== 'string' || !n.summary.trim()) return null;
  const anomalies: ReportAnomaly[] = Array.isArray(n.anomalies)
    ? n.anomalies.flatMap((item) => {
      const a = item as Record<string, unknown>;
      const value = Number(a.value);
      const baseline = Number(a.baseline);
      if (typeof a.label !== 'string' || !Number.isFinite(value) || !Number.isFinite(baseline)) return [];
      return [{
        metric: String(a.metric ?? ''), label: a.label, unit: unitOf(a.unit), value, baseline,
        direction: a.direction === 'DOWN' ? 'DOWN' : 'UP', score: Number(a.score ?? 0), historyPeriods: Number(a.historyPeriods ?? 0),
      }];
    })
    : [];
  return {
    source: n.source === 'LLM' ? 'LLM' : 'RULES',
    summary: n.summary.trim(),
    highlights: Array.isArray(n.highlights) ? n.highlights.filter((h): h is string => typeof h === 'string' && h.trim() !== '').slice(0, 5) : [],
    anomalies,
    modelId: typeof n.modelId === 'string' ? n.modelId : null,
    fallbackReason: typeof n.fallbackReason === 'string' ? n.fallbackReason : null,
    numbersChecked: n.numbersChecked == null ? null : Number(n.numbersChecked),
    generatedAt: typeof n.generatedAt === 'string' ? n.generatedAt : null,
  };
}
