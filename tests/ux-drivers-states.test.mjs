import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/drivers.json' with { type: 'json' };
import vehicleFixture from './fixtures/vehicles.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { DriversPage } = await vite.ssrLoadModule('/src/features/drivers/pages/DriversPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { driversService } = await vite.ssrLoadModule('/src/features/drivers/services/driversService.ts');
const { routesService } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');
const { usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');
const { vehiclesService } = await vite.ssrLoadModule('/src/features/vehicles/services/vehiclesService.ts');

const responses = {
  '/api/v1/drivers': fixture.drivers,
  '/api/v1/drivers/9': fixture.drivers[0],
  '/api/v1/drivers/9/routes': [fixture.routes[0]],
  '/api/v1/routes': fixture.routes,
  '/api/v1/users': fixture.users,
  '/api/v1/vehicles': vehicleFixture.vehicles,
};

async function renderPage(search = '', status = 200, overrides = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = fleetApi.defaults.adapter;
  fleetApi.defaults.adapter = async (config) => {
    assert.ok(config.url in responses, config.url);
    const data = overrides[config.url] ?? responses[config.url];
    if (status === 200 && data !== 503) return { config, status, statusText: 'OK', headers: {}, data };
    throw Object.assign(new Error('Service Unavailable'), {
      isAxiosError: true, response: { status: 503, data: { message: 'Service Unavailable' } },
    });
  };

  try {
    if (status === 'offline') onlineManager.setOnline(false);
    else if (status !== 'loading') {
      await Promise.all([
        client.prefetchQuery({ queryKey: ['drivers'], queryFn: driversService.getDrivers }),
        client.prefetchQuery({ queryKey: ['users', 'directory'], queryFn: usersDirectoryService.getUsers }),
      ]);
      if (new URLSearchParams(search).get('driverId') === '9') {
        await Promise.all([
          client.prefetchQuery({ queryKey: ['drivers', '9'], queryFn: () => driversService.getDriverById('9') }),
          client.prefetchQuery({ queryKey: ['drivers', '9', 'routes'], queryFn: () => driversService.getRoutesByDriverId('9') }),
          client.prefetchQuery({ queryKey: ['routes', 'fleet'], queryFn: routesService.getRoutes }),
          client.prefetchQuery({ queryKey: ['vehicles', 'fleet'], queryFn: vehiclesService.getVehicles }),
        ]);
      }
    }
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/drivers${search}`] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } }, createElement(DriversPage)))));
  } finally {
    onlineManager.setOnline(true);
    fleetApi.defaults.adapter = previous;
    client.clear();
  }
}

const rows = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map(([, id]) => id);

for (const state of ['loading', 'offline', 503]) {
  test(`Conductores (${state}): la falta de datos no parece una lista vacía`, async () => {
    const html = await renderPage('', state);
    assert.doesNotMatch(html, /Sin conductores registrados|No hay conductores/);
    assert.deepEqual(rows(html), []);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Conductores: distingue la lista vacía de una búsqueda sin resultados', async () => {
  assert.match(await renderPage('', 200, { '/api/v1/drivers': [] }), /Sin conductores registrados/);
  const filtered = await renderPage('?q=xyz');
  assert.match(filtered, /Limpiar filtros/);
  assert.doesNotMatch(filtered, /Sin conductores registrados/);
});

test('Conductores: nombres humanos, búsqueda, paginación y rutas sin total', async () => {
  const html = await renderPage();
  assert.match(html, /href="\/drivers\?driverId=9"[^>]*>Miguel Rojas<\/a>/);
  assert.match(html, /miguel\.rojas@example\.test/);
  assert.match(html, />Luis Paz<\/a>/);
  assert.match(html, /Conductor sin nombre \(ana@example\.test\)/);
  assert.doesNotMatch(html, /Conductor #|auth0\||Luis Paredes/);
  assert.match(html, /Rutas asignadas/);
  assert.match(html, /—[\s\S]*?Sin total en esta lista/);
  assert.deepEqual(rows(await renderPage('?q=miguel+rojas')), ['9']);
  assert.deepEqual(rows(await renderPage('?sort=licence:desc&page=2&size=2')), ['11', '12']);
});

test('Conductores: el detalle directo conserva la consulta y la acción de asignar rutas', async () => {
  const html = await renderPage('?driverId=9');
  const drawer = html.slice(html.indexOf('role="dialog"'));
  assert.match(drawer, /<h2[^>]*>Miguel Rojas<\/h2>/);
  assert.match(drawer, /Licencia/);
  assert.match(drawer, /Lima Norte/);
  assert.match(drawer, /href="\/vehicles\?vehicleId=10"/);
  assert.match(drawer, /<button(?![^>]*\sdisabled="")[^>]*>Asignar ruta<\/button>/);
  assert.doesNotMatch(await renderPage('?driverId=9%2Froutes'), /role="dialog"/);
});

test('Conductores: si falla el directorio sigue disponible la lista de fleet', async () => {
  const html = await renderPage('', 200, { '/api/v1/users': 503 });
  assert.match(html, /Conductor sin nombre \(miguel\.rojas@example\.test\)/);
  assert.match(html, />Luis Paz<\/a>/);
});
