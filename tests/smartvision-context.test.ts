import assert from 'node:assert/strict';
import { test } from 'node:test';
import fixtures from './fixtures/smartvision.json' with { type: 'json' };
import { mapAlerts } from '../src/features/alerts/services/alertMappers.ts';
import { mapEvidenceAnalyses } from '../src/features/evidence-analyses/services/evidenceMappers.ts';

// R1.3 — alerta, analisis e incidente comparten el mismo `context` del BFF.

const context = {
  driver: { id: 17, displayName: 'conductor17@fleet.example', email: 'conductor17@fleet.example' },
  route: { id: 552, title: 'Ruta 552 - centro' },
  vehicle: { id: 9, plateNumber: 'XYZ-987', source: 'ROUTE' },
  order: { id: 9401, label: 'Calle Mayor 1, Madrid' },
  degradedSections: [],
};

test('la fila de alerta lee conductor, ruta, vehiculo y pedido de context', () => {
  const row = { ...fixtures.alerts[0], driver: null, route: null, vehicle: null, order: null, context };
  const [alert] = mapAlerts([row]).alerts;
  assert.equal(alert.driverId, 17);
  assert.equal(alert.driverName, 'conductor17@fleet.example');
  assert.equal(alert.routeId, 552);
  assert.equal(alert.routeTitle, 'Ruta 552 - centro');
  assert.equal(alert.vehicleId, 9);
  assert.equal(alert.vehiclePlate, 'XYZ-987');
  assert.equal(alert.orderId, 9401);
  assert.equal(alert.orderLabel, 'Calle Mayor 1, Madrid');
});

test('context gana a los campos de compatibilidad y el historial lo lee igual', () => {
  const [analysis] = mapEvidenceAnalyses([{ ...fixtures.analyses[0], context }]).analyses;
  assert.equal(analysis.driverName, 'conductor17@fleet.example');
  assert.equal(analysis.vehiclePlate, 'XYZ-987');
  assert.equal(analysis.orderLabel, 'Calle Mayor 1, Madrid');
});

test('una parte de context que no se pudo leer queda null y su motivo llega a degradedSections', () => {
  const degraded = {
    driver: null, route: null, vehicle: null, order: { id: 19, label: null },
    degradedSections: [{ section: 'route', reason: 'fleet-service esta caido o no responde (HTTP 503)' }],
  };
  const row = { ...fixtures.alerts[0], driver: null, route: null, vehicle: null, order: null, context: degraded, degradedSections: [] };
  const { alerts, degradedSections } = mapAlerts([row]);
  assert.equal(alerts[0].routeTitle, null);
  assert.equal(alerts[0].vehiclePlate, null);
  assert.equal(alerts[0].orderLabel, null);
  assert.equal(alerts[0].orderId, 19);
  assert.deepEqual(alerts[0].degradedSections, degraded.degradedSections);
  assert.deepEqual(degradedSections, degraded.degradedSections);
});

test('sin context se siguen leyendo los campos anteriores', () => {
  const [alert] = mapAlerts({ alerts: fixtures.alerts }).alerts;
  assert.equal(alert.driverName, 'driver@example.test');
  assert.equal(alert.vehiclePlate, 'ABC-123');
});

test('la fila de la bandeja conserva message_code para nombrar la alerta', () => {
  const row = { ...fixtures.alerts[0], alert: { ...fixtures.alerts[0].alert, messageCode: 'EVIDENCE_OCR_FAILED', messageParams: {} } };
  const [alert] = mapAlerts([row]).alerts;
  assert.equal(alert.messageCode, 'EVIDENCE_OCR_FAILED');
  assert.deepEqual(alert.messageParams, {});
});
