import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incidentPath } from '../src/features/incidents/navigation.ts';

const a = { incidentId: '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31' };

test('la ruta al incidente lo identifica por su UUID', () => {
  assert.equal(incidentPath(a.incidentId), `/incidents?incidentId=${a.incidentId}`);
  assert.equal(incidentPath('a b'), '/incidents?incidentId=a%20b');
});
