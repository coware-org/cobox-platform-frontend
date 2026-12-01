import assert from 'node:assert/strict';
import { test } from 'node:test';
import fixture from './fixtures/maintenance.json' with { type: 'json' };
import { renderPage } from './helpers/pages/maintenance.mjs';

// ux-foundations PR 8, tarea 38 (R5.5, R14.4): la página de Mantenimiento sin red, cargando, con un
// 503 y con datos, contra la red simulada (el adaptador de axios), antes de migrarla. Solo
// primitivas: las llamadas al backend y el modelo de la OT no cambian (eso es el paso 5).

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

test('el panel de una OT en curso muestra los registros legados en solo lectura', async () => {
  const drawer = drawerOf(await renderPage('/maintenance?maintenanceOrderId=1', 200));
  for (const action of ['Registrar trabajo', 'Solicitar repuesto', 'Recibir repuesto', 'Registrar costo']) {
    assert.doesNotMatch(drawer, new RegExp('>' + action + '<'), action);
  }
  assert.match(drawer, /Completar/);
  assert.match(drawer, /Cancelar OT/);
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

test('planes de mantenimiento: planStatus filtra y se lee el próximo vencimiento', async () => {
  const html = await renderPage('/maintenance?tab=plans&planStatus=OVERDUE', 200);
  assert.match(html, /aria-selected="true"[^>]*>Planes de mantenimiento</);
  assert.match(html, /<option value="OVERDUE" selected="">Vencido<\/option>/);
  assert.deepEqual(rowIds(html), ['51']);
  assert.match(html, /Cambio de aceite/);
  assert.match(html, /120,000\skm · 850\sh/);
  assert.match(html, /nov/);
  assert.match(html, /data-status="OVERDUE"/);
  assert.match(html, />DMW-219</);
  assert.match(html, /Añadir a la OT abierta/);
  assert.doesNotMatch(html, /Revisar frenos|Número del plan|Crear OT|backend/);
});

test('los planes por vencer permiten crear una OT y los planes ligados abren la existente', async () => {
  const html = await renderPage('/maintenance?tab=plans&planStatus=due', 200);
  assert.deepEqual(rowIds(html), ['51', '52', '53']);
  assert.match(html, /Planes vencidos/);
  assert.match(html, /Planes por vencer/);
  assert.match(html, /Crear OT/);
  const inOrder = await renderPage('/maintenance?tab=plans&planStatus=IN_WORK_ORDER', 200);
  assert.deepEqual(rowIds(inOrder), ['54']);
  assert.match(inOrder, /Ver OT/);
  assert.doesNotMatch(inOrder, /Crear OT|Añadir a la OT abierta/);
});

test('planes de mantenimiento: vacío filtrado, caída y modo sin conexión', async () => {
  const url = '/maintenance?tab=plans&planStatus=NO_READING';
  const empty = await renderPage(url, 200);
  assert.match(empty, /Sin planes en este estado/);
  assert.doesNotMatch(empty, /Reintentar/);
  const offline = await renderPage(url, 'offline');
  assert.match(offline, /Sin conexión/);
  assert.match(offline, /Reintentar/);
  const unavailable = await renderPage(url, 503);
  assert.match(unavailable, /No pudimos cargar los planes/);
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
