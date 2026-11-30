import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import rows from './fixtures/evidence-analyses.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// R5.5, R14.4 — la pantalla de Evidencias sin red, con un 503 del BFF y con datos, contra la red
// simulada (el adaptador de axios). El detalle se lee de ai-validation y se fusiona con la fila.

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

async function renderPage(path, network, { refetching = false } = {}) {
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

const rowIds = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map((match) => match[1].slice(-1));
const drawerOf = (html) => html.slice(html.indexOf('role="dialog"'));
const ZERO_OR_NONE = />0<|No hay /;
const JARGON = /VITE_API_URL|gateway|backend|\/api\/v1|token|ai-validation/i;
const E1 = 'e0000000-0000-4000-8000-000000000001';

test('sin red: ningún "0" ni "No hay…"; "Sin conexión" con Reintentar', { todo: 'hoy pinta "No hay análisis de evidencia para mostrar" (U02)' }, async () => {
  const html = await renderPage('/evidence-analyses', 'offline');
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Sin conexión/);
  assert.match(html, /Reintentar/);
});

test('con un 503: ningún "No hay…", Reintentar y un aviso sin jerga', async () => {
  const html = await renderPage('/evidence-analyses', 503);
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Reintentar/);
  assert.doesNotMatch(html, JARGON);
});

test('con datos: las conclusiones con IA siguen a mano sobre las filas visibles', async () => {
  const html = await renderPage('/evidence-analyses', 200);
  assert.match(html, /Conclusiones con IA/);
  assert.match(html, /Generar conclusiones/);
  assert.match(html, /registros visibles \(5\)/);
});

test('con datos: la más reciente primero, en una tabla con filas abribles', { todo: 'hoy sin orden ni data-row-id' }, async () => {
  const html = await renderPage('/evidence-analyses', 200);
  assert.deepEqual(rowIds(html), ['3', '2', '1', '4', '5']);
  assert.match(html, /<th[^>]*data-column="createdAt"[^>]*aria-sort="descending"/);
  assert.doesNotMatch(html, ZERO_OR_NONE);
});

test('el estado y el orden vienen de la URL', { todo: 'hoy el estado vive en useState' }, async () => {
  const html = await renderPage('/evidence-analyses?status=FRAUD_SUSPECTED', 200);
  assert.deepEqual(rowIds(html), ['1']);
  assert.match(html, /<option value="FRAUD_SUSPECTED" selected="">Fraude sospechado<\/option>/);
  const sorted = await renderPage('/evidence-analyses?sort=status:desc', 200);
  assert.deepEqual(sorted.match(/data-row-id/g)?.length, 5);
  assert.match(sorted, /<th[^>]*data-column="status"[^>]*aria-sort="descending"/);
});

test('conductor, ruta y orden se eligen por su nombre y viven en la URL (U13)', { todo: 'hoy son campos "Conductor ID / Ruta ID / Orden ID"' }, async () => {
  const html = await renderPage('/evidence-analyses?driverId=7', 200);
  assert.deepEqual(rowIds(html), ['3', '1']);
  assert.match(html, /role="combobox"[^>]*value="Ana Rojas"|value="Ana Rojas"[^>]*role="combobox"/);
  assert.doesNotMatch(html, /Conductor ID|Ruta ID|Orden ID|placeholder="ID"/);
  for (const label of ['Conductor', 'Ruta', 'Orden']) assert.match(html, new RegExp(`<label[^>]*>${label}</label>`), label);
});

test('las personas y los objetos salen con su nombre, nunca con "#n", un correo ni un "-" (U14)', { todo: 'hoy "Conductor #9", correos y "-"' }, async () => {
  const html = await renderPage('/evidence-analyses', 200);
  assert.doesNotMatch(html, /#\d|>-<|Vehiculo\b/);
  assert.match(html, />Ana Rojas</);
  assert.match(html, /Conductor 9 \(sin nombre\)/);
  assert.doesNotMatch(html.slice(html.indexOf('<tbody')), /ana\.rojas@example\.test</, 'el correo solo como dato de apoyo');
});

test('?evidenceId= marca la fila y titula el panel con el tipo y la fecha, nunca con el UUID (R8.2)', { todo: 'hoy "Detalle de evidencia" con el UUID de subtítulo' }, async () => {
  const html = await renderPage(`/evidence-analyses?evidenceId=${E1}`, 200);
  assert.match(html, new RegExp(`<tr[^>]*data-row-id="${E1}"[^>]*aria-selected="true"`));
  const title = html.match(/<h2 id="[^"]+" class="text-lg[^"]*">([^<]+)<\/h2>/)?.[1];
  assert.equal(title, 'Foto de entrega · 29 nov 2026, 09:55');
  const drawer = drawerOf(html);
  assert.ok(drawer.indexOf(E1) > drawer.indexOf('Detalles técnicos'), 'el UUID solo en Detalles técnicos');
  assert.match(drawer, /Fraude sospechado/);
});

test('la evidencia enlaza a su alerta y a su incidente, y nombra a quien actuó (U12, U14)', { todo: 'hoy la evidencia no muestra sus relaciones' }, async () => {
  const drawer = drawerOf(await renderPage(`/evidence-analyses?evidenceId=${E1}`, 200));
  assert.match(drawer, /href="\/smartvision\?alertId=a0000000-0000-4000-8000-000000000001"/);
  assert.match(drawer, /href="\/incidents\?incidentId=9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31"/);
  assert.match(drawer, /Por <span[^>]*>Ana Rojas<\/span>/);
  assert.match(drawer, /Cerrada por el incidente/);
  assert.doesNotMatch(drawer, /auth0\||incident:/);
});

test('una evidencia sin alertas lo dice, sin inventar relaciones', { todo: 'hoy la evidencia no muestra sus relaciones' }, async () => {
  const drawer = drawerOf(await renderPage('/evidence-analyses?evidenceId=e0000000-0000-4000-8000-000000000003', 200));
  assert.match(drawer, /La IA no levantó ninguna alerta sobre esta evidencia/);
  assert.doesNotMatch(drawer, /href="\/smartvision\?alertId=/);
});

test('un refetch conserva las filas con aria-busy', { todo: 'hoy la tabla no marca el refetch' }, async () => {
  const html = await renderPage('/evidence-analyses', 200, { refetching: true });
  assert.equal(rowIds(html).length, 5);
  assert.match(html, /<div data-view="ok" aria-busy="true"/);
});
