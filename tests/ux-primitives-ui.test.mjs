import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

// R14.4 — SSR de cada primitiva de ux-foundations en cada estado que admite.

const { StatusBadge } = await vite.ssrLoadModule('/src/components/ui/status-badge.tsx');
const { PageHeader } = await vite.ssrLoadModule('/src/components/ui/page-header.tsx');
const common = await vite.ssrLoadModule('/src/components/common/index.ts');
const { statusOrder, STATUS_DOMAINS } = await vite.ssrLoadModule('/src/lib/domain/statuses.ts');

const render = (component, props, ...children) => renderToStaticMarkup(createElement(component, props, ...children));
const count = (html, pattern) => html.match(new RegExp(pattern, 'g'))?.length ?? 0;

/** R1.5: las primitivas solo usan tokens, ni hex ni paleta cruda de Tailwind. */
const PRIMITIVE_FILES = [
  'src/components/ui/tone.ts',
  'src/components/ui/status-badge.tsx',
  'src/components/ui/page-header.tsx',
];
const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;

test('las primitivas no usan hex ni paleta cruda (R1.5)', () => {
  for (const file of PRIMITIVE_FILES) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const lines = source.split('\n').filter((line) => RAW_PALETTE.test(line));
    assert.deepEqual(lines, [], file);
  }
});

test('StatusBadge: etiqueta, tono e icono del mapa de estados (R2.5)', () => {
  const html = render(StatusBadge, { domain: 'incident.severity', value: 'CRITICAL' });
  assert.match(html, /data-status="CRITICAL"/);
  assert.match(html, /data-tone="critical"/);
  assert.match(html, />Crítica</);
  assert.match(html, /text-status-critical-fg/);
  assert.match(html, /bg-status-critical-bg/);
  assert.match(html, /border-status-critical-border/);
  assert.match(html, /<svg[^>]*aria-hidden="true"/);
  assert.doesNotMatch(html, /aria-label/);
});

test('StatusBadge: desconocido y null nunca salen vacíos ni revientan (R2.4)', () => {
  const unknown = render(StatusBadge, { domain: 'route.status', value: 'ARCHIVED' });
  assert.match(unknown, />Desconocido \(ARCHIVED\)</);
  assert.match(unknown, /data-tone="neutral"/);
  for (const value of [null, undefined, '']) {
    const missing = render(StatusBadge, { domain: 'alert.status', value });
    assert.match(missing, />Sin dato</);
    assert.match(missing, /data-tone="unavailable"/);
    assert.match(missing, /border-dashed/);
  }
});

test('StatusBadge: todos los valores de todos los dominios se pintan con texto e icono', () => {
  for (const domain of STATUS_DOMAINS) {
    for (const value of statusOrder(domain)) {
      const html = render(StatusBadge, { domain, value });
      assert.equal(count(html, '<svg'), 1, `${domain}.${value}`);
      assert.doesNotMatch(html, /Desconocido|Sin dato/, `${domain}.${value}`);
    }
  }
  const plain = render(StatusBadge, { domain: 'vehicle.status', value: 'OPERATIONAL', withIcon: false, size: 'sm' });
  assert.equal(count(plain, '<svg'), 0);
  assert.match(plain, />Operativo</);
});

test('StatusBadge: la descripción del estado va en title', () => {
  const html = render(StatusBadge, { domain: 'analysis.status', value: 'DEGRADED' });
  assert.match(html, /title="Validación incompleta: sin datos de recorrido de la ruta"/);
});

test('PageHeader: un solo h1 de un tamaño, descripción, meta y acciones (R6.1)', () => {
  const html = render(PageHeader, {
    title: 'Incidentes',
    description: 'Lo que pasó en ruta.',
    meta: 'Datos de hace 12 s',
    actions: createElement('button', { type: 'button' }, 'Nuevo incidente'),
  });
  assert.equal(count(html, '<h1'), 1);
  assert.match(html, /^<header/);
  assert.match(html, /<h1 class="text-2xl font-semibold text-text">Incidentes<\/h1>/);
  assert.match(html, /Lo que pasó en ruta\./);
  assert.match(html, /Datos de hace 12 s/);
  assert.match(html, /<button type="button">Nuevo incidente<\/button>/);

  const bare = render(PageHeader, { title: 'Reportes' });
  assert.doesNotMatch(bare, /<p|<button/);
});

test('common/PageHeader reexporta el de ui con la misma API', () => {
  assert.equal(common.PageHeader, PageHeader);
  const html = render(common.PageHeader, { title: 'Configuración', description: 'Preferencias de la cuenta.' });
  assert.match(html, /<h1[^>]*>Configuración<\/h1>/);
});
