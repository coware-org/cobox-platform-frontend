import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/routes.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { RoutesPage } = await vite.ssrLoadModule('/src/features/routes/pages/RoutesPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { ordersService } = await vite.ssrLoadModule('/src/features/orders/services/ordersService.ts');
const { routesService } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');
const { driversService } = await vite.ssrLoadModule('/src/features/drivers/services/driversService.ts');
const { vehiclesService } = await vite.ssrLoadModule('/src/features/vehicles/services/vehiclesService.ts');
const { usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');

const responses = {
  '/api/v1/routes': fixture.routes,
  '/api/v1/drivers': fixture.drivers,
  '/api/v1/vehicles': fixture.vehicles,
  '/api/v1/users': fixture.users,
  '/api/v1/orders': fixture.orders,
  ...Object.fromEntries(fixture.routes.map((route) => [`/api/v1/routes/${route.id}`, route])),
};

async function renderPage(search = '', status = 200) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = fleetApi.defaults.adapter;
  fleetApi.defaults.adapter = async (config) => {
    const known = config.url in responses;
    if (status === 200 && known) return { config, status, statusText: 'OK', headers: {}, data: responses[config.url] };
    const code = known ? status : 404;
    throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response: { status: code, data: {} } });
  };

  try {
    if (status === 'offline') onlineManager.setOnline(false);
    else if (status !== 'loading') {
      const routeId = new URLSearchParams(search).get('routeId');
      await Promise.all([
        client.prefetchQuery({ queryKey: ['routes', 'fleet'], queryFn: routesService.getRoutes }),
        client.prefetchQuery({ queryKey: ['orders'], queryFn: ordersService.getOrders }),
        client.prefetchQuery({ queryKey: ['drivers'], queryFn: driversService.getDrivers }),
        client.prefetchQuery({ queryKey: ['vehicles', 'fleet'], queryFn: vehiclesService.getVehicles }),
        client.prefetchQuery({ queryKey: ['users', 'directory'], queryFn: usersDirectoryService.getUsers }),
        routeId ? client.prefetchQuery({ queryKey: ['routes', 'fleet', routeId], queryFn: () => routesService.getRouteById(routeId) }) : null,
      ]);
    }
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/routes${search}`] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } }, createElement(RoutesPage)))));
  } finally {
    onlineManager.setOnline(true);
    fleetApi.defaults.adapter = previous;
    client.clear();
  }
}

const cards = (html) => [...html.matchAll(/data-route-id="([^"]+)"/g)].map(([, id]) => id);
const card = (html, id) => {
  const start = html.indexOf(`data-route-id="${id}"`);
  const next = html.indexOf('data-route-id="', start + 1);
  return html.slice(start, next === -1 ? undefined : next);
};
const drawerOf = (html) => html.slice(html.indexOf('role="dialog"'));

for (const state of ['loading', 'offline', 503]) {
  test(`Rutas (${state}): sin datos no se dice "No hay rutas"`, async () => {
    const html = await renderPage('', state);
    assert.deepEqual(cards(html), []);
    assert.doesNotMatch(html, /No hay rutas|Sin rutas registradas/);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Rutas: el estado sale del mapa único, sin "CANCELLED" crudo (U16, U27)', async () => {
  const html = await renderPage();
  assert.deepEqual(cards(html), ['4', '20', '7', '2']);
  assert.match(html, /<h1[^>]*>Rutas<\/h1>/);
  assert.match(card(html, '7'), /data-status="CANCELLED"[^>]*>[\s\S]*?Cancelada/);
  assert.match(card(html, '4'), /En curso/);
  assert.doesNotMatch(html, />\s*CANCELLED\s*</);
  assert.match(card(html, '4'), /Miguel Rojas/);
  assert.match(card(html, '4'), /BTS-641/);
  assert.doesNotMatch(html, /Gestion de rutas/);
});

test('Rutas: la URL restaura búsqueda, estado, conductor y vehículo', async () => {
  assert.deepEqual(cards(await renderPage('?status=CANCELLED')), ['7']);
  assert.deepEqual(cards(await renderPage('?q=rimac')), ['20']);
  assert.deepEqual(cards(await renderPage('?q=miguel')), ['4', '2']);
  assert.deepEqual(cards(await renderPage('?driver=9&status=COMPLETED')), ['2']);
  assert.deepEqual(cards(await renderPage('?vehicle=14')), ['4', '2']);
  assert.match(await renderPage('?q=zzz'), /Limpiar filtros/);
});

test('Rutas: ?routeId= abre el detalle en el panel lateral, con sus órdenes enlazadas', async () => {
  const html = await renderPage('?routeId=20');
  assert.ok(html.includes('role="dialog"'));
  const drawer = drawerOf(html);
  assert.match(drawer, /<h2[^>]*>Mañana Rímac<\/h2>/);
  assert.match(drawer, /Ruta 20/);
  assert.match(drawer, /Planificada/);
  assert.match(drawer, /1 dic 2026, 05:00/);
  assert.match(drawer, /Salir por la Vía de Evitamiento/);
  assert.match(drawer, /href="\/orders\?orderId=61"[^>]*>Av\. Perú 1200<\/a>/);
  assert.match(drawer, /0\/2 órdenes entregadas/);
  assert.match(drawer, /<button[^>]*>(?:<svg[\s\S]*?<\/svg>)?Iniciar ruta<\/button>/);
  assert.doesNotMatch(drawer, /<button[^>]*disabled=""[^>]*>(?:<svg[\s\S]*?<\/svg>)?Iniciar ruta/);
});

test('Rutas: una ruta cancelada muestra cuándo y por qué, sin acciones de entrega', async () => {
  const drawer = drawerOf(await renderPage('?routeId=7'));
  assert.match(drawer, /Cancelada/);
  assert.match(drawer, /29 nov 2026, 07:30/);
  assert.match(drawer, /El vehículo entró al taller/);
  assert.doesNotMatch(drawer, /Marcar entregada/);

  const running = drawerOf(await renderPage('?routeId=4'));
  assert.match(running, /href="\/drivers\?driverId=9"[^>]*>Miguel Rojas<\/a>/);
  assert.match(running, /href="\/vehicles\?vehicleId=14"[^>]*>BTS-641<\/a>/);
  assert.match(running, /Marcar entregada/);
  assert.doesNotMatch(running, /Cancelación/);
});

test('Rutas: un routeId inválido no abre nada y uno inexistente lo dice', async () => {
  assert.doesNotMatch(await renderPage('?routeId=4%2Forders'), /role="dialog"/);
  assert.match(drawerOf(await renderPage('?routeId=99')), /Ruta no encontrada/);
});
