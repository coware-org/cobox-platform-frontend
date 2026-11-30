import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from './fixtures/attention-routes.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// attention-dashboard W2, tarea 29: /routes con los filtros de K1, K8 y K9, sobre el fixture de fleet.
// Las rutas se leen "a las 16:00": los filtros miden contra el instante en que llegó la lista.

const { RoutesPage } = await vite.ssrLoadModule('/src/features/routes/pages/RoutesPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { ordersService } = await vite.ssrLoadModule('/src/features/orders/services/ordersService.ts');
const { routesService } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');
const { driversService } = await vite.ssrLoadModule('/src/features/drivers/services/driversService.ts');
const { vehiclesService } = await vite.ssrLoadModule('/src/features/vehicles/services/vehiclesService.ts');
const { usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');

const AS_OF = '2026-11-30T16:00:00Z';

async function renderPage(search, { vehicles = 200 } = {}) {
  const responses = {
    '/api/v1/routes': fixture.routes,
    '/api/v1/drivers': [],
    '/api/v1/users': [],
    '/api/v1/orders': [],
    ...(vehicles === 200 ? { '/api/v1/vehicles': fixture.vehicles } : {}),
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = fleetApi.defaults.adapter;
  const realNow = Date.now;
  fleetApi.defaults.adapter = async (config) => {
    if (config.url in responses) return { config, status: 200, statusText: 'OK', headers: {}, data: responses[config.url] };
    throw Object.assign(new Error('Request failed'), { isAxiosError: true, config, response: { status: 503, data: {} } });
  };
  try {
    Date.now = () => Date.parse(AS_OF);
    await Promise.all([
      client.prefetchQuery({ queryKey: ['routes', 'fleet'], queryFn: routesService.getRoutes }),
      client.prefetchQuery({ queryKey: ['orders'], queryFn: ordersService.getOrders }),
      client.prefetchQuery({ queryKey: ['drivers'], queryFn: driversService.getDrivers }),
      client.prefetchQuery({ queryKey: ['vehicles', 'fleet'], queryFn: vehiclesService.getVehicles }),
      client.prefetchQuery({ queryKey: ['users', 'directory'], queryFn: usersDirectoryService.getUsers }),
    ]);
    Date.now = realNow;
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/routes${search}`] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } }, createElement(RoutesPage)))));
  } finally {
    Date.now = realNow;
    fleetApi.defaults.adapter = previous;
    client.clear();
  }
}

const cards = (html) => [...html.matchAll(/data-route-id="([^"]+)"/g)].map(([, id]) => Number(id));
const expected = fixture.expected[AS_OF];

test('destino de K1: sin asignar que salen en < 2 h, por hora de salida, con el filtro visible', async () => {
  const html = await renderPage('?status=PLANNED,IN_PROGRESS&assignment=missing&departure=next2h&sort=scheduledStart:asc');
  assert.deepEqual(cards(html), expected.K1);
  assert.match(html, /<option value="active" selected="">Planificadas o en curso<\/option>/);
  assert.match(html, /data-filter="assignment" aria-pressed="true"[^>]*>Sin conductor o vehículo/);
  assert.match(html, /data-filter="departure" aria-pressed="true"[^>]*>Salen en menos de 2 h/);
});

test('destino de K8: en curso retrasadas, la más retrasada primero', async () => {
  const html = await renderPage('?status=IN_PROGRESS&late=true&sort=estimatedEnd:asc');
  assert.deepEqual(cards(html), expected.K8);
  assert.match(html, /data-filter="late"[^>]*>Retrasadas/);
});

test('destino de K9: rutas activas con el vehículo en taller o de baja', async () => {
  const html = await renderPage('?status=PLANNED,IN_PROGRESS&conflict=vehicleUnavailable&sort=scheduledStart:asc');
  assert.deepEqual(cards(html), expected.K9);
  assert.match(html, /data-filter="conflict"[^>]*>Vehículo no disponible/);
});

test('K9 sin la lista de vehículos: "No disponible" con Reintentar, nunca un vacío', async () => {
  const html = await renderPage('?status=PLANNED,IN_PROGRESS&conflict=vehicleUnavailable', { vehicles: 503 });
  assert.deepEqual(cards(html), []);
  assert.match(html, /Reintentar/);
  assert.doesNotMatch(html, /Ningún resultado|Sin rutas registradas/);
});

test('sin los parámetros nuevos: todas las rutas en el orden de la API y sin chips ni opción "activas"', async () => {
  const html = await renderPage('');
  assert.deepEqual(cards(html), fixture.routes.map((route) => route.id));
  assert.doesNotMatch(html, /data-filter=|value="active"/);
});

test('un filtro de atención sin resultados ofrece "Limpiar filtros"', async () => {
  const html = await renderPage('?status=COMPLETED&late=true');
  assert.deepEqual(cards(html), []);
  assert.match(html, /Ningún resultado con estos filtros/);
  assert.match(html, /Limpiar filtros/);
});
