import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createIncidentOutcome, toCreateIncidentResult } from '../src/features/alerts/services/alertDetailState.ts';

const incidentId = '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31';

// R6.3 — si el conductor ya reporto la misma foto, la alerta se vincula a su incidente.

test('la respuesta de crear incidente conserva created, reason y el UUID del incidente', () => {
  assert.deepEqual(
    toCreateIncidentResult({ alertId: 'a', clientEvidenceId: 'e', incidentId, created: false, reason: 'DRIVER_REPORT_EXISTS' }),
    { incidentId, created: false, reason: 'DRIVER_REPORT_EXISTS' },
  );
  assert.deepEqual(toCreateIncidentResult({ incidentId, created: true, reason: null }), { incidentId, created: true, reason: null });
  assert.deepEqual(toCreateIncidentResult({}), { incidentId: null, created: false, reason: null });
});

test('vincular al reporte del conductor avisa y lleva a ese incidente', () => {
  assert.deepEqual(createIncidentOutcome({ incidentId, created: false, reason: 'DRIVER_REPORT_EXISTS' }), {
    title: 'Vinculada al reporte que ya hizo el conductor',
    incidentId,
  });
  assert.equal(createIncidentOutcome({ incidentId, created: true, reason: null }).title, 'Incidente creado desde la alerta');
  assert.equal(createIncidentOutcome({ incidentId, created: false, reason: null }).title, 'La alerta ya tenía un incidente vinculado');
  assert.equal(createIncidentOutcome({ incidentId: null, created: true, reason: null }).incidentId, null);
});
