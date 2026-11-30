import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/vehicles.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-vehicles-states` y `ux-axe`.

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

export async function renderPage(search = '', status = 200, overrides = {}) {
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
