import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from '../../fixtures/incidents.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-incidents-states` y `ux-axe`.

const { IncidentsPage } = await vite.ssrLoadModule('/src/features/incidents/pages/IncidentsPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { incidentsService } = await vite.ssrLoadModule('/src/features/incidents/services/incidentsService.ts');
const { incidentsKeys } = await vite.ssrLoadModule('/src/features/incidents/hooks/useIncidents.ts');
const { ENTITY_QUERY_KEYS, usersDirectoryService } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');
const { driversService } = await vite.ssrLoadModule('/src/features/drivers/services/driversService.ts');
const { routesService } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');

const ok = (config, data) => ({ config, status: 200, statusText: 'OK', headers: {}, data });

/** incident-service, el BFF y las listas de fleet e iam, como los sirve el gateway. */
const network = (status) => async (config) => {
  if (status !== 200) {
    return Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), {
      isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' }, headers: {}, config },
    }));
  }
  const url = config.url ?? '';
  const detail = url.match(/^\/api\/v1\/desktop\/incidents\/([^/]+)$/);
  if (detail) {
    const incident = fixture.incidents.find((item) => item.incidentId === decodeURIComponent(detail[1]));
    return ok(config, { incident, ...fixture.details[incident.incidentId] });
  }
  if (url === '/api/v1/incidents') return ok(config, fixture.incidents);
  if (url === '/api/v1/drivers') return ok(config, fixture.drivers);
  if (url === '/api/v1/users') return ok(config, fixture.users);
  if (url === '/api/v1/routes') return ok(config, fixture.routes);
  throw new Error(`Petición inesperada en el test: ${url}`);
};

async function prefetch(client, path) {
  const incidentId = new URL(path, 'http://x').searchParams.get('incidentId');
  await client.prefetchQuery({ queryKey: incidentsKeys.all, queryFn: () => incidentsService.getIncidents() });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.drivers, queryFn: driversService.getDrivers });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.users, queryFn: usersDirectoryService.getUsers });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.routes, queryFn: routesService.getRoutes });
  if (incidentId) {
    await client.prefetchQuery({ queryKey: incidentsKeys.detail(incidentId), queryFn: () => incidentsService.getIncidentDetail(incidentId) });
  }
}

export async function renderPage(path, status) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  if (status === 'offline') {
    onlineManager.setOnline(false);
  } else {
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
          createElement(QueryClientProvider, { client }, createElement(IncidentsPage)))),
    );
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
}
