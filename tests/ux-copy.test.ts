import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { MIGRATED_FILES, checkFiles, findCopyIssues } from '../scripts/check-copy.mjs';

type Issue = { file: string; line: number; word: string; text: string };
const words = (source: string, file = 'x.tsx') =>
  (findCopyIssues(source, file) as Issue[]).map((issue) => `${issue.line}:${issue.word}`);

test('marca las palabras sin tilde de los literales y del texto JSX (R3.5, 05 §5.3)', () => {
  assert.deepEqual(words("const title = 'Vehiculo';"), ['1:Vehiculo']);
  assert.deepEqual(words('const a = "Cerrar sesion";'), ['1:sesion']);
  assert.deepEqual(words('const a = `Ordenes de ${count} dias`;'), ['1:Ordenes', '1:dias']);
  assert.deepEqual(words('return (\n  <p>\n    Ultima actualizacion\n  </p>\n);'), ['3:Ultima']);
  assert.deepEqual(words('<Field label="Tecnico ID" />'), ['1:Tecnico']);
});

test('no marca identificadores, comentarios, rutas de módulo ni texto con tilde', () => {
  assert.deepEqual(words('const vehiculo = 1; const vehiculoId = vehiculo + 1;'), []);
  assert.deepEqual(words('// el vehiculo de la ruta\n/* analisis */ const x = 1;'), []);
  assert.deepEqual(words("import { a } from './analisis/vehiculos.ts';\nconst m = await import('./gestion.ts');"), []);
  assert.deepEqual(words("const a = 'Vehículo'; const b = 'Órdenes'; const c = 'Análisis';"), []);
  assert.deepEqual(words('const a = `Hola ${vehiculo.placa}`;'), []);
  assert.deepEqual(words("const a = { vehiculo_id: 'x', 'vehiculoId': 1 };"), []);
});

test('un regex con comillas no descoloca la lectura ni las líneas', () => {
  assert.deepEqual(words("const s = t.replace(/'/g, '');\nconst u = 'Gestion';"), ['2:Gestion']);
  assert.deepEqual(words('const half = a / 2; const b = c / 3;\nconst label = "Configuracion";'), ['2:Configuracion']);
});

test('// copy-ok silencia un falso positivo en su línea', () => {
  assert.deepEqual(words("const code = 'analisis'; // copy-ok: valor de la API"), []);
});

test('con el cierre se revisa todo src/, que no tiene avisos (R3.5)', () => {
  assert.ok(Array.isArray(MIGRATED_FILES));
  // Antes fuera de la lista: el diálogo de asignación de rutas y la página de registro de conductor.
  assert.ok(MIGRATED_FILES.includes('src/features/routes/components/RouteAssignmentDialog.tsx'));
  assert.ok(MIGRATED_FILES.includes('src/features/drivers/pages/DriverRegistrationPage.tsx'));
  assert.ok(MIGRATED_FILES.every((file) => !file.endsWith('.d.ts')));
  for (const file of MIGRATED_FILES) {
    assert.match(file, /^src\/.+\.tsx?$/);
    assert.ok(existsSync(fileURLToPath(new URL(`../${file}`, import.meta.url))), `${file} existe`);
  }
  assert.equal(new Set(MIGRATED_FILES).size, MIGRATED_FILES.length, 'sin duplicados');
  assert.deepEqual(checkFiles(MIGRATED_FILES), []);
});

test('el script termina en 0 sin avisos y en 1 con un archivo con avisos', () => {
  const script = fileURLToPath(new URL('../scripts/check-copy.mjs', import.meta.url));
  const ok = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  const fixture = fileURLToPath(new URL('./ux-copy.test.ts', import.meta.url));
  const bad = spawnSync(process.execPath, [script, fixture], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /ux-copy\.test\.ts:\d+/);
});

test('las flechas y las comparaciones no se confunden con texto JSX', () => {
  assert.deepEqual(words('const f = (d: number) => dias < d;\nconst g = dias >= 3 && x < 2;'), []);
});

test('las etiquetas de cierre y autocerradas no se leen como regex', () => {
  assert.deepEqual(words('<p>Hola</p> <span>Vehiculo</span>\n<Field value={x} /> <b>Gestion</b>'), ['1:Vehiculo', '2:Gestion']);
});

test('una barra en texto JSX sin cierre no se come el salto de línea', () => {
  assert.deepEqual(words('<p>\n  {done}/{total} ordenes\n</p>\nconst a = "Gestion";'), ['2:ordenes', '4:Gestion']);
});
