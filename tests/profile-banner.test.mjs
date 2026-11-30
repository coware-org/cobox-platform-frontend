import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Auth0Context } from '@auth0/auth0-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import { vite } from './helpers/vite.mjs';

const { ProfileIncompleteBanner } = await vite.ssrLoadModule('/src/features/profile/components/ProfileIncompleteBanner.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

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

test('sin perfil en iam el layout avisa y enlaza a Perfil sin bloquear la página', () => {
  const client = new QueryClient();
  client.setQueryData(['profile', 'me', user.sub], null);
  const html = render(ProfileIncompleteBanner, { client });
  assert.match(html, /role="status"/);
  assert.match(html, /Tu perfil de CoBox no está completo/);
  assert.match(html, /href="\/profile"/);
});

test('el aviso no aparece con perfil, con otro error ni dentro de Perfil', async () => {
  const withProfile = new QueryClient();
  withProfile.setQueryData(['profile', 'me', user.sub], stored);
  assert.equal(render(ProfileIncompleteBanner, { client: withProfile }), '');

  assert.equal(render(ProfileIncompleteBanner, { client: await failedQuery(['profile', 'me', user.sub], forbidden()) }), '');
  assert.equal(render(ProfileIncompleteBanner), '');

  const missing = new QueryClient();
  missing.setQueryData(['profile', 'me', user.sub], null);
  assert.equal(render(ProfileIncompleteBanner, { client: missing, path: '/profile' }), '');
});
