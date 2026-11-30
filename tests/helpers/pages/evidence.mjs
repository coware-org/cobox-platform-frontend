import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import rows from '../../fixtures/evidence-analyses.json' with { type: 'json' };
import { vite } from '../vite.mjs';

// Arnés SSR de la página contra la red simulada, compartido por `ux-evidence-states` y `ux-axe`.

const { EvidenceAnalysesPage } = await vite.ssrLoadModule('/src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { evidenceAnalysesService } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/evidenceAnalysesService.ts');
const { evidenceAnalysesKeys } = await vite.ssrLoadModule('/src/features/evidence-analyses/hooks/useEvidenceAnalyses.ts');
const { ENTITY_QUERY_KEYS } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');

const LIST_PATH = '/api/v1/desktop/smartvision/evidence-analyses';
const DETAIL_PATH = '/api/v1/ai-validation/evidence-analyses/';

const reject = (config, status) => Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), {
  isAxiosError: true, config, response: { status, data: { message: 'Service Unavailable' }, headers: {}, config },
}));

/** El BFF filtra por `status`, `driverId`, `routeId` y `orderId`; el detalle sale de ai-validation. */
const bff = (status) => async (config) => {
  if (status !== 200) return reject(config, status);
  const ok = (data) => ({ config, status: 200, statusText: 'OK', headers: {}, data });
  if (config.url.startsWith(DETAIL_PATH)) {
    const id = decodeURIComponent(config.url.slice(DETAIL_PATH.length));
    const row = rows.find((item) => item.analysis.clientEvidenceId === id);
    return row ? ok(row.analysis) : reject(config, 404);
  }
  assert.equal(config.url, LIST_PATH);
  const { status: wanted, driverId, routeId, orderId } = config.params ?? {};
  return ok(rows.filter(({ analysis }) =>
    (!wanted || analysis.status === wanted) &&
    (!driverId || analysis.driverId === driverId) &&
    (!routeId || analysis.routeId === routeId) &&
    (!orderId || analysis.orderId === orderId)));
};

/** Los filtros que la página manda al BFF según la URL. */
function filtersOf(path) {
  const params = new URL(path, 'http://localhost').searchParams;
  const id = (key) => (params.get(key) ? Number(params.get(key)) : undefined);
  const status = params.get('status');
  return { status: status && status !== 'all' ? status : undefined, driverId: id('driverId'), routeId: id('routeId'), orderId: id('orderId') };
}

/** Directorio de iam y conductores de fleet: los nombres se resuelven de la caché compartida (R11.2). */
const USERS = [{ id: '31', auth0Subject: 'auth0|6650c0f1a2b3c4d5e6f70812', email: 'ana.rojas@example.test', firstName: 'Ana', lastName: 'Rojas' }];
const DRIVERS = [{ id: '7', email: 'ana.rojas@example.test' }, { id: '8', email: 'jorge.huaman@example.test' }];

export async function renderPage(path, network, { refetching = false } = {}) {
  const staleTime = refetching ? 0 : Infinity;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime } } });
  client.setQueryData(ENTITY_QUERY_KEYS.users, USERS);
  client.setQueryData(ENTITY_QUERY_KEYS.drivers, DRIVERS);
  if (network === 'offline') {
    onlineManager.setOnline(false);
  } else {
    const previous = fleetApi.defaults.adapter;
    fleetApi.defaults.adapter = bff(network);
    try {
      for (const filters of [{}, filtersOf(path)]) {
        await client.prefetchQuery({ queryKey: evidenceAnalysesKeys.list(filters), queryFn: () => evidenceAnalysesService.getEvidenceAnalyses(filters) });
      }
      const evidenceId = new URL(path, 'http://localhost').searchParams.get('evidenceId');
      if (evidenceId) {
        await client.prefetchQuery({ queryKey: evidenceAnalysesKeys.detail(evidenceId), queryFn: () => evidenceAnalysesService.getAiEvidenceAnalysis(evidenceId) });
      }
    } finally {
      fleetApi.defaults.adapter = previous;
    }
  }
  try {
    return renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: [path] },
        createElement(ToastContext.Provider, { value: { toast: () => {} } },
          createElement(QueryClientProvider, { client }, createElement(EvidenceAnalysesPage)))),
    );
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
}
