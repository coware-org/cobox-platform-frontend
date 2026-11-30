import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/orders.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-orders-states` y `ux-axe`.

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
export async function renderPage(search = '', status = 200, { failing = [], overrides = {} } = {}) {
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
