import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/vehicles.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { VehiclesPage } = await vite.ssrLoadModule('/src/features/vehicles/pages/VehiclesPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { vehiclesService } = await vite.ssrLoadModule('/src/features/vehicles/services/vehiclesService.ts');
const { usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');

const responses = {
  '/api/v1/vehicles': fixture.vehicles,
  '/api/v1/vehicles/10': fixture.vehicles[0],
  '/api/v1/desktop/vehicles/10/health': fixture.health,
  '/api/v1/users': fixture.users,
};

async function renderPage(search = '', status = 200, overrides = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = fleetApi.defaults.adapter;
  fleetApi.defaults.adapter = async (config) => {
    assert.ok(config.url in responses, config.url);
    const data = overrides[config.url] ?? responses[config.url];
    if (status === 200) return { config, status, statusText: 'OK', headers: {}, data };
    throw Object.assign(new Error('Service Unavailable'), {
      isAxiosError: true, response: { status, data: { message: 'Service Unavailable' } },
    });
  };

  try {
    if (status === 'offline') onlineManager.setOnline(false);
    else if (status !== 'loading') {
      await client.prefetchQuery({ queryKey: ['vehicles', 'fleet'], queryFn: vehiclesService.getVehicles });
      if (new URLSearchParams(search).get('vehicleId') === '10') {
        await Promise.all([
          client.prefetchQuery({ queryKey: ['vehicles', '10'], queryFn: () => vehiclesService.getVehicleById('10') }),
          client.prefetchQuery({ queryKey: ['vehicles', 'health', '10'], queryFn: () => vehiclesService.getVehicleHealth('10') }),
          client.prefetchQuery({ queryKey: ['users', 'directory'], queryFn: usersDirectoryService.getUsers }),
        ]);
      }
    }
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/vehicles${search}`] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } }, createElement(VehiclesPage)))));
  } finally {
    onlineManager.setOnline(true);
    fleetApi.defaults.adapter = previous;
    client.clear();
  }
}

const rows = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map(([, id]) => id);

for (const state of ['loading', 'offline', 503]) {
  test(`Vehículos (${state}): los KPI sin datos no muestran ceros`, async () => {
    const html = await renderPage('', state);
    assert.doesNotMatch(html, />0<|No hay vehículos/);
    assert.equal([...html.matchAll(/data-state="not_measured"/g)].length, 5);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Vehículos: un cero real se distingue de una capacidad operativa incompleta', async () => {
  const empty = await renderPage('', 200, { '/api/v1/vehicles': [] });
  assert.match(empty, /Sin vehículos registrados/);
  assert.match(empty, /data-kpi="operational-capacity" data-state="value"/);
  assert.match(empty, />0 kg</);

  const partial = await renderPage('', 200, {
    '/api/v1/vehicles': [...fixture.vehicles, { id: 14, plateNumber: 'ABC-001', vehicleStatus: 'OPERATIONAL' }],
  });
  assert.match(partial, /data-kpi="operational-capacity" data-state="not_measured"/);
  assert.match(partial, /Falta registrar la capacidad/);
});

test('Vehículos: la URL restaura búsqueda, estado, orden, página y detalle', async () => {
  assert.deepEqual(rows(await renderPage('?q=hiace&status=OPERATIONAL')), ['10']);
  assert.deepEqual(rows(await renderPage('?sort=plate:asc&page=2&size=2')), ['10', '13']);
  const html = await renderPage('?vehicleId=10');
  assert.match(html, /href="\/vehicles\?vehicleId=10"[^>]*>DMW-219<\/a>/);
  assert.match(html, /Vehículo 13 \(sin placa\)/);
  const drawer = html.slice(html.indexOf('role="dialog"'));
  assert.match(drawer, /<h2[^>]*>DMW-219<\/h2>/);
  assert.match(drawer, /Toyota Hiace/);
  assert.match(drawer, /href="\/maintenance\?maintenanceOrderId=34"/);
  assert.match(drawer, /Diego Paz/);
  assert.match(drawer, />Cambiar estado</);
  assert.doesNotMatch(await renderPage('?vehicleId=10%2Froutes'), /role="dialog"/);
});

test('Vehículos: salud degradada informa el fallo y evita un vacío de historial', async () => {
  const html = await renderPage('?vehicleId=10', 200, {
    '/api/v1/desktop/vehicles/10/health': {
      ...fixture.health,
      maintenanceHistory: [],
      degradedSections: [{ section: 'maintenanceHistory', reason: 'MAINTENANCE_UNAVAILABLE' }],
    },
  });
  assert.match(html, /No disponible/);
  assert.doesNotMatch(html, /Sin historial registrado|MAINTENANCE_UNAVAILABLE/);
});
