import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Auth0Context } from '@auth0/auth0-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vite } from './helpers/vite.mjs';

const { Topbar } = await vite.ssrLoadModule('/src/components/layouts/Topbar.tsx');

const user = { sub: 'google-oauth2|example', email: 'jhon@example.test', name: 'Jhon Galvez', 'https://cobox/roles': ['ROLE_MANAGER'] };

function renderTopbar(seed = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['profile', 'me', user.sub], null);
  seed(client);
  const html = renderToStaticMarkup(
    createElement(Auth0Context.Provider, { value: { user, isAuthenticated: true, isLoading: false } },
      createElement(QueryClientProvider, { client },
        createElement(MemoryRouter, null, createElement(Topbar)))),
  );
  client.clear();
  return html;
}

test('el engranaje lleva a Configuración', () => {
  const html = renderTopbar();
  assert.match(html, /<a [^>]*href="\/settings"[^>]*aria-label="Configuración"|<a [^>]*aria-label="Configuración"[^>]*href="\/settings"/);
});

const openAlerts = (count) => ({
  alerts: Array.from({ length: count }, (_, index) => ({ alertId: String(index + 1), status: 'OPEN' })),
  degradedSections: [],
});
const bell = (html) => html.match(/<a [^>]*href="\/smartvision\?status=OPEN"[^>]*>.*?<\/a>/)?.[0];

test('la campana cuenta las alertas IA abiertas del BFF y abre la bandeja filtrada', () => {
  const html = renderTopbar((client) => client.setQueryData(['alerts', 'OPEN'], openAlerts(3)));
  const link = bell(html);
  assert.ok(link, 'la campana es un enlace a /smartvision?status=OPEN');
  assert.match(link, /aria-label="Alertas IA abiertas: 3"/);
  assert.match(link, />3<\/span>/);
});

test('sin el dato la campana no inventa un número', async () => {
  const pending = bell(renderTopbar());
  assert.ok(pending);
  assert.match(pending, /aria-label="Alertas IA abiertas"/);
  assert.doesNotMatch(pending, />\d+\+?<\/span>/);

  const failed = bell(renderTopbar((client) => {
    client.getQueryCache().build(client, { queryKey: ['alerts', 'OPEN'] }).setState({ status: 'error', error: new Error('BFF caído') });
  }));
  assert.match(failed, /aria-label="Alertas IA abiertas"/);
  assert.doesNotMatch(failed, />\d+\+?<\/span>/);
});

test('cero alertas abiertas no pinta globo y muchas se acotan', () => {
  const none = bell(renderTopbar((client) => client.setQueryData(['alerts', 'OPEN'], openAlerts(0))));
  assert.match(none, /aria-label="Alertas IA abiertas: 0"/);
  assert.doesNotMatch(none, /<span/);
  const many = bell(renderTopbar((client) => client.setQueryData(['alerts', 'OPEN'], openAlerts(120))));
  assert.match(many, /aria-label="Alertas IA abiertas: 120"/);
  assert.match(many, />99\+<\/span>/);
});

test('la barra superior no tiene botones sin acción', () => {
  assert.doesNotMatch(renderTopbar(), /<button/);
});

test('sin un endpoint de búsqueda global la barra superior no ofrece un buscador', () => {
  const html = renderTopbar();
  assert.doesNotMatch(html, /type="search"|Buscar/);
});
