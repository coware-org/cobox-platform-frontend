import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  AuthSessionExpiredError, getAccessToken, requiresReauthentication, resetAuthTokenStateForTests,
  setAuthTokenGetter, setSessionExpiredHandler,
} from '../src/lib/auth0Token.ts';
import { attachAuth, shouldAttemptRelogin } from '../src/lib/authHttp.ts';

afterEach(() => resetAuthTokenStateForTests());

test('sin sesión no hay token y no se avisa nada', async () => {
  let notified = 0;
  setSessionExpiredHandler(() => { notified += 1; });
  assert.equal(await getAccessToken(), null);
  assert.equal(notified, 0);
});

test('un error de sesión pide re-login una sola vez y falla la petición', async () => {
  let notified = 0;
  setSessionExpiredHandler(() => { notified += 1; });
  setAuthTokenGetter(async () => { throw Object.assign(new Error('x'), { error: 'missing_refresh_token' }); });
  await assert.rejects(getAccessToken(), AuthSessionExpiredError);
  await assert.rejects(getAccessToken(), AuthSessionExpiredError);
  assert.equal(notified, 1);
});

test('un error de red se propaga sin pedir re-login', async () => {
  let notified = 0;
  setSessionExpiredHandler(() => { notified += 1; });
  setAuthTokenGetter(async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(getAccessToken(), TypeError);
  assert.equal(notified, 0);
});

test('clasifica los códigos de Auth0 que exigen volver a iniciar sesión', () => {
  assert.equal(requiresReauthentication({ error: 'login_required' }), true);
  assert.equal(requiresReauthentication({ error: 'invalid_grant' }), true);
  assert.equal(requiresReauthentication({ error: 'timeout' }), false);
  assert.equal(requiresReauthentication(null), false);
});

function fakeAxios() {
  const handlers: { request?: (c: unknown) => Promise<unknown>; reject?: (e: unknown) => Promise<unknown> } = {};
  const instance = {
    interceptors: {
      request: { use: (fn: (c: unknown) => Promise<unknown>) => { handlers.request = fn; } },
      response: { use: (_ok: unknown, fn: (e: unknown) => Promise<unknown>) => { handlers.reject = fn; } },
    },
  };
  return { instance, handlers };
}

test('attachAuth añade el bearer y avisa ante un 401', async () => {
  let notified = 0;
  setSessionExpiredHandler(() => { notified += 1; });
  setAuthTokenGetter(async () => 'tok');
  const { instance, handlers } = fakeAxios();
  attachAuth(instance as never);

  const config = await handlers.request!({ headers: {} }) as { headers: Record<string, string> };
  assert.equal(config.headers.Authorization, 'Bearer tok');

  await assert.rejects(handlers.reject!({ response: { status: 403 } }));
  assert.equal(notified, 0);
  await assert.rejects(handlers.reject!({ response: { status: 401 } }));
  assert.equal(notified, 1);
});

test('el re-login por 401 se limita a uno por minuto', () => {
  assert.equal(shouldAttemptRelogin(null, 1_000), true);
  assert.equal(shouldAttemptRelogin(1_000, 30_000), false);
  assert.equal(shouldAttemptRelogin(1_000, 61_000), true);
  assert.equal(shouldAttemptRelogin(Number.NaN, 5), true);
});
