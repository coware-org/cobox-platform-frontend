import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as shared from '../src/lib/measured.ts';

test('un valor ausente nunca se convierte en 0: lleva su motivo', () => {
  assert.deepEqual(shared.value(0), { kind: 'value', value: 0 });
  assert.deepEqual(shared.notMeasured('Sin telemetría'), { kind: 'not_measured', reason: 'Sin telemetría' });
  assert.deepEqual(shared.notApplicable('Foto de entrega'), { kind: 'not_applicable', reason: 'Foto de entrega' });
  assert.equal(shared.measuredText(shared.value(0), String), '0');
  assert.equal(shared.measuredText(shared.notMeasured<number>('x'), String), 'No medido');
  assert.equal(shared.measuredText(shared.notApplicable<number>('x'), String), 'No aplica');
});
