import assert from 'node:assert/strict';
import { test } from 'node:test';
import fixtures from './fixtures/smartvision.json' with { type: 'json' };
import { mapAlerts, toAlertDetail } from '../src/features/alerts/services/alertMappers.ts';

const detailResource = fixtures.alertDetail;

// R1.1 / R1.5 — el detalle de alerta sale del BFF con el mismo contexto que la fila.

test('el detalle del BFF trae la alerta, su analisis, el incidente vinculado y el contexto', () => {
  const detail = toAlertDetail(detailResource);
  assert.equal(detail.alertId, detailResource.alert.alertId);
  assert.equal(detail.status, 'ACKNOWLEDGED');
  assert.equal(detail.messageCode, 'EVIDENCE_AMBIGUOUS');
  assert.deepEqual(detail.messageParams, { confidenceScore: 61.2 });
  assert.equal(detail.acknowledgedBy, 'auth0|6650c0f1a2b3c4d5e6f70812');
  assert.equal(detail.resolvedBy, null);
  assert.equal(detail.driverName, 'driver@example.test');
  assert.equal(detail.vehiclePlate, 'ABC-123');
  assert.equal(detail.orderLabel, 'Av. Arequipa 100, Lima');

  assert.equal(detail.analysis?.evidenceId, detailResource.analysis.clientEvidenceId);
  assert.equal(detail.analysis?.fraudRisk, 'MEDIUM');
  assert.equal(detail.analysis?.routeTitle, 'Ruta Lima', 'el analisis hereda el contexto del detalle');

  assert.deepEqual(detail.incident, {
    id: 41, incidentId: '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31', type: 'SMARTVISION_EVIDENCE_REVIEW_REQUIRED',
    sourceType: 'AI_ALERT', status: 'IN_PROGRESS', severity: 'MEDIUM', reportedAt: '2026-10-05T15:20:00', resolvedAt: null,
  });
});

test('la fila es un subconjunto del detalle: no hace falta fusionarlas', () => {
  const row = mapAlerts([{ ...fixtures.alerts[0], context: detailResource.context }]).alerts[0];
  const detail = toAlertDetail(detailResource);
  for (const key of ['alertId', 'evidenceId', 'severity', 'type', 'driverId', 'driverName', 'routeId', 'routeTitle', 'vehicleId', 'vehiclePlate', 'orderId'] as const) {
    if (row[key] !== null) assert.equal(detail[key], row[key], key);
  }
});

test('un analisis o un incidente que no se pudo leer quedan null con su motivo', () => {
  const detail = toAlertDetail({
    ...detailResource,
    analysis: null,
    incident: null,
    degradedSections: [
      { section: 'smartvision.analysis', reason: 'ai-validation-service esta caido o no responde (HTTP 503)' },
      { section: 'incident', reason: 'incident-service esta caido o no responde (HTTP 503)' },
    ],
  });
  assert.equal(detail.analysis, null);
  assert.equal(detail.incident, null);
  assert.deepEqual(detail.degradedSections?.map((section) => section.section), ['smartvision.analysis', 'incident']);
});

test('una alerta anterior a V4 no inventa codigo, auditoria ni incidente', () => {
  const detail = toAlertDetail({ alert: fixtures.alerts[0].alert, analysis: null, context: null, degradedSections: [] });
  assert.equal(detail.messageCode, null);
  assert.deepEqual(detail.messageParams, {});
  assert.equal(detail.acknowledgedBy, null);
  assert.equal(detail.reopenedAt, null);
  assert.equal(detail.incident, null);
  assert.equal(detail.analysis, null);
});
