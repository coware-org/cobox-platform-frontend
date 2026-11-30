import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALERT_NOTE_MAX, ALERT_NOTE_MIN, alertActions, validateAlertNote } from '../src/features/alerts/services/alertDetailState.ts';

// R8.2 / R8.5 — reabrir una alerta resuelta exige una nota de 5 a 2000 caracteres, como el backend.

test('la nota de reapertura sigue la misma regla que el backend', () => {
  assert.equal(ALERT_NOTE_MIN, 5);
  assert.equal(ALERT_NOTE_MAX, 2000);
  assert.deepEqual(validateAlertNote('  foto nueva  '), { ok: true, notes: 'foto nueva' });
  assert.match(validateAlertNote('').ok ? '' : validateAlertNote('').error, /obligatoria/);
  const short = validateAlertNote('  abcd ');
  assert.equal(short.ok, false);
  assert.match(short.ok ? '' : short.error, /al menos 5 caracteres/);
  const long = validateAlertNote('x'.repeat(2001));
  assert.equal(long.ok, false);
  assert.match(long.ok ? '' : long.error, /2000/);
  assert.equal(validateAlertNote('x'.repeat(2000)).ok, true);
});

test('una alerta resuelta ofrece Reabrir en lugar de Resolver', () => {
  assert.deepEqual(alertActions('RESOLVED'), { canAcknowledge: false, canResolve: false, canReopen: true });
  assert.deepEqual(alertActions('OPEN'), { canAcknowledge: true, canResolve: true, canReopen: false });
  assert.deepEqual(alertActions('ACKNOWLEDGED'), { canAcknowledge: false, canResolve: true, canReopen: false });
  assert.deepEqual(alertActions(undefined), { canAcknowledge: false, canResolve: false, canReopen: false });
});
