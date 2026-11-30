import assert from 'node:assert/strict';
import { test } from 'node:test';
import { businessToday, closedPeriods, formatPeriod, startOfPeriod } from '../src/features/reports/model/periods.ts';
import { dimensionRows, dimsKey, indexValues, metricValue } from '../src/features/reports/model/values.ts';
import { computeDelta } from '../src/features/reports/model/delta.ts';
import { formatDelta, formatValue, NOT_AVAILABLE } from '../src/features/reports/model/format.ts';
import { latestCompletedByPeriod, versionInfo } from '../src/features/reports/model/versions.ts';
import { driverLabel } from '../src/features/reports/model/driverNames.ts';
import { buildDriverNameIndex } from '../src/lib/domain/entities.ts';
import {
  buildMonthlyService,
  buildSystemAi,
  buildWeeklyOperations,
  codeLabel,
  deltaTone,
} from '../src/features/reports/model/templates.ts';
import type { ReportRun, ReportValue } from '../src/features/reports/types/index.ts';

const value = (
  metric: string,
  v: number | null,
  options: { offset?: number; dims?: Record<string, string | number>; unit?: ReportValue['unit']; start?: string } = {},
): ReportValue => ({
  periodOffset: options.offset ?? 0,
  periodStart: options.start ?? '2026-11-23',
  periodEnd: '2026-11-30',
  metric,
  dims: options.dims ?? {},
  value: v,
  unit: options.unit ?? 'count',
});

const run = (id: number, overrides: Partial<ReportRun> = {}): ReportRun => ({
  id: String(id), template: 'WEEKLY_OPERATIONS', title: 'Operacion semanal', periodStart: '2026-11-23',
  periodEnd: '2026-11-30', trigger: 'ON_DEMAND', status: 'COMPLETED', requestedAt: '2026-11-30T15:00:00Z',
  completedAt: '2026-11-30T15:00:05Z', dataBuiltAt: '2026-11-30T07:05:00Z', dataStaleWarning: false,
  valueCount: 10, supersedesRunId: null, failureReason: null, ...overrides,
});

// --- periodos -----------------------------------------------------------------

test('los periodos cerrados no incluyen el que contiene hoy', () => {
  // Domingo 29: la semana del 23 sigue abierta.
  assert.deepEqual(closedPeriods('WEEK', '2026-11-29', 2), [
    { start: '2026-11-16', end: '2026-11-23' },
    { start: '2026-11-09', end: '2026-11-16' },
  ]);
  // Lunes 30: la semana del 23 ya cerro.
  assert.equal(closedPeriods('WEEK', '2026-11-30', 1)[0].start, '2026-11-23');
});

test('los meses cerrados cruzan el cambio de ano', () => {
  assert.deepEqual(closedPeriods('MONTH', '2027-01-15', 2), [
    { start: '2026-12-01', end: '2027-01-01' },
    { start: '2026-11-01', end: '2026-12-01' },
  ]);
  assert.equal(startOfPeriod('WEEK', '2027-01-01'), '2026-12-28');
});

test('el periodo se muestra con fin inclusivo', () => {
  assert.equal(formatPeriod('2026-11-23', '2026-11-30'), '23 nov - 29 nov 2026');
  assert.equal(formatPeriod('2026-12-28', '2027-01-04'), '28 dic 2026 - 3 ene 2027');
  assert.equal(formatPeriod('2026-11-01', '2026-12-01'), 'noviembre de 2026');
});

test('hoy se calcula en la zona del negocio, no en la del navegador', () => {
  // 03:00 UTC del 30 son las 22:00 del 29 en Lima.
  assert.equal(businessToday(new Date('2026-11-30T03:00:00Z')), '2026-11-29');
  assert.equal(businessToday(new Date('2026-11-30T06:00:00Z')), '2026-11-30');
});

// --- valores, variaciones y formato ---------------------------------------------

