import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toIncidentDetail } from '../src/features/incidents/services/incidentMappers.ts';

// R1.2 — GET /api/v1/desktop/incidents/{incidentId}: el incidente y el mismo context que la alerta.
const resource = {
  incident: {
    id: 41, incidentId: '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31', type: 'SMARTVISION_TELEMETRY_MISSING',
    description: 'Sin datos de recorrido de la ruta.', reportedAt: '2026-10-05T09:05:00', severity: 'MEDIUM',
    status: 'RESOLVED', responsibleUserId: 99, sourceType: 'AI_ALERT',
    sourceAlertId: 'b7d2c9a1-5e34-4f80-9c6a-1d0b7e5a3f42', sourceClientEvidenceId: '3f9c1d84-2b7a-4c5e-9a10-6d2f8b41c0e7',
    reportedByIssuer: null, reportedBySubject: null, reportedByDriverId: null,
    routeId: 552, orderId: 9401, captureContextId: null, resolvedAt: '2026-10-05T11:30:00Z', driverId: 17,
  },
  context: {
    driver: { id: 17, displayName: 'conductor17@fleet.example', email: 'conductor17@fleet.example' },
    route: { id: 552, title: 'Ruta 552 - centro' },
    vehicle: { id: 9, plateNumber: 'ABC-123', source: 'ROUTE' },
    order: null,
    degradedSections: [{ section: 'order', reason: 'delivery-service no tiene el pedido 9401' }],
  },
};

test('el detalle del BFF trae el incidente con resolvedAt, conductor, ruta y pedido', () => {
  const detail = toIncidentDetail(resource);
  assert.equal(detail.incident.incidentId, resource.incident.incidentId);
  assert.equal(detail.incident.status, 'RESOLVED');
  assert.equal(detail.incident.resolvedAt, '2026-10-05T11:30:00Z');
  assert.equal(detail.incident.driverId, 17);
  assert.equal(detail.incident.routeId, 552);
  assert.equal(detail.incident.orderId, 9401);
  assert.equal(detail.incident.sourceClientEvidenceId, resource.incident.sourceClientEvidenceId);
});

test('el contexto del incidente es el mismo objeto que en alerta y analisis, con sus degradaciones', () => {
  const { context, degradedSections } = toIncidentDetail(resource);
  assert.equal(context.driverName, 'conductor17@fleet.example');
  assert.equal(context.routeTitle, 'Ruta 552 - centro');
  assert.equal(context.vehiclePlate, 'ABC-123');
  assert.equal(context.orderId, null, 'un pedido que no se pudo leer no se rellena');
  assert.equal(context.orderLabel, null);
  assert.deepEqual(degradedSections, resource.context.degradedSections);
});

test('una respuesta sin incidente es un error, no un incidente vacio', () => {
  assert.throws(() => toIncidentDetail({ context: resource.context }), /incidente/);
  assert.throws(() => toIncidentDetail(null), /incidente/);
});
