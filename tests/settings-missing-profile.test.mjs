import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Auth0Context } from '@auth0/auth0-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import { vite } from './helpers/vite.mjs';

const { SettingsPage } = await vite.ssrLoadModule('/src/features/settings/pages/SettingsPage.tsx');
const { settingsService } = await vite.ssrLoadModule('/src/features/settings/services/settingsService.ts');
const { shouldRetryProfileRequest } = await vite.ssrLoadModule('/src/features/profile/hooks/useProfile.ts');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');

const user = { sub: 'google-oauth2|example', email: 'jhon@example.test', name: 'Jhon Galvez', 'https://cobox/roles': ['ROLE_MANAGER'] };
const stored = { id: 42, auth0Subject: user.sub, email: user.email, firstName: 'Juan', lastName: 'Gálvez', roles: ['ROLE_MANAGER'], active: true };
const forbidden = () => new AxiosError('Forbidden', undefined, undefined, undefined, { status: 403 });

function render(Component, { client = new QueryClient(), path = '/dashboard' } = {}) {
  const html = renderToStaticMarkup(
    createElement(Auth0Context.Provider, { value: { user, isAuthenticated: true, isLoading: false } },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, { initialEntries: [path] },
          createElement(ToastContext.Provider, { value: { toast: () => {} } }, createElement(Component)),
        ),
      ),
    ),
  );
  client.clear();
  return html;
}

async function failedQuery(queryKey, error) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await client.fetchQuery({ queryKey, queryFn: () => Promise.reject(error) }).catch(() => {});
  return client;
}

test('solo la red y los 5xx reintentan /users/me; un 404 nunca entra en bucle', () => {
  assert.equal(shouldRetryProfileRequest(0, new AxiosError('Network Error')), true);
  assert.equal(shouldRetryProfileRequest(0, new AxiosError('error', undefined, undefined, undefined, { status: 503 })), true);
  assert.equal(shouldRetryProfileRequest(1, new AxiosError('Network Error')), false);
  for (const status of [400, 401, 403, 404]) {
    assert.equal(shouldRetryProfileRequest(0, new AxiosError('error', undefined, undefined, undefined, { status })), false);
  }
});

test('configuración distingue perfil inexistente (404) de denegación y fallo de red', async () => {
  const originalAdapter = fleetApi.defaults.adapter;
  try {
    for (const status of [404, 401, 403, 500]) {
      fleetApi.defaults.adapter = async (config) => {
        throw new AxiosError('error', undefined, config, undefined, { status });
      };
      if (status === 404) assert.equal(await settingsService.getSettings(), null);
      else await assert.rejects(settingsService.getSettings(), (error) => error.response.status === status);
    }
    fleetApi.defaults.adapter = async () => { throw new AxiosError('Network Error'); };
    await assert.rejects(settingsService.getSettings(), /Network Error/);
  } finally {
    fleetApi.defaults.adapter = originalAdapter;
  }
});

test('configuración sin perfil sale de la carga y enlaza a Perfil', () => {
  const client = new QueryClient();
  client.setQueryData(['settings', 'me'], null);
  const html = render(SettingsPage, { client });
  assert.match(html, /Aún no tienes un perfil en CoBox/);
  assert.match(html, /href="\/profile"/);
  assert.doesNotMatch(html, /animate-pulse|settings-name/);
});

test('configuración con un error real lo muestra en vez de quedarse cargando', async () => {
  const html = render(SettingsPage, { client: await failedQuery(['settings', 'me'], forbidden()) });
  assert.match(html, /No se pudo cargar la configuracion/);
  assert.doesNotMatch(html, /animate-pulse|perfil en CoBox/);
});