test('las dims en otro orden de claves son la misma fila', () => {
  assert.equal(dimsKey({ b: 1, a: 'x' }), dimsKey({ a: 'x', b: 1 }));
  const index = indexValues([value('m', 4, { dims: { b: 1, a: 'x' } })]);
  assert.equal(metricValue(index, 'm', 0, { a: 'x', b: 1 }), 4);
});

test('un valor nulo no es lo mismo que una fila ausente', () => {
  const index = indexValues([value('open_incidents_at_cutoff', null)]);
  assert.equal(metricValue(index, 'open_incidents_at_cutoff'), null);
  assert.equal(metricValue(index, 'otra'), undefined);
  assert.equal(formatValue(null, 'count'), NOT_AVAILABLE);
});

test('el desglose solo toma filas de una dimension', () => {
  const rows = dimensionRows([
    value('incidents_reported', 3),
    value('incidents_reported', 2, { dims: { severity: 'HIGH' } }),
    value('incidents_reported', 1, { dims: { type: 'DELAY' } }),
  ], 'incidents_reported', 'severity');
  assert.deepEqual(rows, [{ key: 'HIGH', value: 2 }]);
});

test('la variacion de una tasa es en puntos y la de un conteo es absoluta y relativa', () => {
  assert.deepEqual(computeDelta(66.67, 50, 'pct'), { absolute: 16.67, relative: null, points: true });
  assert.deepEqual(computeDelta(12, 8, 'count'), { absolute: 4, relative: 50, points: false });
  assert.deepEqual(computeDelta(3, 0, 'count'), { absolute: 3, relative: null, points: false });
  assert.equal(computeDelta(3, null, 'count'), null);
  assert.equal(computeDelta(undefined, 2, 'count'), null);
});

test('cada unidad tiene su formato', () => {
  assert.equal(formatValue(66.666, 'pct'), '66.67 %');
  assert.equal(formatValue(3, 'hours'), '3.0 h');
  assert.equal(formatValue(4.9, 'seconds'), '4.90 s');
  assert.equal(formatValue(12345, 'count'), '12,345');
  assert.equal(formatDelta({ absolute: 4, relative: 50, points: false }, 'count'), '+4 (+50.00 %)');
  assert.equal(formatDelta({ absolute: -1.5, relative: null, points: true }, 'pct'), '-1.50 pp');
  assert.equal(formatDelta({ absolute: 3, relative: null, points: false }, 'count'), '+3 (sin base)');
});

test('el tono de la variacion depende del sentido del indicador', () => {
  const up = { absolute: 2, relative: 10, points: false };
  assert.equal(deltaTone(up, 'higher'), 'good');
  assert.equal(deltaTone(up, 'lower'), 'bad');
  assert.equal(deltaTone(up, 'neutral'), 'neutral');
  assert.equal(deltaTone(null, 'higher'), 'neutral');
});

// --- versiones -----------------------------------------------------------------

test('la version vigente es el ultimo run completado del periodo', () => {
  const runs = [run(1), run(4, { status: 'FAILED' }), run(3, { supersedesRunId: '1' }), run(2, { periodStart: '2026-11-16' })];
  const latest = latestCompletedByPeriod(runs);
  assert.equal(latest.get('WEEKLY_OPERATIONS|2026-11-23'), '3');
  assert.deepEqual(versionInfo(runs[0], runs), { isCurrent: false, newerRunId: '3' });
  assert.deepEqual(versionInfo(runs[2], runs), { isCurrent: true, newerRunId: null });
  assert.equal(versionInfo(runs[1], runs).isCurrent, false);
});

// --- nombres de conductor --------------------------------------------------------

test('el nombre del conductor sale de iam cruzando por email', () => {
  const index = buildDriverNameIndex(
    [{ id: '1', email: 'Ana@Example.test' }, { id: '2', email: 'luis@example.test' }, { id: '3', email: null }],
    [
      { email: 'ana@example.test', firstName: 'Ana', lastName: 'Rojas ' },
      { email: 'luis@example.test', firstName: null, lastName: '' },
    ],
  );
  assert.equal(driverLabel(1, index), 'Ana Rojas');
  assert.equal(driverLabel('2', index), 'luis@example.test');
  assert.equal(driverLabel(3, index), 'Conductor #3');
  assert.equal(driverLabel(9, new Map()), 'Conductor #9');
});

