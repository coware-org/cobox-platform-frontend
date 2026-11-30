import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderPage } from './helpers/pages/drivers.mjs';


const rows = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map(([, id]) => id);

for (const state of ['loading', 'offline', 503]) {
  test(`Conductores (${state}): la falta de datos no parece una lista vacía`, async () => {
    const html = await renderPage('', state);
    assert.doesNotMatch(html, /Sin conductores registrados|No hay conductores/);
    assert.deepEqual(rows(html), []);
    if (state !== 'loading') assert.match(html, /Reintentar/);
  });
}

test('Conductores: distingue la lista vacía de una búsqueda sin resultados', async () => {
  assert.match(await renderPage('', 200, { '/api/v1/drivers': [] }), /Sin conductores registrados/);
  const filtered = await renderPage('?q=xyz');
  assert.match(filtered, /Limpiar filtros/);
  assert.doesNotMatch(filtered, /Sin conductores registrados/);
});

test('Conductores: nombres humanos, búsqueda, paginación y rutas sin total', async () => {
  const html = await renderPage();
  assert.match(html, /href="\/drivers\?driverId=9"[^>]*>Miguel Rojas<\/a>/);
  assert.match(html, /miguel\.rojas@example\.test/);
  assert.match(html, />Luis Paz<\/a>/);
  assert.match(html, /Conductor sin nombre \(ana@example\.test\)/);
  assert.doesNotMatch(html, /Conductor #|auth0\||Luis Paredes/);
  assert.match(html, /Rutas asignadas/);
  assert.match(html, /—[\s\S]*?Sin total en esta lista/);
  assert.deepEqual(rows(await renderPage('?q=miguel+rojas')), ['9']);
  assert.deepEqual(rows(await renderPage('?sort=licence:desc&page=2&size=2')), ['11', '12']);
});

test('Conductores: el detalle directo conserva la consulta y la acción de asignar rutas', async () => {
  const html = await renderPage('?driverId=9');
  const drawer = html.slice(html.indexOf('role="dialog"'));
  assert.match(drawer, /<h2[^>]*>Miguel Rojas<\/h2>/);
  assert.match(drawer, /Licencia/);
  assert.match(drawer, /Lima Norte/);
  assert.match(drawer, /href="\/vehicles\?vehicleId=10"/);
  assert.match(drawer, /<button(?![^>]*\sdisabled="")[^>]*>Asignar ruta<\/button>/);
  assert.doesNotMatch(await renderPage('?driverId=9%2Froutes'), /role="dialog"/);
});

test('Conductores: si falla el directorio sigue disponible la lista de fleet', async () => {
  const html = await renderPage('', 200, { '/api/v1/users': 503 });
  assert.match(html, /Conductor sin nombre \(miguel\.rojas@example\.test\)/);
  assert.match(html, />Luis Paz<\/a>/);
});
