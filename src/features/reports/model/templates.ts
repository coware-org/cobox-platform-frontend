import type { ReportPeriodType, ReportUnit, ReportValue } from '../types/index.ts';
import { computeDelta, type Delta } from './delta.ts';
import { shortPeriodLabel } from './periods.ts';
import { dimensionRows, hasOffset, indexValues, metricValue, type ValueIndex } from './values.ts';

/** higher: subir es mejor; lower: bajar es mejor; neutral: sin juicio (volumen). */
export type Direction = 'higher' | 'lower' | 'neutral';

export type Kpi = {
  key: string;
  label: string;
  unit: ReportUnit;
  value: number | null;
  delta: Delta | null;
  direction: Direction;
  hint?: string;
};

export type BreakdownRow = { key: string; label: string; value: number | null };

type KpiSpec = { key: string; label: string; unit: ReportUnit; direction: Direction; hint?: string };

const LABELS: Record<string, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
  PENDING: 'Pendiente',
  PROCESSING: 'Procesando',
  COMPLETED: 'Completado',
  FAILED: 'Fallido',
  REVIEW_REQUIRED: 'Revisión requerida',
  RECAPTURE_REQUIRED: 'Recaptura requerida',
  FRAUD_SUSPECTED: 'Fraude sospechado',
  DEGRADED: 'Degradado',
  COMPATIBLE: 'Compatible',
  SIN_VEREDICTO: 'Sin veredicto',
  DESCONOCIDO: 'Desconocido',
  CAMERA: 'Cámara',
  GALLERY: 'Galería',
};

/** Etiqueta en espanol de un codigo; si no se conoce, el codigo legible ("NO_MATCH" -> "No match"). */
export function codeLabel(code: string): string {
  if (LABELS[code]) return LABELS[code];
  const text = code.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Valor del periodo; una metrica global ausente no se conoce (las globales siempre vienen). */
function current(index: ValueIndex, key: string): number | null {
  return metricValue(index, key, 0) ?? null;
}

function kpis(index: ValueIndex, specs: KpiSpec[]): Kpi[] {
  return specs.map((spec) => ({
    ...spec,
    value: current(index, spec.key),
    delta: computeDelta(metricValue(index, spec.key, 0), metricValue(index, spec.key, -1), spec.unit),
  }));
}

/** Desglose con las claves dadas siempre presentes (ausente = 0) en ese orden. */
function fixedBreakdown(values: ReportValue[], metric: string, dimension: string, keys: string[]): BreakdownRow[] {
  const rows = new Map(dimensionRows(values, metric, dimension).map((row) => [row.key, row.value]));
  return keys.map((key) => ({ key, label: codeLabel(key), value: rows.get(key) ?? 0 }));
}

/** Desglose libre (solo vienen filas con casos), de mayor a menor. */
function openBreakdown(values: ReportValue[], metric: string, dimension: string): BreakdownRow[] {
  return dimensionRows(values, metric, dimension)
    .map((row) => ({ key: row.key, label: codeLabel(row.key), value: row.value }))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0) || a.label.localeCompare(b.label));
}

// --- Operacion semanal -------------------------------------------------------

export type DriverRow = {
  driverId: string;
  deliveries: number;
  deliveriesOnTime: number;
  onTimeRatePct: number | null;
  routesCompleted: number;
  routesOnTime: number;
  incidentsReported: number;
  analysesNeedsReview: number;
  analysesFraudSuspected: number;
};

export type WeeklyOperations = {
  kpis: Kpi[];
  hasPrevious: boolean;
  incidentsBySeverity: BreakdownRow[];
  incidentsByType: BreakdownRow[];
  drivers: DriverRow[];
};

