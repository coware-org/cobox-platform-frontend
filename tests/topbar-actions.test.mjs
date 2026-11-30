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
