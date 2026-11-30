import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/drivers.json' with { type: 'json' };
import vehicleFixture from '../../fixtures/vehicles.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-drivers-states` y `ux-axe`.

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

export async function renderPage(search = '', status = 200, overrides = {}) {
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
