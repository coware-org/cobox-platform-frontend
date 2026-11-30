import assert from 'node:assert/strict';
import { test } from 'node:test';
import fixture from './fixtures/vehicles.json' with { type: 'json' };
import { renderPage } from './helpers/pages/vehicles.mjs';


const rows = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map(([, id]) => id);

for (const state of ['loading', 'offline', 503]) {
  test(`Vehículos (${state}): los KPI sin datos no muestran ceros`, async () => {
    const html = await renderPage('', state);
    assert.doesNotMatch(html, />0<|No hay vehículos/);
    assert.equal([...html.matchAll(/data-state="not_measured"/g)].length, 5);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Vehículos: un cero real se distingue de una capacidad operativa incompleta', async () => {
  const empty = await renderPage('', 200, { '/api/v1/vehicles': [] });
  assert.match(empty, /Sin vehículos registrados/);
  assert.match(empty, /data-kpi="operational-capacity" data-state="value"/);
  assert.match(empty, />0 kg</);

  const partial = await renderPage('', 200, {
    '/api/v1/vehicles': [...fixture.vehicles, { id: 14, plateNumber: 'ABC-001', vehicleStatus: 'OPERATIONAL' }],
  });
  assert.match(partial, /data-kpi="operational-capacity" data-state="not_measured"/);
  assert.match(partial, /Falta registrar la capacidad/);
});

test('Vehículos: la URL restaura búsqueda, estado, orden, página y detalle', async () => {
  assert.deepEqual(rows(await renderPage('?q=hiace&status=OPERATIONAL')), ['10']);
  assert.deepEqual(rows(await renderPage('?sort=plate:asc&page=2&size=2')), ['10', '13']);
  const html = await renderPage('?vehicleId=10');
  assert.match(html, /href="\/vehicles\?vehicleId=10"[^>]*>DMW-219<\/a>/);
  assert.match(html, /Vehículo 13 \(sin placa\)/);
  const drawer = html.slice(html.indexOf('role="dialog"'));
  assert.match(drawer, /<h2[^>]*>DMW-219<\/h2>/);
  assert.match(drawer, /Toyota Hiace/);
  assert.match(drawer, /href="\/maintenance\?maintenanceOrderId=34"/);
  assert.match(drawer, /Diego Paz/);
  assert.match(drawer, />Cambiar estado</);
  assert.doesNotMatch(await renderPage('?vehicleId=10%2Froutes'), /role="dialog"/);
});

test('Vehículos: salud degradada informa el fallo y evita un vacío de historial', async () => {
  const html = await renderPage('?vehicleId=10', 200, {
    '/api/v1/desktop/vehicles/10/health': {
      ...fixture.health,
      maintenanceHistory: [],
      degradedSections: [{ section: 'maintenanceHistory', reason: 'MAINTENANCE_UNAVAILABLE' }],
    },
  });
  assert.match(html, /No disponible/);
  assert.doesNotMatch(html, /Sin historial registrado|MAINTENANCE_UNAVAILABLE/);
});
