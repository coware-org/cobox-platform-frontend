import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/incidents.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// R5.5, R14.4 — la página de Incidentes sin red, con un 503 y con datos, contra la red simulada
// (el adaptador de axios), no contra la caché sembrada a mano.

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

async function renderPage(path, status) {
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

const KPIS = ['active', 'critical', 'high', 'medium', 'low'];
const kpiValue = (html, id) => html.match(new RegExp(`data-kpi="${id}"[\\s\\S]*?text-3xl[^>]*>([^<]+)<`))?.[1];
const rowIds = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map((match) => match[1].slice(-1));
const ZERO_OR_NONE = />0<|No hay /;
const JARGON = /VITE_API_URL|gateway|backend|\/api\/v1|token|incident-service/i;
const INCIDENT_1 = '10000000-0000-4000-8000-000000000001';
const INCIDENT_2 = '10000000-0000-4000-8000-000000000002';

test('sin red: ningún "0" ni "No hay…"; "Sin conexión" con Reintentar', async () => {
  const html = await renderPage('/incidents', 'offline');
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Sin conexión/);
  assert.match(html, /Reintentar/);
  for (const id of KPIS) assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
});

test('con un 503: ningún "0" ni "No hay…" y el motivo con Reintentar', async () => {
  const html = await renderPage('/incidents', 503);
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Reintentar/);
});

test('con un 503: el aviso habla al gestor, sin rutas de la API ni jerga', async () => {
  const html = await renderPage('/incidents', 503);
  assert.doesNotMatch(html, JARGON);
});

test('con un 503: los KPI dicen "No disponible", no se esconden', async () => {
  const html = await renderPage('/incidents', 503);
  for (const id of KPIS) assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
});

test('con datos: los KPI de activos por severidad coinciden con el fixture', async () => {
  const html = await renderPage('/incidents', 200);
  assert.equal(kpiValue(html, 'active'), '4', 'abiertos, en curso y escalados');
  assert.equal(kpiValue(html, 'critical'), '1', 'el crítico cerrado no cuenta');
  assert.equal(kpiValue(html, 'high'), '2');
  assert.equal(kpiValue(html, 'medium'), '1');
  assert.equal(kpiValue(html, 'low'), '0', 'el bajo resuelto no cuenta: 0 medido');
});

test('con datos: por defecto, los activos por severidad y antigüedad', async () => {
  const html = await renderPage('/incidents', 200);
  assert.deepEqual(rowIds(html), ['1', '3', '2', '4'], 'Crítica; Alta del 29 antes que Alta del 30; Media');
});

test('?status=all: todos, más grave primero y, a igual severidad, el más antiguo primero', async () => {
  const html = await renderPage('/incidents?status=all', 200);
  assert.deepEqual(rowIds(html), ['6', '1', '3', '2', '4', '5']);
  assert.match(html, /<th[^>]*data-column="severity"[^>]*aria-sort="descending"/);
});

test('con datos: cada fila lleva fecha, antigüedad, conductor, ruta y responsable con su nombre (U31, U14)', async () => {
  const html = await renderPage('/incidents?status=all', 200);
  for (const column of ['reportedAt', 'date', 'driver', 'route', 'responsible']) {
    assert.match(html, new RegExp(`<th[^>]*data-column="${column}"`), column);
  }
  assert.match(html, /Ana Rojas/);
  assert.match(html, /Conductor sin nombre \(jose\.quispe@cobox\.test\)/);
  assert.match(html, /Centro - Miraflores/);
  assert.match(html, /Lucía Paredes/);
  assert.match(html, /Sin responsable/);
  assert.match(html, /<time dateTime="2026-11-29T14:00:00Z"/);
  assert.doesNotMatch(html, /Usuario #|Conductor #|\b10000000\.\.\./);
});

test('glosario: "Incidente", severidad en femenino y "En curso" (U38, U31)', async () => {
  const html = await renderPage('/incidents?status=all', 200);
  assert.doesNotMatch(html, /[Ii]ncidencia|>Crítico<|>Alto<|>Medio<|>Bajo<|En Progreso/);
  assert.match(html, /<h1[^>]*>Incidentes<\/h1>/);
  assert.match(html, /Reportar incidente/);
  assert.match(html, /En curso/);
});

test('?incidentId=: el panel se titula con el tipo y enlaza la alerta y la evidencia (U12)', async () => {
  const html = await renderPage(`/incidents?incidentId=${INCIDENT_1}`, 200);
  assert.match(html, new RegExp(`<tr[^>]*data-row-id="${INCIDENT_1}"[^>]*aria-selected="true"`));
  const title = html.match(/<h2 id="[^"]+" class="text-lg[^"]*">([^<]+)<\/h2>/)?.[1];
  assert.ok(title, 'el panel lateral tiene título');
  assert.match(title, /no coinciden con los registrados en el dispositivo/);
  assert.doesNotMatch(title, /[0-9a-f]{8}-[0-9a-f]{4}/);
  assert.match(html, /href="\/smartvision\?alertId=a0000000-0000-4000-8000-000000000001"/);
  assert.match(html, /href="\/evidence-analyses\?evidenceId=e0000000-0000-4000-8000-000000000001"/);
  assert.match(html, /XYZ-987/);
  assert.match(html, /Av\. Larco 1150/);
  const dialog = html.slice(html.indexOf('role="dialog"'));
  assert.ok(dialog.indexOf(INCIDENT_1) > dialog.indexOf('Detalles técnicos'), 'el UUID solo en Detalles técnicos');
});

test('?incidentId= de un reporte del conductor: dice qué no trae y qué parte no se pudo leer', async () => {
  const html = await renderPage(`/incidents?incidentId=${INCIDENT_2}`, 200);
  assert.match(html, /Accidente/);
  assert.match(html, /sin alerta ni evidencia vinculadas/);
  assert.match(html, /Parte del detalle no está disponible/);
});

// attention-dashboard W2, tarea 27 — los destinos de K2 y K3 en la URL.

test('?responsible=none: solo los activos sin responsable, con el filtro visible y quitable', async () => {
  const html = await renderPage('/incidents?responsible=none', 200);
  assert.deepEqual(rowIds(html), ['2', '4']);
  assert.match(html, /<button[^>]*data-filter="responsible"[^>]*aria-pressed="true"[^>]*>[\s\S]*?Sin responsable/);
});

test('sin ?responsible: la lista y la barra de filtros no cambian', async () => {
  const html = await renderPage('/incidents', 200);
  assert.deepEqual(rowIds(html), ['1', '3', '2', '4']);
  assert.doesNotMatch(html, /data-filter="responsible"/);
});

test('destino de K3: activos sin responsable, más grave primero', async () => {
  const html = await renderPage('/incidents?status=OPEN,IN_PROGRESS,ESCALATED&responsible=none&sort=severity:desc,reportedAt:asc', 200);
  assert.deepEqual(rowIds(html), ['2', '4']);
  assert.match(html, /<option value="active" selected="">Activos<\/option>/);
});

test('destino de K2: activos críticos y altos, el más antiguo primero', async () => {
  const html = await renderPage('/incidents?status=OPEN,IN_PROGRESS,ESCALATED&severity=CRITICAL,HIGH&sort=reportedAt:asc', 200);
  assert.deepEqual(rowIds(html), ['3', '1', '2']);
});
