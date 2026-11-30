import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/dashboard.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// R5.5, R6.2, R14.4 — el dashboard con datos, sin red y con un 503, contra la red simulada (el
// adaptador de axios del BFF). Solo pide lo que ya pedía: operaciones, y el resumen de la ruta o la
// salud del vehículo cuando se abre su detalle.

const { DashboardPage } = await vite.ssrLoadModule('/src/features/dashboard/pages/DashboardPage.tsx');
const { apiClient } = await vite.ssrLoadModule('/src/services/apiClient.ts');
const { dashboardService } = await vite.ssrLoadModule('/src/features/dashboard/services/dashboardService.ts');

const responses = {
  '/api/v1/desktop/dashboard/operations': fixture.operations,
  '/api/v1/desktop/routes/4/overview': fixture.routeOverview,
  '/api/v1/desktop/vehicles/10/health': fixture.vehicleHealth,
};

async function renderPage(search = '', status = 200, overrides = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    assert.ok(config.url in responses, `Petición inesperada en el test: ${config.url}`);
    if (status === 200) return { config, status, statusText: 'OK', headers: {}, data: overrides[config.url] ?? responses[config.url] };
    throw Object.assign(new Error(`Request failed with status code ${status}`), {
      isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' }, headers: {}, config },
    });
  };
  try {
    if (status === 'offline') onlineManager.setOnline(false);
    else if (status !== 'loading') {
      const params = new URLSearchParams(search);
      await client.prefetchQuery({ queryKey: ['dashboard', 'operations'], queryFn: dashboardService.getOperationsDashboard });
      if (params.get('routeId') === '4') {
        await client.prefetchQuery({ queryKey: ['dashboard', 'route-overview', 4], queryFn: () => dashboardService.getRouteOverview(4) });
      }
      if (params.get('vehicleId') === '10') {
        await client.prefetchQuery({ queryKey: ['dashboard', 'vehicle-health', 10], queryFn: () => dashboardService.getVehicleHealth(10) });
      }
    }
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/dashboard${search}`] },
      createElement(QueryClientProvider, { client }, createElement(DashboardPage))));
  } finally {
    onlineManager.setOnline(true);
    apiClient.defaults.adapter = previous;
    client.clear();
  }
}

/** El `<a>` o `<div>` de cada KPI, por su `data-kpi`. */
function kpis(html) {
  return Object.fromEntries([...html.matchAll(/<(a|div)([^>]*data-kpi="([^"]+)"[^>]*)>/g)].map(([, tag, attrs, id]) => [
    id,
    { tag, href: attrs.match(/href="([^"]*)"/)?.[1] ?? null, state: attrs.match(/data-state="([^"]+)"/)?.[1] },
  ]));
}

test('Dashboard: cada KPI muestra su conteo y enlaza a su lista', async () => {
  const cards = kpis(await renderPage());
  assert.deepEqual(Object.keys(cards), [
    'vehicles', 'drivers', 'active-routes', 'unassigned-routes', 'orders', 'open-incidents', 'open-maintenance',
  ]);
  assert.deepEqual(Object.fromEntries(Object.entries(cards).map(([id, card]) => [id, card.href])), {
    vehicles: '/vehicles',
    drivers: '/drivers',
    'active-routes': '/routes?status=IN_PROGRESS',
    'unassigned-routes': '/routes',
    orders: '/orders',
    'open-incidents': '/incidents',
    'open-maintenance': '/maintenance',
  });
  for (const card of Object.values(cards)) assert.equal(card.state, 'value');
});

test('Dashboard: los títulos de los KPI no se recortan (U19)', async () => {
  const html = await renderPage();
  const grid = html.slice(html.indexOf('--kpi-min'), html.indexOf('data-kpi="open-maintenance"') + 2000);
  assert.match(html, /grid-cols-\[repeat\(auto-fit,/);
  assert.doesNotMatch(html, /xl:grid-cols-7/);
  assert.doesNotMatch(grid, /\btruncate\b/);
  for (const title of ['Vehículos', 'Conductores', 'Rutas activas', 'Rutas sin asignar', 'Órdenes', 'Incidentes abiertos', 'Mantenimiento abierto']) {
    assert.match(grid, new RegExp(`class="line-clamp-2[^"]*" title="${title}">${title}<`), title);
  }
});
