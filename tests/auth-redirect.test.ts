import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CLIENT_REGISTRATION_PATH,
  DRIVER_REGISTRATION_PATH,
  getAuthRedirectPath,
} from '../src/app/auth/authRedirect.ts';

test('el intento pendiente de registro de conductor sobrevive al callback de Auth0', () => {
  const now = 1_800_000_000_000;
  const startedAt = String(now - 1000);
  assert.equal(getAuthRedirectPath('/dashboard', startedAt, now), '/auth/driver-registration');
  assert.equal(getAuthRedirectPath(undefined, startedAt, now), '/auth/driver-registration');
});

test('el intento pendiente de registro de cliente conserva su destino en Auth0', () => {
  const now = 1_800_000_000_000;
  assert.equal(getAuthRedirectPath('/', null, now, String(now - 1000)), CLIENT_REGISTRATION_PATH);
  assert.equal(getAuthRedirectPath(undefined, null, now, String(now - 1000)), CLIENT_REGISTRATION_PATH);
  assert.equal(CLIENT_REGISTRATION_PATH, '/auth/client-registration');
});

test('la intención de signup más reciente determina la ruta tras Auth0', () => {
  const now = 1_800_000_000_000;
  assert.equal(getAuthRedirectPath('/', String(now - 2000), now, String(now - 1000)), CLIENT_REGISTRATION_PATH);
  assert.equal(getAuthRedirectPath('/', String(now - 1000), now, String(now - 2000)), DRIVER_REGISTRATION_PATH);
});

test('el login normal conserva su destino y usa dashboard como respaldo', () => {
  assert.equal(getAuthRedirectPath('/', null, 1_800_000_000_000), '/');
  assert.equal(getAuthRedirectPath('/reports', null, 1_800_000_000_000), '/reports');
  assert.equal(getAuthRedirectPath(undefined, null, 1_800_000_000_000), '/dashboard');
});

test('una intención de registro vencida o con fecha inválida no altera el login normal', () => {
  const now = 1_800_000_000_000;
  assert.equal(getAuthRedirectPath('/', String(now - 24 * 60 * 60 * 1000), now), '/');
  assert.equal(getAuthRedirectPath('/', 'invalid', now), '/');
});
