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

test('/smartvision?status=OPEN abre la bandeja filtrada por abiertas', () => {
  const html = render('/smartvision?status=OPEN');
  assert.match(html, /<option value="OPEN" selected="">Abiertas<\/option>/);
  assert.match(html, /Ninguna alerta coincide con el filtro de estado/);
});

test('sin status, o con uno que no existe, la bandeja muestra todas', () => {
  for (const path of ['/smartvision', '/smartvision?status=PERDIDA']) {
    const html = render(path);
    assert.match(html, /<option value="" selected="">Todas<\/option>/);
  }
});
