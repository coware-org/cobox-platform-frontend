import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/routes.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-routes-states` y `ux-axe`.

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

export async function renderPage(search = '', status = 200) {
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
