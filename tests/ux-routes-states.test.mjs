import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderPage } from './helpers/pages/routes.mjs';


const cards = (html) => [...html.matchAll(/data-route-id="([^"]+)"/g)].map(([, id]) => id);
const card = (html, id) => {
  const start = html.indexOf(`data-route-id="${id}"`);
  const next = html.indexOf('data-route-id="', start + 1);
  return html.slice(start, next === -1 ? undefined : next);
};
const drawerOf = (html) => html.slice(html.indexOf('role="dialog"'));

for (const state of ['loading', 'offline', 503]) {
  test(`Rutas (${state}): sin datos no se dice "No hay rutas"`, async () => {
    const html = await renderPage('', state);
    assert.deepEqual(cards(html), []);
    assert.doesNotMatch(html, /No hay rutas|Sin rutas registradas/);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Rutas: el estado sale del mapa único, sin "CANCELLED" crudo (U16, U27)', async () => {
  const html = await renderPage();
  assert.deepEqual(cards(html), ['4', '20', '7', '2']);
  assert.match(html, /<h1[^>]*>Rutas<\/h1>/);
  assert.match(card(html, '7'), /data-status="CANCELLED"[^>]*>[\s\S]*?Cancelada/);
  assert.match(card(html, '4'), /En curso/);
  assert.doesNotMatch(html, />\s*CANCELLED\s*</);
  assert.match(card(html, '4'), /Miguel Rojas/);
  assert.match(card(html, '4'), /BTS-641/);
  assert.doesNotMatch(html, /Gestion de rutas/);
});

test('Rutas: la URL restaura búsqueda, estado, conductor y vehículo', async () => {
  assert.deepEqual(cards(await renderPage('?status=CANCELLED')), ['7']);
  assert.deepEqual(cards(await renderPage('?q=rimac')), ['20']);
  assert.deepEqual(cards(await renderPage('?q=miguel')), ['4', '2']);
  assert.deepEqual(cards(await renderPage('?driver=9&status=COMPLETED')), ['2']);
  assert.deepEqual(cards(await renderPage('?vehicle=14')), ['4', '2']);
  assert.match(await renderPage('?q=zzz'), /Limpiar filtros/);
});

test('Rutas: ?routeId= abre el detalle en el panel lateral, con sus órdenes enlazadas', async () => {
  const html = await renderPage('?routeId=20');
  assert.ok(html.includes('role="dialog"'));
  const drawer = drawerOf(html);
  assert.match(drawer, /<h2[^>]*>Mañana Rímac<\/h2>/);
  assert.match(drawer, /Ruta 20/);
  assert.match(drawer, /Planificada/);
  assert.match(drawer, /1 dic 2026, 05:00/);
  assert.match(drawer, /Salir por la Vía de Evitamiento/);
  assert.match(drawer, /href="\/orders\?orderId=61"[^>]*>Av\. Perú 1200<\/a>/);
  assert.match(drawer, /0\/2 órdenes entregadas/);
  assert.doesNotMatch(drawer, /Marcar entregada/);
  assert.match(drawer, /<button[^>]*>(?:<svg[\s\S]*?<\/svg>)?Iniciar ruta<\/button>/);
  assert.doesNotMatch(drawer, /<button[^>]*disabled=""[^>]*>(?:<svg[\s\S]*?<\/svg>)?Iniciar ruta/);
});

test('Rutas: una ruta cancelada muestra cuándo y por qué, sin acciones de entrega', async () => {
  const drawer = drawerOf(await renderPage('?routeId=7'));
  assert.match(drawer, /Cancelada/);
  assert.match(drawer, /29 nov 2026, 07:30/);
  assert.match(drawer, /El vehículo entró al taller/);
  assert.doesNotMatch(drawer, /Marcar entregada/);

  const running = drawerOf(await renderPage('?routeId=4'));
  assert.match(running, /href="\/drivers\?driverId=9"[^>]*>Miguel Rojas<\/a>/);
  assert.match(running, /href="\/vehicles\?vehicleId=14"[^>]*>BTS-641<\/a>/);
  assert.match(running, /Marcar entregada/);
  assert.doesNotMatch(running, /Cancelación/);
});

test('Rutas: un routeId inválido no abre nada y uno inexistente lo dice', async () => {
  assert.doesNotMatch(await renderPage('?routeId=4%2Forders'), /role="dialog"/);
  assert.match(drawerOf(await renderPage('?routeId=99')), /Ruta no encontrada/);
});
