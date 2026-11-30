import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import inbox from './fixtures/smartvision-inbox.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// R5.5, R14.4 — la bandeja de Alertas IA sin red, con un 503 del BFF y con datos, contra la red
// simulada (el adaptador de axios), no contra la caché sembrada a mano.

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

async function renderPage(path, network, { refetching = false } = {}) {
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

const kpiValue = (html, id) => html.match(new RegExp(`data-kpi="${id}"[\\s\\S]*?text-3xl[^>]*>([^<]+)<`))?.[1];
const rowIds = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map((match) => match[1]);
const ZERO_OR_NONE = />0<|>0 alertas|No hay /;
const JARGON = /VITE_API_URL|gateway|backend|\/api\/v1|token|ai-validation/i;

test('sin red: ningún "0" ni "No hay…"; "Sin conexión" con Reintentar', async () => {
  const html = await renderPage('/smartvision', 'offline');
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Sin conexión/);
  assert.match(html, /Reintentar/);
  for (const id of ['open', 'high-open', 'acknowledged', 'resolved', 'total']) {
    assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
  }
});

test('con un 503: ningún "0" ni "No hay…" y el motivo con Reintentar', async () => {
  const html = await renderPage('/smartvision', 503);
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Reintentar/);
});

test('con un 503: el aviso habla al gestor, sin rutas de la API ni jerga', async () => {
  const html = await renderPage('/smartvision', 503);
  assert.doesNotMatch(html, JARGON);
  for (const id of ['open', 'high-open', 'acknowledged', 'resolved', 'total']) {
    assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
  }
});

test('con datos: los KPI coinciden con el fixture', async () => {
  const html = await renderPage('/smartvision', 200);
  assert.equal(kpiValue(html, 'open'), '3');
  assert.equal(kpiValue(html, 'high-open'), '1', 'solo las abiertas, no las reconocidas ni las resueltas (U09)');
  assert.equal(kpiValue(html, 'acknowledged'), '1');
  assert.equal(kpiValue(html, 'resolved'), '1');
  assert.equal(kpiValue(html, 'total'), '5');
});

test('con datos: por defecto, las abiertas por severidad y antigüedad (R10.4)', async () => {
  const html = await renderPage('/smartvision', 200);
  assert.deepEqual(rowIds(html), [
    'a0000000-0000-4000-8000-000000000001', // Alta
    'a0000000-0000-4000-8000-000000000002', // Media
    'a0000000-0000-4000-8000-000000000003', // Baja
  ]);
});

// --- Migración de la bandeja (ux-foundations PR 4, tarea 25) ---

const ALERT_1 = 'a0000000-0000-4000-8000-000000000001';

test('?status=all: todas, más grave primero y, a igual severidad, la más antigua primero', async () => {
  const html = await renderPage('/smartvision?status=all', 200);
  assert.deepEqual(rowIds(html).map((id) => id.slice(-1)), ['1', '4', '5', '2', '3'], 'Alta 29-nov, Alta 30-nov, Media 29-nov 14:03, Media 15:33, Baja');
  assert.match(html, /<th[^>]*data-column="severity"[^>]*aria-sort="descending"/);
});

test('el orden y la página vienen de la URL', async () => {
  const html = await renderPage('/smartvision?status=all&sort=createdAt:desc&size=5', 200);
  assert.deepEqual(rowIds(html).map((id) => id.slice(-1)), ['3', '4', '2', '1', '5'], 'la más reciente primero');
  assert.match(html, /<th[^>]*data-column="createdAt"[^>]*aria-sort="descending"/);
  const paged = await renderPage('/smartvision?status=all&size=5&page=2', 200);
  assert.match(paged, /Página 1 de 1/, 'una página fuera de rango se acota');
});

test('la fila de la alerta abierta (?alertId=) se marca y el panel se titula con el tipo, nunca con el UUID', async () => {
  const html = await renderPage(`/smartvision?alertId=${ALERT_1}`, 200);
  assert.match(html, new RegExp(`<tr[^>]*data-row-id="${ALERT_1}"[^>]*aria-selected="true"`));
  const title = html.match(/<h2 id="[^"]+" class="text-lg[^"]*">([^<]+)<\/h2>/)?.[1];
  assert.ok(title, 'el panel lateral tiene título');
  assert.match(title, /no coinciden con los registrados en el dispositivo/);
  assert.doesNotMatch(title, /[0-9a-f]{8}-[0-9a-f]{4}/);
  const technical = html.slice(html.indexOf('Detalles técnicos'));
  assert.ok(html.indexOf(ALERT_1, html.indexOf('role="dialog"')) > html.indexOf('Detalles técnicos'), 'el UUID solo en Detalles técnicos');
  assert.match(technical, new RegExp(ALERT_1));
});

test('los KPI enlazan a la lista filtrada y nadie lee "HIGH + CRITICAL"', async () => {
  const html = await renderPage('/smartvision', 200);
  assert.match(html, /<a [^>]*data-kpi="high-open"[^>]*href="\/smartvision\?severity=CRITICAL,HIGH"/);
  assert.match(html, /<a [^>]*data-kpi="open"[^>]*href="\/smartvision\?status=OPEN"/);
  assert.doesNotMatch(html, /HIGH \+ CRITICAL|>HIGH<|>OPEN<|>EVIDENCE_/);
  assert.doesNotMatch(html, /#\d+\)|Conductor #|Vehiculo #/, 'ni "#5" ni códigos sin traducir');
});

test('las columnas secundarias se ocultan por el contenedor y siguen en el detalle (R7.2)', async () => {
  const html = await renderPage('/smartvision', 200);
  for (const [column, priority] of [['severity', 1], ['status', 1], ['type', 1], ['createdAt', 1], ['vehicle', 2], ['driver', 2], ['route', 3], ['order', 3]]) {
    assert.match(html, new RegExp(`<th[^>]*data-column="${column}"[^>]*data-priority="${priority}"`), column);
  }
  assert.match(html, /grid-cols-\[minmax\(0,1fr\)\]/, 'la rejilla no deja que la tabla empuje la página (U08)');
});

test('un refetch conserva las filas con aria-busy: sin la fila skeleton de antes (U30)', async () => {
  const html = await renderPage('/smartvision', 200, { refetching: true });
  assert.equal(rowIds(html).length, 3);
  assert.match(html, /<div data-view="ok" aria-busy="true"/);
  assert.doesNotMatch(html, /<td colSpan|<td colspan/);
});