const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const WEEKLY_KPIS: KpiSpec[] = [
  { key: 'orders_created', label: 'Pedidos creados', unit: 'count', direction: 'neutral' },
  { key: 'orders_delivered', label: 'Pedidos entregados', unit: 'count', direction: 'higher' },
  { key: 'orders_delivered_on_time', label: 'Entregados a tiempo', unit: 'count', direction: 'higher' },
  { key: 'delivery_on_time_rate_pct', label: 'Entregas a tiempo', unit: 'pct', direction: 'higher' },
  { key: 'orders_cancelled', label: 'Pedidos cancelados', unit: 'count', direction: 'lower' },
  { key: 'routes_completed', label: 'Rutas completadas', unit: 'count', direction: 'higher' },
  { key: 'routes_completed_on_time', label: 'Rutas a tiempo', unit: 'count', direction: 'higher' },
  { key: 'route_on_time_rate_pct', label: 'Puntualidad de rutas', unit: 'pct', direction: 'higher' },
  { key: 'incidents_reported', label: 'Incidentes reportados', unit: 'count', direction: 'lower' },
  { key: 'incidents_resolved', label: 'Incidentes resueltos', unit: 'count', direction: 'higher' },
  {
    key: 'unassigned_routes_at_cutoff', label: 'Rutas sin asignar al corte', unit: 'count', direction: 'lower',
    hint: 'Rutas planificadas o en curso sin conductor o sin vehículo al cierre del domingo.',
  },
  {
    key: 'open_incidents_at_cutoff', label: 'Incidentes abiertos al corte', unit: 'count', direction: 'lower',
    hint: 'Incidentes abiertos, en curso o escalados al cierre del domingo.',
  },
];

const DRIVER_METRICS: Record<string, keyof Omit<DriverRow, 'driverId'>> = {
  driver_deliveries: 'deliveries',
  driver_deliveries_on_time: 'deliveriesOnTime',
  driver_on_time_rate_pct: 'onTimeRatePct',
  driver_routes_completed: 'routesCompleted',
  driver_routes_on_time: 'routesOnTime',
  driver_incidents_reported: 'incidentsReported',
  driver_analyses_needs_review: 'analysesNeedsReview',
  driver_analyses_fraud_suspected: 'analysesFraudSuspected',
};

function driverRows(values: ReportValue[]): DriverRow[] {
  const rows = new Map<string, DriverRow>();
  for (const value of values) {
    const field = DRIVER_METRICS[value.metric];
    if (!field || value.periodOffset !== 0 || value.dims.driver_id === undefined) continue;
    const driverId = String(value.dims.driver_id);
    const row = rows.get(driverId) ?? {
      driverId, deliveries: 0, deliveriesOnTime: 0, onTimeRatePct: null, routesCompleted: 0, routesOnTime: 0,
      incidentsReported: 0, analysesNeedsReview: 0, analysesFraudSuspected: 0,
    };
    if (field === 'onTimeRatePct') row.onTimeRatePct = value.value;
    else row[field] = value.value ?? 0;
    rows.set(driverId, row);
  }
  return [...rows.values()].sort((a, b) => b.deliveries - a.deliveries || Number(a.driverId) - Number(b.driverId));
}

export function buildWeeklyOperations(values: ReportValue[]): WeeklyOperations {
  const index = indexValues(values);
  return {
    kpis: kpis(index, WEEKLY_KPIS),
    hasPrevious: hasOffset(values, -1),
    incidentsBySeverity: fixedBreakdown(values, 'incidents_reported', 'severity', SEVERITIES),
    incidentsByType: openBreakdown(values, 'incidents_reported', 'type'),
    drivers: driverRows(values),
  };
}

// --- Nivel de servicio mensual ---------------------------------------------------

export type TrendPoint = {
  offset: number;
  label: string;
  deliveryOnTimeRatePct: number | null;
  routeOnTimeRatePct: number | null;
};

export type MonthlyService = {
  kpis: Kpi[];
  hasPrevious: boolean;
  trend: TrendPoint[];
  /** Offsets de la tendencia sin datos congelados (meses anteriores al inicio de los datos). */
  missingOffsets: number[];
};