// --- plantillas ----------------------------------------------------------------

test('operacion semanal: indicadores con variacion, severidades completas y conductores', () => {
  const view = buildWeeklyOperations([
    value('orders_delivered', 12),
    value('orders_delivered', 8, { offset: -1 }),
    value('delivery_on_time_rate_pct', 75, { unit: 'pct' }),
    value('delivery_on_time_rate_pct', 80, { offset: -1, unit: 'pct' }),
    value('open_incidents_at_cutoff', null),
    value('incidents_reported', 2, { dims: { severity: 'HIGH' } }),
    value('incidents_reported', 1, { dims: { type: 'DELAY' } }),
    value('incidents_reported', 3, { dims: { type: 'DAMAGE' } }),
    value('driver_deliveries', 5, { dims: { driver_id: 7 } }),
    value('driver_on_time_rate_pct', 60, { dims: { driver_id: 7 }, unit: 'pct' }),
    value('driver_deliveries', 9, { dims: { driver_id: 3 } }),
  ]);

  const delivered = view.kpis.find((kpi) => kpi.key === 'orders_delivered');
  assert.deepEqual(delivered?.delta, { absolute: 4, relative: 50, points: false });
  assert.deepEqual(view.kpis.find((kpi) => kpi.key === 'delivery_on_time_rate_pct')?.delta,
    { absolute: -5, relative: null, points: true });
  assert.equal(view.kpis.find((kpi) => kpi.key === 'open_incidents_at_cutoff')?.value, null);
  assert.equal(view.kpis.find((kpi) => kpi.key === 'orders_cancelled')?.value, null);
  assert.equal(view.hasPrevious, true);
  assert.deepEqual(view.incidentsBySeverity.map((row) => [row.key, row.value]),
    [['LOW', 0], ['MEDIUM', 0], ['HIGH', 2], ['CRITICAL', 0]]);
  assert.deepEqual(view.incidentsByType.map((row) => row.key), ['DAMAGE', 'DELAY']);
  assert.deepEqual(view.drivers.map((row) => row.driverId), ['3', '7']);
  assert.equal(view.drivers[1].onTimeRatePct, 60);
  assert.equal(view.drivers[0].onTimeRatePct, null);
  assert.equal(view.drivers[0].routesCompleted, 0);
});

test('nivel de servicio: la tendencia usa solo los meses congelados', () => {
  const view = buildMonthlyService([
    value('delivery_on_time_rate_pct', 66.67, { unit: 'pct', start: '2026-11-01' }),
    value('route_on_time_rate_pct', 50, { unit: 'pct', start: '2026-11-01' }),
    value('delivery_on_time_rate_pct', 70, { offset: -1, unit: 'pct', start: '2026-10-01' }),
  ]);
  assert.deepEqual(view.trend.map((point) => [point.label, point.deliveryOnTimeRatePct, point.routeOnTimeRatePct]),
    [['oct 2026', 70, null], ['nov 2026', 66.67, 50]]);
  assert.deepEqual(view.missingOffsets, [-2]);
});

test('estado del sistema e IA: desgloses ordenados y con etiquetas', () => {
  const view = buildSystemAi([
    value('analyses', 3),
    value('analyses', 1, { dims: { status: 'DEGRADED' } }),
    value('analyses', 2, { dims: { status: 'COMPLETED' } }),
    value('analyses', 1, { dims: { verdict: 'SIN_VEREDICTO' } }),
    value('analyses', 3, { dims: { capture_source: 'DESCONOCIDO' } }),
  ]);
  assert.deepEqual(view.byStatus.map((row) => row.label), ['Completado', 'Degradado']);
  assert.deepEqual(view.byVerdict.map((row) => row.label), ['Sin veredicto']);
  assert.deepEqual(view.byCaptureSource.map((row) => row.label), ['Desconocido']);
  assert.equal(view.hasPrevious, false);
  assert.equal(codeLabel('NO_MATCH'), 'No match');
});
