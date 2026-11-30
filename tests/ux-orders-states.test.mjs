import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/orders.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { OrdersPage } = await vite.ssrLoadModule('/src/features/orders/pages/OrdersPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { ordersService } = await vite.ssrLoadModule('/src/features/orders/services/ordersService.ts');
const { routesService } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');
const { driversService } = await vite.ssrLoadModule('/src/features/drivers/services/driversService.ts');
const { vehiclesService } = await vite.ssrLoadModule('/src/features/vehicles/services/vehiclesService.ts');
const { usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');

const responses = {
  '/api/v1/orders': fixture.orders,
  '/api/v1/routes': fixture.routes,
  '/api/v1/drivers': fixture.drivers,
  '/api/v1/vehicles': fixture.vehicles,
  '/api/v1/users': fixture.users,
};

const unavailable = (config, status) => Object.assign(new Error('Service Unavailable'), {
  isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' } },
});

/**
 * `status` afecta a todas las peticiones; `failing` solo a esas URL (una sección caída).
 * 'loading' no resuelve nada, 'offline' deja las consultas en pausa.
 */
async function renderPage(search = '', status = 200, { failing = [], overrides = {} } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = fleetApi.defaults.adapter;
  fleetApi.defaults.adapter = async (config) => {
    assert.ok(config.url in responses, config.url);
    if (status !== 200) throw unavailable(config, status);
    if (failing.includes(config.url)) throw unavailable(config, 503);
    return { config, status, statusText: 'OK', headers: {}, data: overrides[config.url] ?? responses[config.url] };
  };

  try {
    if (status === 'offline') onlineManager.setOnline(false);
    else if (status !== 'loading') {
      await Promise.all([
        client.prefetchQuery({ queryKey: ['orders'], queryFn: ordersService.getOrders }),
        client.prefetchQuery({ queryKey: ['routes', 'fleet'], queryFn: routesService.getRoutes }),
        client.prefetchQuery({ queryKey: ['drivers'], queryFn: driversService.getDrivers }),
        client.prefetchQuery({ queryKey: ['vehicles', 'fleet'], queryFn: vehiclesService.getVehicles }),
        client.prefetchQuery({ queryKey: ['users', 'directory'], queryFn: usersDirectoryService.getUsers }),
      ]);
    }
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/orders${search}`] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } }, createElement(OrdersPage)))));
  } finally {
    onlineManager.setOnline(true);
    fleetApi.defaults.adapter = previous;
    client.clear();
  }
}

const rows = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map(([, id]) => id);
const row = (html, id) => {
  const start = html.indexOf(`data-row-id="${id}"`);
  return html.slice(start, html.indexOf('</tr>', start));
};
const kpi = (html, id) => new RegExp(`data-kpi="${id}" data-state="value"[\\s\\S]*?>(\\d+)<`).exec(html)?.[1];

for (const state of ['loading', 'offline', 503]) {
  test(`Órdenes (${state}): los KPI y la lista sin datos no muestran ceros ni "No hay"`, async () => {
    const html = await renderPage('', state);
    assert.doesNotMatch(html, />0<|No hay|No se encontraron/);
    assert.equal([...html.matchAll(/data-state="not_measured"/g)].length, 4);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Órdenes: los KPI cuentan el fixture y enlazan a la lista filtrada', async () => {
  const html = await renderPage();
  assert.equal(kpi(html, 'total'), '6');
  assert.equal(kpi(html, 'ready'), '2');
  assert.equal(kpi(html, 'in-transit'), '1');
  assert.equal(kpi(html, 'delivered'), '1');
  assert.match(html, /href="\/orders\?status=READY_FOR_DISPATCH"/);
  assert.doesNotMatch(html, /MetricCard|Gestión de Órdenes/);
});

test('Órdenes: la más reciente primero, con fecha y ruta cuando el dato existe (U26)', async () => {
  const html = await renderPage();
  assert.deepEqual(rows(html), ['80', '62', '61', '27', '3', '81']);
  assert.match(row(html, '80'), /30 nov 2026, 11:45/);
  assert.match(row(html, '81'), /—/);
  assert.match(row(html, '61'), /href="\/routes\?routeId=20"[^>]*>Mañana Rímac<\/a>/);
  assert.match(row(html, '27'), /Miraflores - Barranco/);
  assert.match(row(html, '27'), /Miguel Rojas/);
  assert.match(row(html, '27'), /BTS-641/);
  assert.match(row(html, '80'), /Sin ruta/);
  assert.match(row(html, '61'), /data-status="READY_FOR_DISPATCH"[^>]*>[\s\S]*Lista para despacho/);
});

test('Órdenes: si las rutas no cargan, la ruta es "No disponible", nunca "Sin ruta"', async () => {
  const html = await renderPage('', 200, { failing: ['/api/v1/routes'] });
  assert.deepEqual(rows(html).length, 6);
  assert.doesNotMatch(html, /Sin ruta/);
  assert.match(row(html, '61'), /No disponible/);
});

test('Órdenes: la URL restaura búsqueda, estado, orden y página', async () => {
  assert.deepEqual(rows(await renderPage('?q=rimac')), ['62', '61']);
  assert.deepEqual(rows(await renderPage('?status=READY_FOR_DISPATCH&sort=id:asc')), ['61', '62']);
  assert.deepEqual(rows(await renderPage('?sort=weight:desc&page=2&size=2')), ['62', '3']);
  const filtered = await renderPage('?q=zzz');
  assert.match(filtered, /Limpiar filtros|Quitar filtros/);
});

test('Órdenes: ?orderId= abre el detalle en un panel lateral, no en línea', async () => {
  const html = await renderPage('?orderId=61');
  const drawer = html.slice(html.indexOf('role="dialog"'));
  assert.ok(html.includes('role="dialog"'));
  assert.match(drawer, /<h2[^>]*>Av\. Perú 1200<\/h2>/);
  assert.match(drawer, /Orden 61/);
  assert.match(drawer, /Ferretería Rímac/);
  assert.match(drawer, /Mañana Rímac/);
  assert.match(drawer, /30 nov 2026, 10:05/);
  assert.match(drawer, />Cambiar ruta</);
  assert.doesNotMatch(drawer, /Iniciar tránsito|Confirmar/);

  const received = await renderPage('?orderId=80');
  assert.match(received.slice(received.indexOf('role="dialog"')), />Asignar ruta<[\s\S]*Marcar como lista para despacho/);
  assert.doesNotMatch(await renderPage('?orderId=61%2Fready'), /role="dialog"/);
  assert.match(await renderPage('?orderId=999'), /Orden no encontrada/);
});
