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
    else if (status === 'refetch-error') {
      // Había datos y "Refrescar" falló: react-query conserva los datos anteriores.
      const failing = apiClient.defaults.adapter;
      apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: 'OK', headers: {}, data: responses[config.url] });
      await client.prefetchQuery({ queryKey: ['dashboard', 'operations'], queryFn: dashboardService.getOperationsDashboard });
      apiClient.defaults.adapter = failing;
      await client.refetchQueries({ queryKey: ['dashboard', 'operations'] });
    } else if (status !== 'loading') {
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

for (const state of ['loading', 'offline', 503]) {
  test(`Dashboard (${state}): sin datos no pinta ceros ni vacíos`, async () => {
    const html = await renderPage('', state);
    assert.match(html, /<h1[^>]*>Dashboard operacional<\/h1>/);
    assert.doesNotMatch(html, />0<|No hay |Nada pendiente|Generado/);
    if (state === 'loading') {
      assert.match(html, /data-view="loading"/);
      assert.match(html, /Cargando los datos del dashboard/);
    } else {
      assert.match(html, /data-empty="unavailable"/);
      assert.match(html, state === 'offline' ? /Sin conexión/ : /No pudimos cargar los datos del dashboard/);
      assert.match(html, /Reintentar/);
    }
  });
}

test('Dashboard: si "Refrescar" falla, conserva los datos y avisa de que son viejos (U02)', async () => {
  const html = await renderPage('', 'refetch-error');
  assert.match(html, /data-notice="stale"/);
  assert.match(html, /No se pudo actualizar/);
  assert.equal(kpis(html).vehicles.state, 'value');
});

test('Dashboard: una sección caída se avisa una vez y sus cifras salen "No disponible"', async () => {
  const reason = 'maintenance-service está caído o no responde (HTTP 503)';
  const html = await renderPage('', 200, { '/api/v1/desktop/dashboard/operations': {
    ...fixture.operations,
    maintenance: { totalOpenWork: 0, ordersByStatus: {}, openOrders: [] },
    degradedSections: [{ section: 'maintenance', reason }, { section: 'maintenance', reason: 'segundo fallo' }],
  } });
  assert.equal(html.match(/data-notice="degraded"/g)?.length, 1);
  assert.match(html, new RegExp(`Mantenimiento:</span> ${reason.replace(/[()]/g, '\\$&')} · segundo fallo`));
  assert.equal(kpis(html)['open-maintenance'].state, 'not_measured');
  assert.equal(kpis(html).vehicles.state, 'value');
  assert.doesNotMatch(html, /No hay trabajos de mantenimiento abiertos/);
});

test('Dashboard: una lista de pendientes vacía es una buena noticia; una de registros, un vacío', async () => {
  const html = await renderPage('', 200, { '/api/v1/desktop/dashboard/operations': {
    ...fixture.operations,
    deliveries: { totalOrders: 0, ordersByStatus: {}, recentOrders: [] },
    incidents: { ...fixture.operations.incidents, openIncidents: [], openIncidentsCount: 0 },
  } });
  assert.match(html, /data-empty="clear"[^>]*>(?:(?!data-empty).)*No hay incidentes abiertos\./);
  assert.match(html, /data-empty="no-data"[^>]*>(?:(?!data-empty).)*No hay órdenes registradas\./);
  assert.match(html, /data-kpi="open-incidents"(?:(?!data-kpi).)*Nada pendiente/);
});

test('Dashboard: los estados salen del mapa único, con el glosario y sin "#"', async () => {
  const html = await renderPage();
  const badges = [...html.matchAll(/data-status="([^"]*)" data-tone="([^"]+)"[^>]*>(?:<svg.*?<\/svg>)?<span[^>]*>([^<]+)</g)]
    .map(([, status, tone, label]) => `${status}:${tone}:${label}`);
  assert.deepEqual(badges, [
    'IN_PROGRESS:info:En curso',
    'PLANNED:neutral:Planificada',
    'PLANNED:neutral:Planificada',
    'READY_FOR_DISPATCH:info:Lista para despacho',
    'CANCELLED:neutral:Cancelada',
    'CRITICAL:critical:Crítica',
    'ESCALATED:critical:Escalado',
    'HIGH:warning:Alta',
    'OPEN:warning:Abierto',
    'IN_PROGRESS:info:En curso',
    'HIGH:warning:Alta',
    'OPEN:warning:Abierta',
    ':unavailable:Sin dato',
  ]);
  for (const text of ['Falla mecánica', 'Retraso', 'Sin responsable', 'Responsable 2', 'Mantenimiento correctivo', 'OT 35',
    'Vehículo 10', 'Sin vehículo', 'Sin conductor', 'Técnico 5', 'Sin técnico', 'Sin costo registrado',
    'Lima, Perú', 'Sin ubicación registrada', 'Sin peso registrado', '1/3 órdenes finalizadas']) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /S\/\s1,450\.00/);
  assert.doesNotMatch(html, />[^<]*(?:#\d|#-|MECHANICAL|CORRECTIVE|PEN<)/);
});

test('Dashboard: el detalle de la ruta y la salud del vehículo se abren desde la URL en un Drawer', async () => {
  const route = await renderPage('?routeId=4');
  const routeDrawer = route.slice(route.indexOf('role="dialog"'));
  assert.equal(route.match(/role="dialog"/g)?.length, 1);
  assert.match(route, /aria-modal="true"/);
  assert.match(routeDrawer, /<h2[^>]*>Lima Norte · mañana<\/h2>/);
  assert.match(routeDrawer, /Detalle de la ruta/);
  assert.match(routeDrawer, /diego\.paz@cobox\.pe/);
  assert.match(routeDrawer, /DMW-219/);
  assert.match(routeDrawer, /data-status="DELIVERED"[^>]*>.*?Entregada/);
  assert.match(routeDrawer, /Ver salud del vehículo/);

  const vehicle = await renderPage('?routeId=4&vehicleId=10');
  const vehicleDrawer = vehicle.slice(vehicle.indexOf('role="dialog"'));
  assert.equal(vehicle.match(/role="dialog"/g)?.length, 1, 'la salud del vehículo tapa la ruta, no se apila');
  assert.match(vehicleDrawer, /<h2[^>]*>DMW-219<\/h2>/);
  assert.match(vehicleDrawer, /Salud del vehículo/);
  assert.match(vehicleDrawer, /Mantenimiento correctivo/);
  assert.match(vehicleDrawer, /Sin historial de mantenimiento registrado/);

  assert.doesNotMatch(await renderPage('?routeId=4%2Foverview'), /role="dialog"/);
});

test('Dashboard: los incidentes y las OT abiertos enlazan a su detalle sin pedir más listas (U03, R11)', async () => {
  const html = await renderPage();
  assert.match(html, /href="\/incidents\?incidentId=9a4e1f72-5c1d-4b52-9f0e-1d2c3b4a5e6f"[^>]*>Falla mecánica<\/a>/);
  assert.match(html, /href="\/maintenance\?maintenanceOrderId=34"[^>]*>Mantenimiento correctivo<\/a>/);
  assert.match(html, /href="\/maintenance\?maintenanceOrderId=35"[^>]*>OT 35<\/a>/);
  assert.match(html, /href="\/vehicles\?vehicleId=10"[^>]*>Vehículo 10<\/a>/);
  // Las rutas abren su propio detalle en el dashboard, con el teclado.
  assert.match(html, /<button type="button"[^>]*>(?:(?!<\/button>).)*Lima Norte · mañana/);
});
