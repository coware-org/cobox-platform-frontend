import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/maintenance.json' with { type: 'json' };
import planFixture from '../../fixtures/vehicle-plans.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-maintenance-states` y `ux-axe`.

const { MaintenancePage } = await vite.ssrLoadModule('/src/features/maintenance/pages/MaintenancePage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { maintenancePlanService } = await vite.ssrLoadModule('/src/features/maintenance/services/maintenancePlanService.ts');
const { maintenanceService } = await vite.ssrLoadModule('/src/features/maintenance/services/maintenanceService.ts');
const { ENTITY_QUERY_KEYS, usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');
const { vehiclesService } = await vite.ssrLoadModule('/src/features/vehicles/services/vehiclesService.ts');

const ok = (config, data) => ({ config, status: 200, statusText: 'OK', headers: {}, data });

const failure = (config, status, message) =>
  Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true, config, response: { status, data: { message }, headers: {}, config },
  }));

/** maintenance-service y las listas de fleet e iam, como los sirve el gateway. */
const network = (status) => async (config) => {
  if (status !== 200) return failure(config, status, 'Service Unavailable');
  const url = config.url ?? '';
  const order = url.match(/^\/api\/v1\/maintenance-orders\/(\d+)$/);
  if (order) return ok(config, fixture.orders.find((item) => item.id === Number(order[1])));
  if (url === '/api/v1/maintenance/vehicle-plans') {
    const due = config.params?.dueStatus;
    return ok(config, { items: planFixture.filter((plan) => !due || plan.dueStatus === due), nextCursor: null });
  }
  if (url === '/api/v1/maintenance-orders') return ok(config, fixture.orders);
  if (url === '/api/v1/vehicles') return ok(config, fixture.vehicles);
  if (url === '/api/v1/users') return ok(config, fixture.users);
  throw new Error(`Petición inesperada en el test: ${url}`);
};

async function prefetch(client, path) {
  const params = new URL(path, 'http://x').searchParams;
  const orderId = Number(params.get('maintenanceOrderId'));
  const planStatus = params.get('planStatus') ?? 'all';
  await client.prefetchQuery({ queryKey: ['maintenance-orders'], queryFn: () => maintenanceService.getMaintenanceOrders() });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.vehicles, queryFn: vehiclesService.getVehicles });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.users, queryFn: usersDirectoryService.getUsers });
  if (orderId) {
    await client.prefetchQuery({ queryKey: ['maintenance-orders', orderId], queryFn: () => maintenanceService.getMaintenanceOrderById(orderId) });
  }
  if (params.get('tab') === 'plans') {
    const statuses = planStatus === 'due' ? ['OVERDUE', 'DUE_SOON'] : [planStatus];
    for (const status of statuses) {
      await client.prefetchInfiniteQuery({
        queryKey: ['maintenance-vehicle-plans', status],
        initialPageParam: undefined,
        queryFn: () => maintenancePlanService.vehiclePlans({ dueStatus: status === 'all' ? undefined : status }),
      });
    }
  }
}

/** `status`: 200, 503, 'offline' o 'loading' (la primera carga, todavía sin respuesta). */
export async function renderPage(path, status) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  if (status === 'offline') {
    onlineManager.setOnline(false);
  } else if (status !== 'loading') {
    const previous = fleetApi.defaults.adapter;
    fleetApi.defaults.adapter = network(status);
    try {
      await prefetch(client, path);
    } finally {
      fleetApi.defaults.adapter = previous;
    }
  }
  try {
    return renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: [path] },
        createElement(ToastContext.Provider, { value: { toast: () => {} } },
          createElement(QueryClientProvider, { client }, createElement(MaintenancePage)))),
    );
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
}
