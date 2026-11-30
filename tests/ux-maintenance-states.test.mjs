import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import fixture from './fixtures/maintenance.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 8, tarea 38 (R5.5, R14.4): la página de Mantenimiento sin red, cargando, con un
// 503 y con datos, contra la red simulada (el adaptador de axios), antes de migrarla. Solo
// primitivas: las llamadas al backend y el modelo de la OT no cambian (eso es el paso 5).

const { MaintenancePage } = await vite.ssrLoadModule('/src/features/maintenance/pages/MaintenancePage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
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
  const plan = url.match(/^\/api\/v1\/maintenance-schedules\/(\d+)$/);
  if (plan) {
    const found = fixture.schedules.find((item) => item.id === Number(plan[1]));
    return found ? ok(config, found) : failure(config, 404, `Maintenance schedule ${plan[1]} not found`);
  }
  if (url === '/api/v1/maintenance-orders') return ok(config, fixture.orders);
  if (url === '/api/v1/vehicles') return ok(config, fixture.vehicles);
  if (url === '/api/v1/users') return ok(config, fixture.users);
  throw new Error(`Petición inesperada en el test: ${url}`);
};

async function prefetch(client, path) {
  const params = new URL(path, 'http://x').searchParams;
  const orderId = Number(params.get('maintenanceOrderId'));
  const planId = Number(params.get('planId'));
  await client.prefetchQuery({ queryKey: ['maintenance-orders'], queryFn: () => maintenanceService.getMaintenanceOrders() });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.vehicles, queryFn: vehiclesService.getVehicles });
  await client.prefetchQuery({ queryKey: ENTITY_QUERY_KEYS.users, queryFn: usersDirectoryService.getUsers });
  if (orderId) {
    await client.prefetchQuery({ queryKey: ['maintenance-orders', orderId], queryFn: () => maintenanceService.getMaintenanceOrderById(orderId) });
  }
  if (planId) {
    await client.prefetchQuery({ queryKey: ['maintenance-schedules', planId], queryFn: () => maintenanceService.getMaintenanceScheduleById(planId) });
  }
}

