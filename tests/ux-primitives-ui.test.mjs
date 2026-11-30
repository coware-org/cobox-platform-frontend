import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

// R14.4 — SSR de cada primitiva de ux-foundations en cada estado que admite.

const { StatusBadge } = await vite.ssrLoadModule('/src/components/ui/status-badge.tsx');
const { PageHeader } = await vite.ssrLoadModule('/src/components/ui/page-header.tsx');
const { KpiCard, KpiGrid } = await vite.ssrLoadModule('/src/components/ui/kpi-card.tsx');
const { MemoryRouter } = await import('react-router-dom');
const { Truck } = await import('lucide-react');
const { EmptyState } = await vite.ssrLoadModule('/src/components/ui/empty-state.tsx');
const common = await vite.ssrLoadModule('/src/components/common/index.ts');
const { statusOrder, STATUS_DOMAINS } = await vite.ssrLoadModule('/src/lib/domain/statuses.ts');

const render = (component, props, ...children) => renderToStaticMarkup(createElement(component, props, ...children));
const routed = (element) => renderToStaticMarkup(createElement(MemoryRouter, null, element));
const count = (html, pattern) => html.match(new RegExp(pattern, 'g'))?.length ?? 0;

/** R1.5: las primitivas solo usan tokens, ni hex ni paleta cruda de Tailwind. */
const PRIMITIVE_FILES = [
  'src/components/ui/tone.ts',
  'src/components/ui/status-badge.tsx',
  'src/components/ui/page-header.tsx',
  'src/components/ui/kpi-card.tsx',
  'src/components/ui/empty-state.tsx',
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

const kpi = (props) => render(KpiCard, { id: 'open-incidents', title: 'Incidentes abiertos', icon: Truck, ...props });
const measured = (value) => ({ kind: 'value', value });

test('KpiCard con valor: cifra formateada, detalle y tono por umbral (R6.2)', () => {
  const html = kpi({
    value: measured(1450),
    detail: 'más antiguo: 3 d',
    tone: (n) => (n > 10 ? 'critical' : 'ok'),
    delta: { value: 3, label: 'desde ayer', good: 'down' },
  });
  assert.match(html, /data-kpi="open-incidents"/);
  assert.match(html, /data-state="value"/);
  assert.match(html, />1,450</);
  assert.match(html, /más antiguo: 3 d/);
  assert.match(html, /border-l-status-critical-fill/);
  assert.match(html, /text-status-critical-fg/, 'icono del tono y delta malo');
  assert.match(html, /\+3 desde ayer/);
  assert.match(html, /class="line-clamp-2[^"]*" title="Incidentes abiertos"/);
  assert.doesNotMatch(html, /truncate/);
});

test('KpiCard no medido: "—", "No disponible" y el motivo, nunca 0 (R5.3)', () => {
  const reason = 'maintenance-service no responde (HTTP 503)';
  const html = kpi({ value: { kind: 'not_measured', reason }, tone: 'ok', detail: 'Trabajos abiertos' });
  assert.match(html, /data-state="not_measured"/);
  assert.match(html, />—</);
  assert.match(html, /No disponible/);
  assert.match(html, new RegExp(`title="${reason.replace(/[()]/g, '\\$&')}"`));
  assert.match(html, /border-dashed/);
  assert.doesNotMatch(html, />0<|Trabajos abiertos|border-l-status/);
});

test('KpiCard no aplica: "No aplica" y el motivo', () => {
  const html = kpi({ value: { kind: 'not_applicable', reason: 'La ruta no tiene paradas.' } });
  assert.match(html, /data-state="not_applicable"/);
  assert.match(html, /No aplica/);
  assert.match(html, /La ruta no tiene paradas\./);
  assert.doesNotMatch(html, />0<|No disponible/);
});

test('KpiCard cargando: skeleton con aria-busy, sin cifra', () => {
  const html = kpi({ value: 'loading' });
  assert.match(html, /data-state="loading"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /animate-pulse/);
  assert.doesNotMatch(html, />0<|—|No disponible/);
});

test('KpiCard 0 en tono ok: "0" y "Nada pendiente" con check', () => {
  const html = kpi({ value: measured(0), tone: (n) => (n === 0 ? 'ok' : 'warning') });
  assert.match(html, />0</);
  assert.match(html, /Nada pendiente/);
  assert.match(html, /text-status-ok-fg/);
  const plainZero = kpi({ value: measured(0) });
  assert.match(plainZero, />0</);
  assert.doesNotMatch(plainZero, /Nada pendiente/);
});

test('KpiCard con href: toda la tarjeta es un enlace con su contenido como nombre', () => {
  const html = routed(createElement(KpiCard, { id: 'alerts', title: 'Alertas abiertas', value: measured(4), href: '/smartvision?status=OPEN' }));
  assert.match(html, /^<a [^>]*data-kpi="alerts"/);
  assert.match(html, /^<a [^>]*href="\/smartvision\?status=OPEN"/);
  assert.match(html, /focus-visible:outline-focus/);
  assert.equal(count(html, '<a '), 1);
  assert.match(html, /Alertas abiertas[\s\S]*>4</);
});

test('KpiGrid: auto-fit con ancho mínimo', () => {
  const html = render(KpiGrid, { minItemWidth: '12rem' }, kpi({ value: measured(1) }));
  assert.match(html, /grid-cols-\[repeat\(auto-fit,minmax\(min\(var\(--kpi-min\),100%\),1fr\)\)\]/);
  assert.match(html, /style="--kpi-min:12rem"/);
});

test('EmptyState: cuatro variantes con su texto por defecto (R6.3)', () => {
  const clear = render(EmptyState, { variant: 'clear' });
  assert.match(clear, /data-empty="clear"/);
  assert.match(clear, /Nada pendiente/);
  assert.match(clear, /text-status-ok-fg/);

  const noData = render(EmptyState, { variant: 'no-data' });
  assert.match(noData, /Sin datos aún/);

  const filtered = render(EmptyState, { variant: 'filtered', action: { onClick: () => {} } });
  assert.match(filtered, /Ningún resultado con estos filtros/);
  assert.match(filtered, /<button type="button"[^>]*>Limpiar filtros<\/button>/);

  const unavailable = render(EmptyState, { variant: 'unavailable', reason: 'Sin conexión: no se pudo consultar.', action: { onClick: () => {} } });
  assert.match(unavailable, /No disponible/);
  assert.match(unavailable, /Sin conexión: no se pudo consultar\./);
  assert.match(unavailable, /Reintentar<\/button>/);
  assert.match(unavailable, /border-dashed/);

  for (const html of [clear, noData, filtered, unavailable]) assert.doesNotMatch(html, />0<|No hay/);
});

test('EmptyState: textos propios, motivo solo en unavailable y acción solo si hace algo', () => {
  const custom = render(EmptyState, { variant: 'no-data', title: 'Sin reportes aún', description: 'El semanal aparece cada lunes.', reason: 'x' });
  assert.match(custom, /Sin reportes aún/);
  assert.match(custom, /El semanal aparece cada lunes\./);
  assert.doesNotMatch(custom, />x</);
  assert.doesNotMatch(render(EmptyState, { variant: 'filtered' }), /<button/);
  assert.doesNotMatch(render(EmptyState, { variant: 'clear', action: { label: 'Ver' } }), /<button|<a /);

  const link = routed(createElement(EmptyState, { variant: 'clear', action: { label: 'Ver todas', href: '/smartvision' } }));
  assert.match(link, /<a [^>]*href="\/smartvision"[^>]*>Ver todas<\/a>/);
});

test('EmptyState compacto: una línea para widgets', () => {
  const html = render(EmptyState, { variant: 'unavailable', compact: true, reason: 'HTTP 503', action: { onClick: () => {} } });
  assert.match(html, /^<div data-empty="unavailable" class="flex flex-wrap/);
  assert.match(html, /HTTP 503/);
  assert.match(html, /Reintentar/);
});

test('common/EmptyState sigue aceptando solo título y descripción, como "sin datos"', () => {
  const html = render(common.EmptyState, { title: 'No hay reportes', description: 'Genera uno.' });
  assert.match(html, /data-empty="no-data"/);
  assert.match(html, /No hay reportes/);
  assert.match(html, /Genera uno\./);
  assert.match(render(common.EmptyState, { variant: 'filtered' }), /data-empty="filtered"/);
});
