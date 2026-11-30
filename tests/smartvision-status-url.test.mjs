import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

const { SmartVisionPage } = await vite.ssrLoadModule('/src/features/smartvision/pages/SmartVisionPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

function render(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const empty = { alerts: [], degradedSections: [] };
  for (const status of ['all', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED']) client.setQueryData(['alerts', status], empty);
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] },
      createElement(ToastContext.Provider, { value: { toast: () => {} } },
        createElement(QueryClientProvider, { client }, createElement(SmartVisionPage)))),
  );
  client.clear();
  return html;
}

const selected = (html) => html.match(/<option value="([^"]*)" selected="">/)?.[1];

test('/smartvision?status=OPEN (la campana) abre la bandeja de abiertas', () => {
  const html = render('/smartvision?status=OPEN');
  assert.equal(selected(html), 'OPEN');
  assert.match(html, /Ninguna alerta abierta/);
});

test('sin status, o con uno que no existe, la bandeja abre en "Abiertas" (R10.4)', () => {
  for (const path of ['/smartvision', '/smartvision?status=PERDIDA']) assert.equal(selected(render(path)), 'OPEN', path);
});

test('?status=all muestra todas, y cada estado tiene su vacío propio', () => {
  assert.equal(selected(render('/smartvision?status=all')), 'all');
  assert.match(render('/smartvision?status=all'), /Sin alertas aún/);
  assert.match(render('/smartvision?status=RESOLVED'), /Ninguna alerta resuelta aún/);
});

test('un filtro de severidad sin resultados es "Ningún resultado" con Limpiar filtros, no "nada pendiente"', () => {
  const html = render('/smartvision?severity=CRITICAL,HIGH');
  assert.match(html, /data-empty="filtered"/);
  assert.match(html, /Limpiar filtros/);
  assert.match(html, /<button type="button" aria-pressed="true"[^>]*>Crítica<\/button>/);
  assert.match(html, /<button type="button" aria-pressed="true"[^>]*>Alta<\/button>/);
  assert.match(html, /<button type="button" aria-pressed="false"[^>]*>Media<\/button>/);
});
