import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

// attention-dashboard R5, R6 — StatusBreakdown: barra segmentada y chips en cada estado de la matriz.

const { StatusBreakdown } = await vite.ssrLoadModule('/src/components/ui/status-breakdown.tsx');
const ui = await vite.ssrLoadModule('/src/components/ui/index.ts');
const { MemoryRouter } = await import('react-router-dom');

const measured = (value) => ({ kind: 'value', value });
const render = (props) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(StatusBreakdown, { id: 'B.incidents', domain: 'incident.severity', label: 'Incidentes abiertos por severidad', ...props }),
    ),
  );
const count = (html, pattern) => html.match(new RegExp(pattern, 'g'))?.length ?? 0;
/** `[data-status-count]` → `data-value`, en el orden del DOM. */
const chips = (html) =>
  [...html.matchAll(/data-status-count="([^"]*)"[^>]*data-value="([^"]*)"/g)].map(([, id, value]) => [id, value]);
const hasBar = (html) => /data-breakdown-bar=/.test(html);

test('StatusBreakdown se exporta desde ui', () => {
  assert.equal(ui.StatusBreakdown, StatusBreakdown);
});

test('0 en todo: todos los chips en 0 y en neutro, sin barra y "0 abiertos" con check', () => {
  const items = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((key) => ({ key, count: 0 }));
  const html = render({ items: measured(items), total: 0, totalLabel: 'abiertos' });
  assert.deepEqual(chips(html), [
    ['B.incidents.CRITICAL', '0'],
    ['B.incidents.HIGH', '0'],
    ['B.incidents.MEDIUM', '0'],
    ['B.incidents.LOW', '0'],
  ]);
  assert.equal(count(html, 'data-tone="neutral"'), 4);
  assert.doesNotMatch(html, /status-critical|status-warning/);
  assert.equal(hasBar(html), false);
  assert.match(html, /data-status-total="0"[^>]*>[\s\S]*?0 abiertos/);
  assert.match(html, /text-status-ok-fg/);
});

test('una sola categoría: los 4 chips del dominio, 3 en 0, y sin barra aunque el total sea alto', () => {
  const html = render({ items: measured([{ key: 'CRITICAL', count: 40 }]), total: 40 });
  assert.deepEqual(chips(html), [
    ['B.incidents.CRITICAL', '40'],
    ['B.incidents.HIGH', '0'],
    ['B.incidents.MEDIUM', '0'],
    ['B.incidents.LOW', '0'],
  ]);
  assert.match(html, /data-status="CRITICAL" data-tone="critical"/);
  assert.equal(count(html, 'data-tone="neutral"'), 3);
  assert.equal(hasBar(html), false);
});

test('pocos (total < 30): solo chips, en el orden del dominio y no en el de llegada', () => {
  const items = [
    { key: 'LOW', count: 1 },
    { key: 'HIGH', count: 5 },
    { key: 'CRITICAL', count: 2 },
    { key: 'MEDIUM', count: 3 },
  ];
  const html = render({ items: measured(items), total: 11 });
  assert.deepEqual(
    chips(html).map(([id]) => id),
    ['B.incidents.CRITICAL', 'B.incidents.HIGH', 'B.incidents.MEDIUM', 'B.incidents.LOW'],
  );
  assert.equal(hasBar(html), false);
  assert.match(html, /<ul aria-label="Incidentes abiertos por severidad"/);
  assert.equal(count(html, '<li'), 4);
});

test('2 categorías no nulas como máximo: solo chips aunque el total pase de 30', () => {
  const html = render({ items: measured([{ key: 'HIGH', count: 20 }, { key: 'LOW', count: 20 }]), total: 40 });
  assert.equal(hasBar(html), false);
});

test('muchos: barra decorativa de 8 px con un segmento por categoría con casos, y los chips', () => {
  const items = [
    { key: 'CRITICAL', count: 10 },
    { key: 'HIGH', count: 40 },
    { key: 'MEDIUM', count: 120 },
    { key: 'LOW', count: 80 },
  ];
  const html = render({ items: measured(items), total: 250, totalLabel: 'abiertos' });
  assert.equal(hasBar(html), true);
  assert.match(html, /data-breakdown-bar="value" aria-hidden="true" class="[^"]*\bh-2\b/);
  const segments = [...html.matchAll(/data-segment="([^"]+)"/g)].map(([, key]) => key);
  assert.deepEqual(segments, ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
  assert.match(html, /data-segment="CRITICAL" class="[^"]*bg-status-critical-fill[^"]*" style="flex-grow:10"/);
  assert.match(html, /data-segment="LOW" class="[^"]*bg-status-neutral-fill/);
  assert.equal(chips(html).length, 4);
  assert.match(html, /data-status-total="250"[^>]*>[\s\S]*?250 abiertos/);
});