const MONTHLY_KPIS: KpiSpec[] = [
  { key: 'delivery_on_time_rate_pct', label: 'Entregas a tiempo', unit: 'pct', direction: 'higher' },
  { key: 'orders_delivered_with_deadline', label: 'Entregados con plazo', unit: 'count', direction: 'neutral' },
  { key: 'orders_delivered_on_time', label: 'Entregados a tiempo', unit: 'count', direction: 'higher' },
  { key: 'route_on_time_rate_pct', label: 'Puntualidad de rutas', unit: 'pct', direction: 'higher' },
  { key: 'severe_incidents_reported', label: 'Incidentes graves reportados', unit: 'count', direction: 'lower' },
  { key: 'severe_incidents_resolved', label: 'Incidentes graves resueltos', unit: 'count', direction: 'higher' },
  { key: 'severe_resolution_hours_avg', label: 'Resolución media de graves', unit: 'hours', direction: 'lower' },
  {
    key: 'severe_incidents_open_at_cutoff', label: 'Graves abiertos al cierre', unit: 'count', direction: 'lower',
    hint: 'Incidentes de severidad alta o crítica abiertos al último día del mes.',
  },
];

export function buildMonthlyService(values: ReportValue[], periodType: ReportPeriodType = 'MONTH'): MonthlyService {
  const index = indexValues(values);
  const trend: TrendPoint[] = [];
  const missingOffsets: number[] = [];
  for (const offset of [-2, -1, 0]) {
    const sample = values.find((value) => value.periodOffset === offset);
    if (!sample) {
      missingOffsets.push(offset);
      continue;
    }
    trend.push({
      offset,
      label: shortPeriodLabel(periodType, sample.periodStart),
      deliveryOnTimeRatePct: metricValue(index, 'delivery_on_time_rate_pct', offset) ?? null,
      routeOnTimeRatePct: metricValue(index, 'route_on_time_rate_pct', offset) ?? null,
    });
  }
  return { kpis: kpis(index, MONTHLY_KPIS), hasPrevious: hasOffset(values, -1), trend, missingOffsets };
}

// --- Estado del sistema e IA -------------------------------------------------------

export type SystemAi = {
  kpis: Kpi[];
  hasPrevious: boolean;
  byStatus: BreakdownRow[];
  byVerdict: BreakdownRow[];
  byCaptureSource: BreakdownRow[];
};

const SYSTEM_AI_KPIS: KpiSpec[] = [
  { key: 'analyses', label: 'Análisis del mes', unit: 'count', direction: 'neutral' },
  { key: 'needs_review_rate_pct', label: 'Tasa de revisión', unit: 'pct', direction: 'lower' },
  { key: 'degraded_rate_pct', label: 'Tasa de degradados', unit: 'pct', direction: 'lower' },
  { key: 'analyses_fraud_suspected', label: 'Fraude sospechado', unit: 'count', direction: 'lower' },
  { key: 'latency_p50_seconds', label: 'Latencia p50', unit: 'seconds', direction: 'lower' },
  { key: 'latency_p95_seconds', label: 'Latencia p95', unit: 'seconds', direction: 'lower' },
  { key: 'alerts_created', label: 'Alertas creadas', unit: 'count', direction: 'neutral' },
  { key: 'alerts_resolved', label: 'Alertas resueltas', unit: 'count', direction: 'higher' },
];

export function buildSystemAi(values: ReportValue[]): SystemAi {
  const index = indexValues(values);
  return {
    kpis: kpis(index, SYSTEM_AI_KPIS),
    hasPrevious: hasOffset(values, -1),
    byStatus: openBreakdown(values, 'analyses', 'status'),
    byVerdict: openBreakdown(values, 'analyses', 'verdict'),
    byCaptureSource: openBreakdown(values, 'analyses', 'capture_source'),
  };
}

/** Si una variacion es buena, mala o neutra segun el sentido del indicador. */
export function deltaTone(delta: Delta | null, direction: Direction): 'good' | 'bad' | 'neutral' {
  if (!delta || delta.absolute === 0 || direction === 'neutral') return 'neutral';
  const up = delta.absolute > 0;
  return (direction === 'higher') === up ? 'good' : 'bad';
}
