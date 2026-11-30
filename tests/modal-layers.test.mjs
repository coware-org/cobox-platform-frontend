import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

const { DashboardDetailsPanel } = await vite.ssrLoadModule('/src/features/dashboard/components/DashboardDetailsPanel.tsx');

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
  const html = renderToStaticMarkup(createElement(DashboardDetailsPanel, { title: 'Ruta 7', onClose: () => {} }, 'contenido'));
  assert.match(html, /<aside[^>]*tabindex="-1"/);
});
