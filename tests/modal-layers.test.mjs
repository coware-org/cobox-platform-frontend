import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

const { Drawer } = await vite.ssrLoadModule('/src/components/ui/drawer.tsx');

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

test('toda capa modal (velo a pantalla completa) se cierra con Escape y devuelve el foco', () => {
  const overlays = sources('src').filter((path) => readFileSync(path, 'utf8').includes('fixed inset-0'));
  // Los paneles copiados se van borrando al migrar cada pantalla (ux-foundations R8): quedan, como
  // mínimo, las dos primitivas que los sustituyen.
  for (const primitive of ['src/components/ui/dialog.tsx', 'src/components/ui/drawer.tsx']) {
    assert.ok(overlays.includes(primitive), `el escaneo encuentra ${primitive}`);
  }
  const missing = overlays.filter((path) => !readFileSync(path, 'utf8').includes('useDismissableLayer('));
  assert.deepEqual(missing, []);
});

test('el panel lateral puede recibir el foco al abrirse', () => {
  // El panel copiado del dashboard pasó a la primitiva `Drawer` (ux-foundations PR 11).
  const html = renderToStaticMarkup(createElement(Drawer, { open: true, title: 'Ruta 7', onClose: () => {} }, 'contenido'));
  assert.match(html, /<div[^>]*tabindex="-1"[^>]*role="dialog"/);
});
