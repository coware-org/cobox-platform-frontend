import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incidentPath, incidentToOpen } from '../src/features/incidents/navigation.ts';

const a = { incidentId: '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31' };
const b = { incidentId: '11111111-6c08-4b35-8d19-2f7b6a0c5d31' };

test('la ruta al incidente lo identifica por su UUID', () => {
  assert.equal(incidentPath(a.incidentId), `/incidents?incidentId=${a.incidentId}`);
  assert.equal(incidentPath('a b'), '/incidents?incidentId=a%20b');
});

test('se abre el incidente de la url por id, aunque no venga de la alerta de origen', () => {
  // Un incidente DRIVER vinculado por DRIVER_REPORT_EXISTS no se encuentra por sourceAlertId.
  assert.deepEqual(incidentToOpen([a, b], { incidentId: b.incidentId, sourceIncidentId: null }), { key: `id:${b.incidentId}`, incident: b });
  assert.deepEqual(incidentToOpen([a, b], { incidentId: null, sourceAlertId: 'x', sourceIncidentId: a.incidentId }), { key: 'alert:x', incident: a });
  assert.equal(incidentToOpen([a], { incidentId: b.incidentId }), null, 'sin coincidencia no se abre nada');
  assert.equal(incidentToOpen([a, b], {}), null);
});
