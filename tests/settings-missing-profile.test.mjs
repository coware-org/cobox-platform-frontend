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
const { shouldRetryProfileRequest } = await vite.ssrLoadModule('/src/features/profile/hooks/useProfile.ts');
const { toProfileNameUpdate } = await vite.ssrLoadModule('/src/features/profile/services/profileMappers.ts');
const { profileService } = await vite.ssrLoadModule('/src/features/profile/services/profileService.ts');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');

const user = { sub: 'google-oauth2|example', email: 'jhon@example.test', name: 'Jhon Galvez', 'https://cobox/roles': ['ROLE_MANAGER'] };
const stored = { id: 42, auth0Subject: user.sub, email: user.email, firstName: 'Juan', lastName: 'Gálvez', phone: '+51999999999', profilePhotoUrl: 'https://example.test/avatar.jpg', roles: ['ROLE_MANAGER'], active: true };
const profileKey = ['profile', 'me', user.sub];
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

test('configuración guarda los nombres y apellidos con el contrato de IAM', async () => {
  const originalAdapter = fleetApi.defaults.adapter;
  const updated = { ...stored, firstName: 'Ana María', lastName: 'Ríos' };
  fleetApi.defaults.adapter = async (config) => {
    assert.equal(config.method, 'put');
    assert.equal(config.url, '/api/v1/users/me');
    assert.deepEqual(JSON.parse(config.data), {
      email: stored.email, firstName: 'Ana María', lastName: 'Ríos', phone: stored.phone,
    });
    return { config, status: 200, statusText: 'OK', headers: {}, data: updated };
  };
  try {
    const payload = toProfileNameUpdate(stored, ' Ana María ', ' Ríos ');
    assert.deepEqual(await profileService.updateProfile(payload), updated);
  } finally {
    fleetApi.defaults.adapter = originalAdapter;
  }
});

test('configuración muestra los nombres de IAM y omite el selector de idioma', () => {
  const client = new QueryClient();
  client.setQueryData(profileKey, stored);
  const html = render(SettingsPage, { client });
  const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  for (const [label, value] of [['Nombres', stored.firstName], ['Apellidos', stored.lastName]]) {
    const field = form.match(new RegExp(`<label for="([^"]+)"[^>]*>${label}`))?.[1];
    assert.ok(field);
    const input = form.match(new RegExp(`<input[^>]*id="${field}"[^>]*>`))?.[0];
    assert.ok(input);
    assert.ok(input.includes(`value="${value}"`));
    assert.match(input, /aria-required="true"/);
    assert.match(input, /maxLength="60"/i);
  }
  assert.equal([...form.matchAll(/<input\b/g)].length, 2);
  assert.match(form, /type="submit"/);
  assert.doesNotMatch(form, /<select\b|Nombre mostrado/);
  assert.match(form, /El idioma y la región no se pueden cambiar aquí\./);
});

test('configuración sin perfil sale de la carga y enlaza a Perfil', () => {
  const client = new QueryClient();
  client.setQueryData(profileKey, null);
  const html = render(SettingsPage, { client });
  assert.match(html, /Aún no tienes un perfil en CoBox/);
  assert.match(html, /href="\/profile"/);
  assert.doesNotMatch(html, /animate-pulse|<form\b/);
});

test('configuración con un error real lo muestra en vez de quedarse cargando', async () => {
  const html = render(SettingsPage, { client: await failedQuery(profileKey, forbidden()) });
  assert.match(html, /No pudimos cargar la configuración/);
  assert.match(html, /Reintentar/);
  assert.doesNotMatch(html, /animate-pulse|perfil en CoBox/);
});

test('configuración con datos previos y una relectura fallida avisa y no deja guardar a ciegas', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(profileKey, stored);
  await client.fetchQuery({ queryKey: profileKey, staleTime: 0, queryFn: () => Promise.reject(new AxiosError('Network Error')) }).catch(() => {});
  const html = render(SettingsPage, { client });
  assert.match(html, /No se pudo actualizar/);
  assert.match(html, /value="Juan"/);
  assert.match(html, /<fieldset[^>]*disabled=""/);
  assert.match(html, /type="submit"[^>]*disabled=""/);
});

test('configuración usa la cabecera única de página', () => {
  const client = new QueryClient();
  client.setQueryData(profileKey, stored);
  const html = render(SettingsPage, { client });
  assert.match(html, /<header[^>]*><div[^>]*><h1 class="text-2xl leading-8 font-semibold wrap-anywhere text-text">Configuración<\/h1>/);
  assert.doesNotMatch(html, /px-4 md:px-8/);
});
