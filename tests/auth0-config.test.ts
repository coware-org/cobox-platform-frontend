import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Auth0ConfigError, readAuth0Config } from '../src/config/auth0Config.ts';

test('lee y normaliza la configuración completa', () => {
  const config = readAuth0Config({
    VITE_AUTH0_DOMAIN: ' https://dev-x.us.auth0.com/ ',
    VITE_AUTH0_CLIENT_ID: 'abc',
    VITE_AUTH0_AUDIENCE: 'https://api.coboxsv.dev',
  });
  assert.deepEqual(config, { domain: 'dev-x.us.auth0.com', clientId: 'abc', audience: 'https://api.coboxsv.dev' });
});

test('falla al arrancar si falta la audiencia u otro valor', () => {
  assert.throws(
    () => readAuth0Config({ VITE_AUTH0_DOMAIN: 'd', VITE_AUTH0_CLIENT_ID: '  ' }),
    (error: unknown) => error instanceof Auth0ConfigError
      && error.missing.join() === 'VITE_AUTH0_CLIENT_ID,VITE_AUTH0_AUDIENCE',
  );
});
