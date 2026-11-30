import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Auth0Context } from '@auth0/auth0-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vite } from './helpers/vite.mjs';

const { DriverRegistrationPage } = await vite.ssrLoadModule('/src/features/drivers/pages/DriverRegistrationPage.tsx');
const { ClientRegistrationPage } = await vite.ssrLoadModule('/src/features/profile/pages/ClientRegistrationPage.tsx');
const { DriverMobileNoticePage } = await vite.ssrLoadModule('/src/features/drivers/pages/DriverMobileNoticePage.tsx');
const { LoginForm } = await vite.ssrLoadModule('/src/features/auth/components/LoginForm.tsx');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { driversService } = await vite.ssrLoadModule('/src/features/drivers/services/driversService.ts');
const { setAuthTokenGetter } = await vite.ssrLoadModule('/src/lib/auth0Token.ts');

function renderRegistration(user) {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    createElement(Auth0Context.Provider, { value: { user, isAuthenticated: true, isLoading: false } },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, null, createElement(DriverRegistrationPage)),
      ),
    ),
  );
  client.clear();
  return html;
}

test('el autorregistro de conductor pide licencia y no permite editar el email Auth0', () => {
  const html = renderRegistration({
    sub: 'google-oauth2|driver',
    email: 'driver@example.test',
    'https://cobox/roles': ['ROLE_DRIVER'],
  });
  assert.match(html, /Completa tu registro de conductor/);
  assert.match(html, /driver@example\.test/);
  assert.match(html, /id="driver-licenceNumber"/);
  assert.doesNotMatch(html, /id="driver-email"/);
});

test('sin ROLE_DRIVER no aparece el formulario ni se habilita el alta', () => {
  const html = renderRegistration({ sub: 'auth0|user', email: 'user@example.test' });
  assert.match(html, /Auth0 no habilitó el rol de conductor/);
  assert.doesNotMatch(html, /id="driver-licenceNumber"/);
});

test('el login separa ingreso, signup de conductor y signup de cliente', () => {
  const html = renderToStaticMarkup(
    createElement(Auth0Context.Provider, { value: { isAuthenticated: false, isLoading: false, loginWithRedirect: () => {} } },
      createElement(MemoryRouter, null, createElement(LoginForm)),
    ),
  );
  assert.match(html, /Ingresar/);
  assert.match(html, /Registrarse como conductor/);
  assert.match(html, /Registrarse como cliente/);
});

test('el aviso de conductor móvil ofrece regresar al login', () => {
  const html = renderToStaticMarkup(
    createElement(Auth0Context.Provider, { value: { logout: () => {} } },
      createElement(DriverMobileNoticePage),
    ),
  );
  assert.match(html, /Accede desde la app móvil/);
  assert.match(html, /Regresar a inicio/);
});

test('el alta de cliente reutiliza los datos y campos del perfil CoBox', () => {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    createElement(Auth0Context.Provider, { value: { user: { sub: 'auth0|client', email: 'client@example.test', given_name: 'Ana', family_name: 'Ríos' }, isAuthenticated: true, isLoading: false, logout: () => {} } },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, null, createElement(ClientRegistrationPage)),
      ),
    ),
  );
  client.clear();
  assert.match(html, /Completa tu registro de cliente/);
  assert.doesNotMatch(html, /No se pudo cargar tu perfil de CoBox/);
  assert.match(html, /client@example\.test/);
  // Los campos los enlaza `FormField` (ux-foundations R8.4): se buscan por su etiqueta.
  const input = (label) => {
    const id = html.match(new RegExp(`<label for="([^"]+)"[^>]*>${label}`))?.[1];
    assert.ok(id, label);
    return html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? '';
  };
  assert.match(input('Nombres'), /value="Ana"/);
  assert.match(input('Apellidos'), /value="Ríos"/);
  assert.match(input('Teléfono'), /type="tel"/);
  assert.match(input('Correo de la cuenta'), /readOnly=""/);
});

test('el autorregistro usa POST /api/v1/drivers con JWT y el contrato del backend', async () => {
  const originalAdapter = fleetApi.defaults.adapter;
  setAuthTokenGetter(async () => 'driver-token');
  const payload = { email: 'driver@example.test', licenceNumber: '123456789' };
  let saved;
  fleetApi.defaults.adapter = async (config) => {
    assert.equal(config.url, '/api/v1/drivers');
    assert.equal(config.method, 'post');
    assert.equal(config.headers.Authorization, 'Bearer driver-token');
    saved = JSON.parse(config.data);
    return {
      config, status: 201, statusText: 'Created', headers: {},
      data: { id: 52, email: 'driver@example.test', licenceNumber: '123456789', driverStatus: 'AVAILABLE' },
    };
  };

  try {
    const created = await driversService.createDriver(payload);
    assert.deepEqual(saved, payload);
    assert.equal(created.id, '52');
    assert.equal(created.email, payload.email);
  } finally {
    fleetApi.defaults.adapter = originalAdapter;
    setAuthTokenGetter(null);
  }
});
