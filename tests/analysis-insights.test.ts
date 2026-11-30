import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_INSIGHT_ROWS, formatRate, parseInsightsResponse, sortFindings, toInsightsRequest,
} from '../src/features/evidence-analyses/services/insightsMapper.ts';

const analysis = (overrides: Record<string, unknown> = {}) => ({
  clientEvidenceId: 'e1', analysisId: null, evidenceId: 'e1', evidenceUrl: 'https://private/photo', thumbnailUrl: null,
  objectKey: 'drivers/1/secret', evidenceType: 'DELIVERY_PHOTO', status: 'FRAUD_SUSPECTED', provider: 'AWS',
  driverId: 1, driverName: 'Ana', routeId: 7, routeTitle: 'Ruta Lima', vehicleId: 3, vehiclePlate: 'ABC-123',
  orderId: 9, orderLabel: 'Orden 9', confidence: 40, fraudScore: 0.9, fraudRisk: 'HIGH', summary: 'x', failureReason: null,
  detectedLabels: ['Car', ' ', 'Road'], analysisData: null,
  dimensional: {
    visualAssessment: null, visualConfidence: null, geographicAssessment: 'MISMATCH', contextAssessment: null,
    verdict: 'INCONSISTENT', reasonCodes: { known: ['GEO_MISMATCH'], unknown: ['NEW_CODE'] },
    recommendation: 'REJECT', captureSource: 'CAMERA',
  },
  createdAt: '2026-11-01T10:00:00Z', processedAt: null, ocrText: 'RUC 20123',
  ...overrides,
});

test('la peticion solo lleva datos de analisis, sin claves, urls ni OCR', () => {
  const request = toInsightsRequest([analysis()] as never, { status: 'FRAUD_SUSPECTED', driverId: undefined });
  const row = request.analyses[0];
  assert.equal(row.verdict, 'INCONSISTENT');
  assert.deepEqual(row.reasonCodes, ['GEO_MISMATCH', 'NEW_CODE']);
  assert.deepEqual(row.labels, ['Car', 'Road']);
  assert.equal(row.createdAt, '2026-11-01T10:00:00.000Z');
  assert.deepEqual(request.filters, { status: 'FRAUD_SUSPECTED' });
  const serialized = JSON.stringify(request);
  assert.ok(!serialized.includes('secret'));
  assert.ok(!serialized.includes('https://private'));
  assert.ok(!serialized.includes('RUC 20123'));
});

test('cada fila envia fraudRisk, la categoria con la que report-service calcula fraudRate', () => {
  const [high, notEvaluated, legacy] = toInsightsRequest([
    analysis(),
    analysis({ createdAt: '2026-10-31T10:00:00Z', fraudRisk: 'NOT_EVALUATED', fraudScore: 0 }),
    analysis({ createdAt: '2026-10-30T10:00:00Z', fraudRisk: null, fraudScore: 0.2 }),
  ] as never).analyses;
  assert.equal(high.fraudRisk, 'HIGH');
  assert.equal(notEvaluated.fraudRisk, 'NOT_EVALUATED');
  assert.equal(legacy.fraudRisk, null, 'sin categoria el riesgo es desconocido, no se deduce de fraudScore');
  // fraudScore era una constante por regla; report-service lo ignora y la web deja de enviarlo.
  assert.ok(!('fraudScore' in high));
});

test('la peticion respeta el tope de filas del backend', () => {
  const many = Array.from({ length: MAX_INSIGHT_ROWS + 20 }, () => analysis());
  assert.equal(toInsightsRequest(many as never).analyses.length, MAX_INSIGHT_ROWS);
});

test('valores no finitos y fechas invalidas se envian como null', () => {
  const row = toInsightsRequest([analysis({ confidence: Number.NaN, createdAt: 'ayer', dimensional: null })] as never).analyses[0];
  assert.equal(row.confidence, null);
  assert.equal(row.createdAt, null);
  assert.deepEqual(row.reasonCodes, []);
});

test('la respuesta se lee de forma defensiva', () => {
  const parsed = parseInsightsResponse({
    summary: ' Resumen ', source: 'AI', model: 'us.amazon.nova-pro-v1:0',
    findings: [{ title: 'A', detail: 'B', severity: 'RARA' }, { title: '', detail: 'x', severity: 'INFO' }],
    recommendations: ['Hacer algo', 3],
    metrics: { attentionRate: 0.5, fraudRate: 0.25, averageConfidence: 70 },
    scope: { analyses: 4, incidents: 2 },
  });
  assert.equal(parsed.summary, 'Resumen');
  assert.deepEqual(parsed.findings, [{ title: 'A', detail: 'B', severity: 'INFO' }]);
  assert.deepEqual(parsed.recommendations, ['Hacer algo']);
  assert.equal(parsed.analysesCount, 4);
  assert.equal(parsed.fraudRate, 0.25);
  assert.throws(() => parseInsightsResponse({ findings: [] }));
  assert.equal(parseInsightsResponse({ summary: 'x', source: 'OTRO' }).source, 'RULES');
});

test('los hallazgos se ordenan por severidad y las tasas se formatean', () => {
  const sorted = sortFindings([
    { title: 'i', detail: 'd', severity: 'INFO' },
    { title: 'c', detail: 'd', severity: 'CRITICAL' },
    { title: 'w', detail: 'd', severity: 'WARNING' },
  ]);
  assert.deepEqual(sorted.map((f) => f.severity), ['CRITICAL', 'WARNING', 'INFO']);
  assert.equal(formatRate(null), '-');
  assert.equal(formatRate(0.125), '12.5%');
});

test('se envían las 300 filas más recientes, sin mutar la lista y con fechas inválidas al final', async () => {
  const { mostRecent } = await import('../src/features/evidence-analyses/services/insightsMapper.ts');
  const rows = [
    { id: 'sin-fecha', createdAt: null },
    { id: 'vieja', createdAt: '2026-11-01T10:00:00Z' },
    { id: 'invalida', createdAt: 'ayer' },
    { id: 'nueva', createdAt: '2026-11-29T10:00:00Z' },
    { id: 'empate-1', createdAt: '2026-11-15T10:00:00Z' },
    { id: 'empate-2', createdAt: '2026-11-15T10:00:00Z' },
  ];
  const copy = rows.map((r) => r.id);
  assert.deepEqual(mostRecent(rows, 4).map((r) => r.id), ['nueva', 'empate-1', 'empate-2', 'vieja']);
  assert.deepEqual(mostRecent(rows, 10).slice(-2).map((r) => r.id), ['sin-fecha', 'invalida']);
  assert.deepEqual(rows.map((r) => r.id), copy);
});
