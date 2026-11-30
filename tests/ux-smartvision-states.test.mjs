import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import inbox from './fixtures/smartvision-inbox.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// R5.5, R14.4 — la bandeja de Alertas IA sin red, con un 503 del BFF y con datos, contra la red
// simulada (el adaptador de axios), no contra la caché sembrada a mano.

const { SmartVisionPage } = await vite.ssrLoadModule('/src/features/smartvision/pages/SmartVisionPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { alertsService } = await vite.ssrLoadModule('/src/features/alerts/services/alertsService.ts');
const { alertsKeys } = await vite.ssrLoadModule('/src/features/alerts/hooks/useAlerts.ts');

const STATUSES = [undefined, 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'];

/** El BFF filtra por `?status=`, como `GET /api/v1/desktop/smartvision/alerts`. */
const bff = (status) => async (config) => {
  if (status !== 200) {
    return Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), {
      isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' }, headers: {}, config },
    }));
  }
  const wanted = config.params?.status;
  const alerts = inbox.alerts.filter((item) => !wanted || item.alert.status === wanted);
  return { config, status: 200, statusText: 'OK', headers: {}, data: { ...inbox, alerts } };
};

async function renderPage(path, network) {
  // Sin refetch al montar: el SSR pinta el estado que dejó la red simulada.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  if (network === 'offline') {
    onlineManager.setOnline(false);
  } else {
    const previous = fleetApi.defaults.adapter;
    fleetApi.defaults.adapter = bff(network);
    try {
      for (const status of STATUSES) {
        await client.prefetchQuery({ queryKey: alertsKeys.list(status), queryFn: () => alertsService.getAlerts(status) });
      }
    } finally {
      fleetApi.defaults.adapter = previous;
    }
  }
  try {
    return renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: [path] },
        createElement(ToastContext.Provider, { value: { toast: () => {} } },
          createElement(QueryClientProvider, { client }, createElement(SmartVisionPage)))),
    );
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
}

const kpiValue = (html, id) => html.match(new RegExp(`data-kpi="${id}"[\\s\\S]*?text-3xl[^>]*>([^<]+)<`))?.[1];
const rowIds = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map((match) => match[1]);
const ZERO_OR_NONE = />0<|>0 alertas|No hay /;
const JARGON = /VITE_API_URL|gateway|backend|\/api\/v1|token|ai-validation/i;

test('sin red: ningún "0" ni "No hay…"; "Sin conexión" con Reintentar', { todo: 'la página actual cae en el estado vacío (U02)' }, async () => {
  const html = await renderPage('/smartvision', 'offline');
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Sin conexión/);
  assert.match(html, /Reintentar/);
  for (const id of ['open', 'high-open', 'acknowledged', 'resolved', 'total']) {
    assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
  }
});

test('con un 503: ningún "0" ni "No hay…" y el motivo con Reintentar', async () => {
  const html = await renderPage('/smartvision', 503);
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Reintentar/);
});

test('con un 503: el aviso habla al gestor, sin rutas de la API ni jerga', { todo: 'el error actual cita el gateway y /api/v1 (R3.3)' }, async () => {
  const html = await renderPage('/smartvision', 503);
  assert.doesNotMatch(html, JARGON);
  for (const id of ['open', 'high-open', 'acknowledged', 'resolved', 'total']) {
    assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
  }
});

test('con datos: los KPI coinciden con el fixture', { todo: 'StatsCard no expone data-kpi ni separa las abiertas de severidad alta' }, async () => {
  const html = await renderPage('/smartvision', 200);
  assert.equal(kpiValue(html, 'open'), '3');
  assert.equal(kpiValue(html, 'high-open'), '1', 'solo las abiertas, no las reconocidas ni las resueltas (U09)');
  assert.equal(kpiValue(html, 'acknowledged'), '1');
  assert.equal(kpiValue(html, 'resolved'), '1');
  assert.equal(kpiValue(html, 'total'), '5');
});

test('con datos: por defecto, las abiertas por severidad y antigüedad (R10.4)', { todo: 'hoy muestra todas, sin orden' }, async () => {
  const html = await renderPage('/smartvision', 200);
  assert.deepEqual(rowIds(html), [
    'a0000000-0000-4000-8000-000000000001', // Alta
    'a0000000-0000-4000-8000-000000000002', // Media
    'a0000000-0000-4000-8000-000000000003', // Baja
  ]);
});
