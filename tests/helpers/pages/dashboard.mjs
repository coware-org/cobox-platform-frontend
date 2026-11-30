import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/dashboard.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-dashboard-states` y `ux-axe`.

const { DashboardPage } = await vite.ssrLoadModule('/src/features/dashboard/pages/DashboardPage.tsx');
const { apiClient } = await vite.ssrLoadModule('/src/services/apiClient.ts');
const { dashboardService } = await vite.ssrLoadModule('/src/features/dashboard/services/dashboardService.ts');

const responses = {
  '/api/v1/desktop/dashboard/operations': fixture.operations,
  '/api/v1/desktop/routes/4/overview': fixture.routeOverview,
  '/api/v1/desktop/vehicles/10/health': fixture.vehicleHealth,
};

export async function renderPage(search = '', status = 200, overrides = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  const previous = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    assert.ok(config.url in responses, `Petición inesperada en el test: ${config.url}`);
    if (status === 200) return { config, status, statusText: 'OK', headers: {}, data: overrides[config.url] ?? responses[config.url] };
    throw Object.assign(new Error(`Request failed with status code ${status}`), {
      isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' }, headers: {}, config },
    });
  };
  try {
    if (status === 'offline') onlineManager.setOnline(false);
    else if (status === 'refetch-error') {
      // Había datos y "Refrescar" falló: react-query conserva los datos anteriores.
      const failing = apiClient.defaults.adapter;
      apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: 'OK', headers: {}, data: responses[config.url] });
      await client.prefetchQuery({ queryKey: ['dashboard', 'operations'], queryFn: dashboardService.getOperationsDashboard });
      apiClient.defaults.adapter = failing;
      await client.refetchQueries({ queryKey: ['dashboard', 'operations'] });
    } else if (status !== 'loading') {
      const params = new URLSearchParams(search);
      await client.prefetchQuery({ queryKey: ['dashboard', 'operations'], queryFn: dashboardService.getOperationsDashboard });
      if (params.get('routeId') === '4') {
        await client.prefetchQuery({ queryKey: ['dashboard', 'route-overview', 4], queryFn: () => dashboardService.getRouteOverview(4) });
      }
      if (params.get('vehicleId') === '10') {
        await client.prefetchQuery({ queryKey: ['dashboard', 'vehicle-health', 10], queryFn: () => dashboardService.getVehicleHealth(10) });
      }
    }
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`/dashboard${search}`] },
      createElement(QueryClientProvider, { client }, createElement(DashboardPage))));
  } finally {
    onlineManager.setOnline(true);
    apiClient.defaults.adapter = previous;
    client.clear();
  }
}
