import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import inbox from '../../fixtures/smartvision-inbox.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-smartvision-states` y `ux-axe`.

const { SmartVisionPage } = await vite.ssrLoadModule('/src/features/smartvision/pages/SmartVisionPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { alertsService } = await vite.ssrLoadModule('/src/features/alerts/services/alertsService.ts');
const { alertsKeys } = await vite.ssrLoadModule('/src/features/alerts/hooks/useAlerts.ts');

const STATUSES = [undefined, 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'];

/** El BFF filtra por `?status=`, como `GET /api/v1/desktop/smartvision/alerts`. */
const bff = (status) => async (config) => {
  if (status !== 200) {
    return Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), {
      isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' }, headers: {}, config },
    }));
  }
  const wanted = config.params?.status;
  const alerts = inbox.alerts.filter((item) => !wanted || item.alert.status === wanted);
  return { config, status: 200, statusText: 'OK', headers: {}, data: { ...inbox, alerts } };
};

export async function renderPage(path, network, { refetching = false } = {}) {
  // Sin refetch al montar, salvo que se pida: el SSR pinta el estado que dejó la red simulada.
  const staleTime = refetching ? 0 : Infinity;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime } } });
  if (network === 'offline') {
    onlineManager.setOnline(false);
  } else {
    const previous = fleetApi.defaults.adapter;
    fleetApi.defaults.adapter = bff(network);
    try {
      for (const status of STATUSES) {
        await client.prefetchQuery({ queryKey: alertsKeys.list(status), queryFn: () => alertsService.getAlerts(status) });
      }
    } finally {
      fleetApi.defaults.adapter = previous;
    }
  }
  try {
    return renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: [path] },
        createElement(ToastContext.Provider, { value: { toast: () => {} } },
          createElement(QueryClientProvider, { client }, createElement(SmartVisionPage)))),
    );
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
}