test('muchos con una categoría en 0: el chip se queda y la barra no pinta su segmento', () => {
  const items = [
    { key: 'CRITICAL', count: 0 },
    { key: 'HIGH', count: 10 },
    { key: 'MEDIUM', count: 10 },
    { key: 'LOW', count: 10 },
  ];
  const html = render({ items: measured(items) });
  assert.equal(hasBar(html), true, 'sin total, la barra usa la suma');
  assert.doesNotMatch(html, /data-segment="CRITICAL"/);
  assert.deepEqual(chips(html)[0], ['B.incidents.CRITICAL', '0']);
});

test('not_measured: barra rayada, "No disponible" y el motivo, sin chips ni números', () => {
  const reason = 'incident-service no responde (HTTP 503)';
  const html = render({ items: { kind: 'not_measured', reason }, total: 8 });
  assert.match(html, /data-state="not_measured"/);
  assert.match(html, /data-breakdown-bar="not_measured" aria-hidden="true"/);
  assert.match(html, /repeating-linear-gradient/);
  assert.match(html, /No disponible/);
  assert.match(html, /incident-service no responde \(HTTP 503\)/);
  assert.equal(chips(html).length, 0);
  assert.doesNotMatch(html, /data-status-count|data-status-total|>\d+</);
});

test('null sale como "Sin dato", al final y con su id de paridad', () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(StatusBreakdown, {
        id: 'C.vehicles',
        domain: 'vehicle.status',
        label: 'Vehículos por estado',
        items: measured([
          { key: null, count: 2 },
          { key: 'OPERATIONAL', count: 9 },
          { key: 'ON_ROUTE', count: 3 },
        ]),
      }),
    ),
  );
  assert.deepEqual(chips(html), [
    ['C.vehicles.OUT_OF_SERVICE', '0'],
    ['C.vehicles.IN_MAINTENANCE', '0'],
    ['C.vehicles.ON_ROUTE', '3'],
    ['C.vehicles.OPERATIONAL', '9'],
    ['C.vehicles.null', '2'],
  ]);
  assert.match(html, /data-status="" data-tone="unavailable"[\s\S]*?Sin dato/);
});

test('cada chip es un enlace al filtro con nombre completo y área de 24 px; sin href, texto', () => {
  const html = render({
    items: measured([{ key: 'CRITICAL', count: 2 }]),
    hrefFor: (key) => (key === 'CRITICAL' ? '/incidents?severity=CRITICAL' : undefined),
  });
  assert.equal(count(html, '<a '), 1);
  const link = html.match(/<a [^>]*>/)[0];
  assert.match(link, /href="\/incidents\?severity=CRITICAL"/);
  assert.match(link, /class="[^"]*min-h-6[^"]*focus-visible:outline-focus/);
  assert.match(html, /<a [^>]*>[\s\S]*?Crítica[\s\S]*?2<\/span><\/a>/);
  assert.match(html, /<span data-status-count="B.incidents.HIGH"/);
});

test('sin id: data-status-count lleva la clave del estado', () => {
  const html = render({ id: undefined, items: measured([{ key: 'HIGH', count: 1 }]) });
  assert.deepEqual(chips(html)[1], ['HIGH', '1']);
});

test('un valor fuera del dominio no se pierde: "Desconocido (X)" tras los conocidos', () => {
  const html = render({ items: measured([{ key: 'URGENT', count: 1 }, { key: 'LOW', count: 1 }]) });
  assert.deepEqual(chips(html).at(-1), ['B.incidents.URGENT', '1']);
  assert.match(html, /Desconocido \(URGENT\)/);
});

test('cargando: barra gris y 3 chips skeleton con aria-busy, sin números', () => {
  const html = render({ items: 'loading' });
  assert.match(html, /data-state="loading"/);
  assert.match(html, /aria-busy="true"/);
  assert.equal(count(html, 'animate-pulse'), 4);
  assert.doesNotMatch(html, /data-status-count|>\d+</);
});
