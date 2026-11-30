import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toNarrative } from '../src/features/reports/model/mappers.ts';
import { anomalyLine, narrativeBadge, shouldPollNarrative } from '../src/features/reports/model/narrative.ts';
import { readPrintDocument } from '../src/features/reports/model/printDocument.ts';
import type { ReportRunDetail } from '../src/features/reports/types/index.ts';

const raw = {
  source: 'LLM', summary: ' La semana cerro con 25 entregas. ', highlights: ['Uno', '', 3, 'Dos'],
  anomalies: [
    { metric: 'orders_cancelled', label: 'Pedidos cancelados', unit: 'count', value: '12', baseline: 0, direction: 'UP', score: 99, historyPeriods: 8 },
    { label: 'roto', value: 'x', baseline: 1 },
  ],
  modelId: 'us.amazon.nova-pro-v1:0', fallbackReason: null, numbersChecked: 6, generatedAt: '2026-11-30T12:01:00Z',
};

test('la narrativa se mapea limpia: sin puntos vacios y sin anomalias rotas', () => {
  const n = toNarrative(raw);
  assert.ok(n);
  assert.equal(n.summary, 'La semana cerro con 25 entregas.');
  assert.deepEqual(n.highlights, ['Uno', 'Dos']);
  assert.equal(n.anomalies.length, 1);
  assert.equal(n.anomalies[0].value, 12);
  assert.equal(toNarrative({ summary: '  ' }), null);
  assert.equal(toNarrative(undefined), null);
});

test('el origen dice si lo redacto la IA con cifras verificadas o las reglas y por que', () => {
  assert.deepEqual(narrativeBadge(toNarrative(raw)!), { label: 'Redactado con IA', detail: 'Cifras verificadas contra el reporte (6 comprobadas).' });
  const rules = toNarrative({ ...raw, source: 'RULES', fallbackReason: 'El modelo no respondio.' })!;
  assert.deepEqual(narrativeBadge(rules), { label: 'Resumen automatico', detail: 'El modelo no respondio.' });
});

test('una anomalia se lee con su unidad y su sentido', () => {
  assert.equal(anomalyLine(toNarrative(raw)!.anomalies[0]), 'Pedidos cancelados: 12, por encima de lo habitual (0)');
  assert.equal(anomalyLine({ metric: 'm', label: 'Entregas a tiempo', unit: 'pct', value: 70, baseline: 90.5, direction: 'DOWN', score: 5, historyPeriods: 8 }),
    'Entregas a tiempo: 70.00 %, por debajo de lo habitual (90.50 %)');
});

const detail = (overrides: Partial<ReportRunDetail> = {}): ReportRunDetail => ({
  run: {
    id: '1', template: 'WEEKLY_OPERATIONS', title: 'Operacion semanal', periodStart: '2026-11-23', periodEnd: '2026-11-30',
    trigger: 'SCHEDULED', status: 'COMPLETED', requestedAt: '2026-11-30T12:00:00Z', completedAt: '2026-11-30T12:00:04Z',
    dataBuiltAt: null, dataStaleWarning: false, valueCount: 1, supersedesRunId: null, failureReason: null,
  },
  values: [],
  ...overrides,
});

test('se sigue consultando el run hasta que llega la narrativa, con tope de 2 minutos', () => {
  const t0 = Date.parse('2026-11-30T12:00:04Z');
  assert.equal(shouldPollNarrative(detail(), t0 + 10_000), true);
  assert.equal(shouldPollNarrative(detail(), t0 + 121_000), false);
  assert.equal(shouldPollNarrative(detail({ narrative: toNarrative(raw) }), t0 + 10_000), false);
  assert.equal(shouldPollNarrative(detail({ run: { ...detail().run, status: 'FAILED' } }), t0), false);
});

test('el documento de impresion trae la narrativa', () => {
  const doc = readPrintDocument({ run: { ...detail().run, id: 1 }, values: [], driverNames: {}, narrative: raw });
  assert.equal(doc?.detail.narrative?.source, 'LLM');
});