/** `status`: 200, 503, 'offline' o 'loading' (la primera carga, todavía sin respuesta). */
async function renderPage(path, status) {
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

const KPIS = ['total', 'open', 'scheduled', 'in-progress', 'closed'];
const kpiValue = (html, id) => html.match(new RegExp(`data-kpi="${id}"[\\s\\S]*?text-3xl[^>]*>([^<]+)<`))?.[1];
const rowIds = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map((match) => match[1]);
const drawerOf = (html) => html.slice(html.indexOf('role="dialog"'));
const ZERO_OR_NONE = />0<|No hay /;
const JARGON = /VITE_API_URL|gateway|backend|\/api\/v1|token|maintenance-service/i;

test('sin red: ningún "0" ni "No hay…"; "Sin conexión" con Reintentar', async () => {
  const html = await renderPage('/maintenance', 'offline');
  assert.doesNotMatch(html, ZERO_OR_NONE);
  assert.match(html, /Sin conexión/);
  assert.match(html, /Reintentar/);
  for (const id of KPIS) assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
});

test('cargando: los KPI no pintan 0 mientras llega la respuesta (U02)', async () => {
  const html = await renderPage('/maintenance', 'loading');
  assert.doesNotMatch(html, ZERO_OR_NONE);
  for (const id of KPIS) assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
});

test('con un 503: Reintentar y un aviso que habla al gestor, sin jerga', async () => {
  const html = await renderPage('/maintenance', 503);
  assert.match(html, /Reintentar/);
  assert.doesNotMatch(html, JARGON);
});

test('con un 503: los KPI dicen "No disponible", no 0', async () => {
  const html = await renderPage('/maintenance', 503);
  assert.doesNotMatch(html, ZERO_OR_NONE);
  for (const id of KPIS) assert.match(html, new RegExp(`data-kpi="${id}" data-state="not_measured"`), id);
});

test('con datos: los KPI coinciden con el fixture y enlazan a la lista filtrada', async () => {
  const html = await renderPage('/maintenance', 200);
  assert.equal(kpiValue(html, 'total'), '6');
  assert.equal(kpiValue(html, 'open'), '2');
  assert.equal(kpiValue(html, 'scheduled'), '1');
  assert.equal(kpiValue(html, 'in-progress'), '1');
  assert.equal(kpiValue(html, 'closed'), '2', 'completadas o canceladas');
  assert.match(html, /href="\/maintenance\?status=IN_PROGRESS"/);
});

test('con datos: lo pendiente primero (abierta, programada, en curso) y, a igual estado, la más urgente', async () => {
  const html = await renderPage('/maintenance', 200);
  assert.deepEqual(rowIds(html), ['6', '2', '3', '1', '4', '5']);
  assert.match(html, /<th[^>]*data-column="status"[^>]*aria-sort="descending"/);
});

test('estado, prioridad y tipo traducidos con StatusBadge, nunca el código ni "En progreso" (U16)', async () => {
  const html = await renderPage('/maintenance', 200);
  assert.match(html, /data-status="IN_PROGRESS"[^>]*>[\s\S]*?En curso</);
  assert.match(html, /data-status="CRITICAL"[^>]*>[\s\S]*?Crítica</);
  assert.match(html, /data-status="CORRECTIVE"[^>]*>[\s\S]*?Correctivo</);
  assert.doesNotMatch(html, /En progreso|Critica\b|>(?:OPEN|IN_PROGRESS|CORRECTIVE|HIGH)</);
});

test('el costo con su moneda en formato es-PE: "S/ 1,450.00", nunca "1450 PEN" (U17)', async () => {
  const html = await renderPage('/maintenance', 200);
  assert.match(html, /S\/\s1,450\.00/);
  assert.match(html, /S\/\s320\.50/);
  assert.doesNotMatch(html, /\d PEN\b/);
});

test('el vehículo con su placa y el técnico con su nombre, nunca "#n" (U13, U14)', async () => {
  const html = await renderPage('/maintenance', 200);
  assert.match(html, />DMW-219</);
  assert.match(html, />Lucía Paredes</);
  assert.match(html, /Vehículo 999 \(sin placa\)/, 'un vehículo que fleet no conoce lo dice');
  assert.doesNotMatch(html, /Vehiculo #|>[^<]*#\d/);
});

test('el estado de la lista vive en la URL: ?status=OPEN', async () => {
  const html = await renderPage('/maintenance?status=OPEN', 200);
  assert.deepEqual(rowIds(html), ['6', '2']);
  assert.match(html, /<option value="OPEN" selected="">Abiertas<\/option>/);
});

test('?maintenanceOrderId= marca la fila y abre el panel con un título humano (R8.2, R10)', async () => {
  const html = await renderPage('/maintenance?maintenanceOrderId=1', 200);
  assert.match(html, /<tr[^>]*data-row-id="1"[^>]*aria-selected="true"/);
  const title = html.match(/<h2 id="[^"]+" class="text-lg[^"]*">([^<]+)<\/h2>/)?.[1];
  assert.equal(title, 'OT 1 · DMW-219');
  const drawer = drawerOf(html);
  assert.match(drawer, /aria-modal="true"/);
  assert.match(drawer, /Lucía Paredes/);
  assert.match(drawer, /S\/\s1,450\.00/);
  assert.match(drawer, /120,500\skm/);
});

test('el panel de una OT en curso conserva sus acciones', async () => {
  const drawer = drawerOf(await renderPage('/maintenance?maintenanceOrderId=1', 200));
  for (const action of ['Registrar trabajo', 'Solicitar repuesto', 'Recibir repuesto', 'Registrar costo', 'Completar', 'Cancelar OT']) {
    assert.match(drawer, new RegExp(`>${action}<`), action);
  }
  assert.match(drawer, /Revisar discos de freno/);
  assert.match(drawer, /Disco de freno × 1/);
  assert.match(drawer, /Para completar no puede quedar nada pendiente: hay 1 trabajo pendiente y 1 repuesto sin recibir\./);
});

test('un enlace de OT inválido o sin conexión no deja el Drawer cargando', async () => {
  const invalid = drawerOf(await renderPage('/maintenance?maintenanceOrderId=abc', 200));
  assert.match(invalid, /Esta OT no existe/);
  const offline = drawerOf(await renderPage('/maintenance?maintenanceOrderId=1', 'offline'));
  assert.match(offline, /No se pudo abrir esta OT/);
  assert.doesNotMatch(offline, /aria-busy="true"/);
});

test('planes de mantenimiento: la pestaña y el plan consultado viven en la URL (R10)', async () => {
  const html = await renderPage('/maintenance?tab=plans&planId=1', 200);
  assert.match(html, /aria-selected="true"[^>]*>Planes de mantenimiento</);
  assert.match(html, /Cambio de aceite/);
  assert.match(html, /10,000\skm o 180 días, lo que ocurra primero/);
  assert.match(html, /data-status="ACTIVE"[^>]*>[\s\S]*?Activo</);
  assert.match(html, />DMW-219</);
  assert.doesNotMatch(html, /Programaci[oó]n|Vehiculo #|backend/);
});

test('planes de mantenimiento: un número que no existe lo dice, en español y sin Reintentar', async () => {
  const html = await renderPage('/maintenance?tab=plans&planId=9', 200);
  assert.match(html, /No existe el plan 9/);
  assert.match(html, /Revisa el número o crea un plan nuevo/);
  assert.doesNotMatch(html, /not found|Reintentar/);
  assert.match(html, /Crear plan/);
});

test('planes de mantenimiento: sin red o con un 503 se puede reintentar', async () => {
  const url = '/maintenance?tab=plans&planId=1';
  const offline = await renderPage(url, 'offline');
  assert.match(offline, /Sin conexión/);
  assert.match(offline, /Reintentar/);
  const unavailable = await renderPage(url, 503);
  assert.match(unavailable, /No pudimos cargar el plan/);
  assert.match(unavailable, /Reintentar/);
  assert.doesNotMatch(unavailable, JARGON);
});

// attention-dashboard W2, tarea 28: el destino de K5 en la URL.

test('destino de K5: OT sin cerrar de prioridad crítica o alta, la más urgente y la más antigua primero', async () => {
  const html = await renderPage('/maintenance?status=OPEN,SCHEDULED,IN_PROGRESS&priority=CRITICAL,HIGH&sort=priority:desc,createdAt:asc', 200);
  assert.deepEqual(rowIds(html), ['1', '6']);
  assert.match(html, /<option value="pending" selected="">Sin cerrar<\/option>/);
  assert.match(html, /<option value="urgent" selected="">Crítica o alta<\/option>/);
  assert.match(html, /<th[^>]*data-column="priority"[^>]*aria-sort="descending"/);
});

test('sin los parámetros nuevos, los filtros no ofrecen los grupos del dashboard', async () => {
  const html = await renderPage('/maintenance', 200);
  assert.doesNotMatch(html, /value="pending"|value="urgent"/);
});
