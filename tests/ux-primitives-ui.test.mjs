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
const { DataBoundary } = await vite.ssrLoadModule('/src/components/ui/data-boundary.tsx');
const { StaleNotice } = await vite.ssrLoadModule('/src/components/ui/stale-notice.tsx');
const { DegradedNotice } = await vite.ssrLoadModule('/src/components/ui/degraded-notice.tsx');
const { queryView } = await vite.ssrLoadModule('/src/lib/queryView.ts');
const { ToastProvider, ToastViewport } = await vite.ssrLoadModule('/src/components/ui/toast.tsx');
const { toastDuration, TOAST_MIN_MS, TOAST_MAX_MS } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { ApiErrorState } = await vite.ssrLoadModule('/src/components/ui/api-error-state.tsx');
const shared = await vite.ssrLoadModule('/src/components/shared/ApiErrorState.tsx');
const { AxiosError } = await import('axios');
const { measuredFrom } = await vite.ssrLoadModule('/src/lib/queryView.ts');
const { MIGRATED_FILES } = await import('../scripts/check-copy.mjs');
const common = await vite.ssrLoadModule('/src/components/common/index.ts');
const { statusOrder, STATUS_DOMAINS } = await vite.ssrLoadModule('/src/lib/domain/statuses.ts');
const { Dialog } = await vite.ssrLoadModule('/src/components/ui/dialog.tsx');
const { Drawer, DrawerSection } = await vite.ssrLoadModule('/src/components/ui/drawer.tsx');
const { FormField } = await vite.ssrLoadModule('/src/components/ui/form-field.tsx');
const { Input } = await vite.ssrLoadModule('/src/components/ui/input.tsx');
const { Select } = await vite.ssrLoadModule('/src/components/ui/select.tsx');
const { ConfirmDialog } = await vite.ssrLoadModule('/src/components/ui/confirm-dialog.tsx');
const { validateConfirmNote } = await vite.ssrLoadModule('/src/components/ui/confirm-note.ts');
const { DetailList, DetailField } = await vite.ssrLoadModule('/src/components/ui/detail-list.tsx');
const { DataTable } = await vite.ssrLoadModule('/src/components/ui/data-table.tsx');
const { pageSummary } = await vite.ssrLoadModule('/src/components/ui/data-table-layout.ts');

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
  'src/components/ui/stale-notice.tsx',
  'src/components/ui/degraded-notice.tsx',
  'src/components/ui/data-boundary.tsx',
  'src/components/ui/toast.tsx',
  'src/components/ui/api-error-state.tsx',
  // PR 3: diálogos, panel lateral y formularios.
  'src/components/ui/dialog.tsx',
  'src/components/ui/drawer.tsx',
  'src/components/ui/form-field.tsx',
  'src/components/ui/input.tsx',
  'src/components/ui/select.tsx',
  'src/components/ui/confirm-dialog.tsx',
  'src/components/ui/confirm-note.ts',
  'src/components/ui/detail-list.tsx',
  'src/components/common/DetailDrawer.tsx',
  // PR 4: tabla.
  'src/components/ui/data-table.tsx',
  'src/components/ui/data-table-layout.ts',
  // attention-dashboard W1: barra segmentada.
  'src/components/ui/status-breakdown.tsx',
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

test('KpiCard data-value: el número medido, vacío sin dato o cargando (attention-dashboard R10.3)', () => {
  assert.match(kpi({ value: measured(1450) }), /data-kpi="open-incidents" data-state="value" data-value="1450"/);
  assert.match(kpi({ value: measured(0) }), /data-value="0"/);
  assert.match(kpi({ value: { kind: 'not_measured', reason: 'HTTP 503' } }), /data-state="not_measured" data-value=""/);
  assert.match(kpi({ value: { kind: 'not_applicable', reason: 'Sin paradas' } }), /data-value=""/);
  assert.match(kpi({ value: 'loading' }), /data-state="loading" data-value=""/);
  const link = routed(createElement(KpiCard, { id: 'K6', title: 'Alertas IA sin revisar', value: measured(5), href: '/smartvision?status=OPEN' }));
  assert.match(link, /^<a [^>]*data-kpi="K6" data-state="value" data-value="5"/);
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

const NOW = Date.UTC(2026, 10, 30, 15, 0, 0);
const THREE_MIN_AGO = NOW - 3 * 60_000;
const rows = [{ id: 'a', name: 'Choque leve' }, { id: 'b', name: 'Retraso' }];

/** Estados de una consulta de incidentes, tal como los da react-query 5. */
const QUERIES = {
  loading: { status: 'pending', fetchStatus: 'fetching' },
  offline: { status: 'pending', fetchStatus: 'paused' },
  error: { status: 'error', fetchStatus: 'idle', error: new Error('503') },
  errorWithData: { status: 'error', fetchStatus: 'idle', error: new Error('503'), data: rows, dataUpdatedAt: THREE_MIN_AGO },
  empty: { status: 'success', fetchStatus: 'idle', data: [], dataUpdatedAt: NOW },
  ok: { status: 'success', fetchStatus: 'idle', data: rows, dataUpdatedAt: NOW },
  refreshing: { status: 'success', fetchStatus: 'fetching', data: rows, dataUpdatedAt: THREE_MIN_AGO },
  stale: { status: 'success', fetchStatus: 'paused', data: rows, dataUpdatedAt: THREE_MIN_AGO },
};

function boundary(name, props = {}) {
  const view = queryView({ data: undefined, error: null, dataUpdatedAt: 0, ...QUERIES[name] }, { now: NOW, degraded: () => props.degraded ?? [] });
  return routed(createElement(DataBoundary, {
    view,
    what: 'los incidentes',
    skeleton: createElement('div', { 'data-skeleton': 'incidents' }),
    empty: createElement(EmptyState, { variant: 'no-data', title: 'Sin incidentes aún' }),
    onRetry: () => {},
    now: NOW,
    ...props,
    children: (data, meta) => createElement('ul', { 'data-rows': data.length, 'data-stale': String(meta.stale) },
      data.map((row) => createElement('li', { key: row.id }, row.name))),
  }));
}

test('DataBoundary cargando: skeleton con aria-busy y nombre de lo que carga', () => {
  const html = boundary('loading');
  assert.match(html, /data-view="loading"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /data-skeleton="incidents"/);
  assert.match(html, /Cargando los incidentes/);
});

test('DataBoundary sin red o con error y sin datos: "No disponible" con Reintentar, nunca vacío (U02)', () => {
  const offline = boundary('offline');
  assert.match(offline, /data-empty="unavailable"/);
  assert.match(offline, /Sin conexión/);
  assert.match(offline, /Revisa tu conexión/);
  const error = boundary('error');
  assert.match(error, /data-empty="unavailable"/);
  assert.match(error, /No pudimos cargar los incidentes/);
  for (const html of [offline, error]) {
    assert.match(html, /Reintentar<\/button>/);
    assert.doesNotMatch(html, /Sin incidentes aún|data-rows|>0</);
  }
});

test('DataBoundary con error y datos previos: los datos y "No se pudo actualizar · datos de hace 3 min"', () => {
  const html = boundary('errorWithData');
  assert.match(html, /data-view="error"/);
  assert.match(html, /role="status"/);
  assert.match(html, /No se pudo actualizar/);
  assert.match(html, /datos de hace 3 min/);
  assert.match(html, /data-rows="2" data-stale="true"/);
  assert.match(html, /Reintentar/);
});

test('DataBoundary vacío y con datos', () => {
  const empty = boundary('empty');
  assert.match(empty, /data-view="empty"/);
  assert.match(empty, /Sin incidentes aún/);
  assert.doesNotMatch(empty, /role="status"|role="alert"/);
  const ok = boundary('ok');
  assert.match(ok, /data-rows="2" data-stale="false"/);
  assert.match(ok, /Choque leve/);
  assert.doesNotMatch(ok, /role="status"|role="alert"|aria-busy/);
});

test('DataBoundary refrescando: conserva las filas, aria-busy y barra fina (R5.4)', () => {
  const html = boundary('refreshing');
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /data-rows="2"/);
  assert.match(html, /h-0\.5[^"]*animate-pulse/);
  assert.doesNotMatch(html, /data-skeleton/);
});

test('DataBoundary con datos viejos sin red: los datos y el aviso de conexión', () => {
  const html = boundary('stale');
  assert.match(html, /data-view="ok"/);
  assert.match(html, /Sin conexión: no se pudo actualizar/);
  assert.match(html, /datos de hace 3 min/);
  assert.match(html, /data-rows="2" data-stale="true"/);
});

test('DataBoundary degradado: aviso de secciones y, si es su sección, "No disponible" en lugar de vacío', () => {
  const reason = 'incident-service no responde (HTTP 503)';
  const degraded = [{ section: 'incidents', reason }, { section: 'fleet', reason: 'fleet-service no responde' }];
  const other = boundary('ok', { degraded, sectionLabels: { incidents: 'Incidentes', fleet: 'Flota' } });
  assert.match(other, /role="alert"/);
  assert.match(other, /Flota:/);
  assert.match(other, /data-rows="2"/);

  const mine = boundary('empty', { degraded, section: 'incidents', sectionLabels: { incidents: 'Incidentes', fleet: 'Flota' } });
  assert.match(mine, /data-empty="unavailable"/);
  assert.match(mine, /Incidentes: no disponible/);
  assert.ok(mine.includes(reason));
  assert.match(mine, /Flota:/, 'las demás secciones siguen en el aviso');
  assert.doesNotMatch(mine, /Sin incidentes aún|data-rows/);
});

test('StaleNotice y DegradedNotice por separado', () => {
  const recent = render(StaleNotice, { updatedAt: NOW - 10_000, now: NOW });
  assert.match(recent, /datos de hace un momento/);
  assert.doesNotMatch(recent, /Reintentar/);
  const noDate = render(StaleNotice, { offline: true });
  assert.match(noDate, /Sin conexión: no se pudo actualizar/);
  assert.doesNotMatch(noDate, /datos de/);

  assert.equal(render(DegradedNotice, { sections: [] }), '');
  const notice = render(DegradedNotice, { sections: [{ section: 'maintenance', reason: 'HTTP 503' }] });
  assert.match(notice, /Parte de esta vista no está disponible/);
  assert.match(notice, /maintenance:<\/span> HTTP 503/);
});

test('Toast: las dos regiones vivas existen desde el principio, abajo a la derecha (R9.1)', () => {
  const html = render(ToastProvider, null, createElement('main', null, 'App'));
  assert.match(html, /<main>App<\/main>/);
  assert.match(html, /<div role="status" aria-live="polite"[^>]*><\/div>/);
  assert.match(html, /<div role="alert" aria-live="assertive"[^>]*><\/div>/);
  assert.match(html, /fixed bottom-4 right-4/);
  assert.doesNotMatch(html, /top-4/);
});

test('Toast: éxito y advertencia en status, error en alert, cada uno con Cerrar', () => {
  const toasts = [
    { id: 1, type: 'success', title: 'Incidente creado' },
    { id: 2, type: 'error', title: 'No se pudo resolver la alerta', details: ['La alerta ya está resuelta.'] },
    { id: 3, type: 'warning', title: 'Sin conductor asignado' },
  ];
  const html = render(ToastViewport, { toasts, onDismiss: () => {} });
  const [, polite, assertive] = html.match(/<div role="status"[^>]*>([\s\S]*)<\/div><div role="alert"[^>]*>([\s\S]*)<\/div><\/div>$/) ?? [];
  assert.ok(polite && assertive, html);
  assert.match(polite, /Incidente creado/);
  assert.match(polite, /Sin conductor asignado/);
  assert.doesNotMatch(polite, /No se pudo resolver/);
  assert.match(assertive, /No se pudo resolver la alerta/);
  assert.match(assertive, /La alerta ya está resuelta\./);
  assert.equal(count(html, 'aria-label="Cerrar"'), 3);
  assert.match(assertive, /text-status-critical-fg/);
});

test('Toast: la duración depende del texto, entre 4 s y 10 s', () => {
  assert.equal(toastDuration({ title: '' }), TOAST_MIN_MS);
  assert.equal(toastDuration({ title: 'Guardado' }), 4_000 + 60 * 8);
  assert.equal(toastDuration({ title: 'x'.repeat(10), details: ['y'.repeat(10)] }), 4_000 + 60 * 20);
  assert.equal(toastDuration({ title: 'x'.repeat(500) }), TOAST_MAX_MS);
});

const http = (status) => new AxiosError('Request failed', 'ERR_BAD_RESPONSE', undefined, undefined,
  { status, data: {}, statusText: '', headers: {}, config: {} });

test('ApiErrorState: qué no se cargó y qué hacer, sin texto para desarrolladores (R9.5)', () => {
  const html = render(ApiErrorState, { what: 'los incidentes', onRetry: () => {} });
  assert.match(html, /No pudimos cargar los incidentes/);
  assert.match(html, /Revisa tu conexión o inténtalo en unos minutos\./);
  assert.match(html, /Reintentar<\/button>/);
  assert.doesNotMatch(html, /backend|VITE_API_URL|informacion\b/);

  const withError = render(ApiErrorState, { what: 'el reporte', error: http(503) });
  assert.match(withError, /No pudimos cargar el reporte/);
  assert.match(withError, /El servicio no está disponible en este momento/);
  assert.doesNotMatch(withError, /<button/);

  const legacyDefaults = render(shared.ApiErrorState, {});
  assert.equal(shared.ApiErrorState, ApiErrorState);
  assert.match(legacyDefaults, /No se pudo cargar la información/);
  assert.match(render(shared.ApiErrorState, { title: 'Sin acceso', message: 'Solo para gestión.' }), /Sin acceso[\s\S]*Solo para gestión\./);
});

test('DataBoundary con un error HTTP explica el motivo con apiErrorMessage', () => {
  const view = queryView({ status: 'error', fetchStatus: 'idle', data: undefined, error: http(503), dataUpdatedAt: 0 });
  const html = routed(createElement(DataBoundary, {
    view, what: 'las alertas', skeleton: null, empty: null, children: () => null,
  }));
  assert.match(html, /No pudimos cargar las alertas/);
  assert.match(html, /El servicio no está disponible en este momento/);
  assert.doesNotMatch(html, /Reintentar/, 'sin onRetry no hay botón');
});

// R5.5 / R14.4 — una pantalla mínima hecha solo con las primitivas, en cada estado de su consulta:
// sin red, con 503 o con su sección degradada no pinta ningún "0" ni ningún "No hay…".

const SCREEN_NOW = Date.UTC(2026, 10, 30, 15, 0, 0);
const screenData = (overrides = {}) => ({
  open: 0, critical: 0, items: [], degradedSections: [], ...overrides,
});

function screen(query) {
  const view = queryView(
    { data: undefined, error: null, dataUpdatedAt: 0, fetchStatus: 'idle', ...query },
    { now: SCREEN_NOW, isEmpty: (data) => data.items.length === 0, degraded: (data) => data.degradedSections },
  );
  const kpi = (id, title, pick) => createElement(KpiCard, {
    key: id, id, title, value: view.status === 'loading' ? 'loading' : measuredFrom(view, pick, 'incidents'),
    tone: (n) => (n === 0 ? 'ok' : 'warning'),
  });
  return routed(createElement('main', null,
    createElement(PageHeader, { title: 'Incidentes' }),
    createElement(KpiGrid, null, kpi('open', 'Abiertos', (data) => data.open), kpi('critical', 'Críticos', (data) => data.critical)),
    createElement(DataBoundary, {
      view, what: 'los incidentes', section: 'incidents', now: SCREEN_NOW, onRetry: () => {},
      skeleton: createElement('div', { 'data-skeleton': '' }),
      empty: createElement(EmptyState, { variant: 'clear', title: 'No hay incidentes abiertos' }),
      children: (data) => createElement('ul', null, data.items.map((item) => createElement('li', { key: item }, item))),
    })));
}

const FAILING = {
  'cargando': { status: 'pending', fetchStatus: 'fetching' },
  'sin red': { status: 'pending', fetchStatus: 'paused' },
  'con 503': { status: 'error', error: http(503) },
  'sección degradada': {
    status: 'success', dataUpdatedAt: SCREEN_NOW,
    data: screenData({ degradedSections: [{ section: 'incidents', reason: 'incident-service no responde (HTTP 503)' }] }),
  },
};

test('sin red, con 503, cargando o degradada: ni "0" ni "No hay…" en KPI ni en la lista (U02)', () => {
  for (const [name, query] of Object.entries(FAILING)) {
    const html = screen(query);
    assert.doesNotMatch(html, />0</, name);
    assert.doesNotMatch(html, /No hay|Nada pendiente/, name);
    assert.equal(count(html, 'data-state="value"'), 0, name);
  }
  const offline = screen(FAILING['sin red']);
  assert.match(offline, /Sin conexión/);
  assert.match(offline, /Reintentar/);
  assert.match(screen(FAILING['con 503']), /El servicio no está disponible en este momento/);
  assert.match(screen(FAILING['sección degradada']), /incident-service no responde/);
});

test('con datos vacíos de verdad: los ceros y el vacío sí se pintan', () => {
  const html = screen({ status: 'success', dataUpdatedAt: SCREEN_NOW, data: screenData() });
  assert.equal(count(html, '>0<'), 2);
  assert.match(html, /Nada pendiente/);
  assert.match(html, /No hay incidentes abiertos/);
});

test('con datos: los data-kpi coinciden con el fixture', () => {
  const html = screen({ status: 'success', dataUpdatedAt: SCREEN_NOW, data: screenData({ open: 7, critical: 2, items: ['Choque', 'Robo'] }) });
  assert.match(html, /data-kpi="open" data-state="value"[\s\S]*?>7</);
  assert.match(html, /data-kpi="critical" data-state="value"[\s\S]*?>2</);
  assert.match(html, /<li>Choque<\/li><li>Robo<\/li>/);
});

test('las primitivas están en la lista de archivos migrados de check-copy', () => {
  for (const file of PRIMITIVE_FILES) assert.ok(MIGRATED_FILES.includes(file), file);
});

// PR 3 — Diálogos, panel lateral y formularios (R8).

/** El elemento con `aria-labelledby` apunta a un id que existe y que contiene `text`. */
function assertLabelledBy(html, text) {
  const id = html.match(/aria-labelledby="([^"]+)"/)?.[1];
  assert.ok(id, 'sin aria-labelledby');
  const labelled = html.match(new RegExp(`id="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>([^<]*)<`));
  assert.ok(labelled, `aria-labelledby="${id}" no apunta a ningún elemento`);
  assert.equal(labelled[1], text);
}

const dialog = (props, ...children) => render(Dialog, { open: true, title: 'Resolver alerta', onClose: () => {}, ...props }, ...children);

test('Dialog cerrado no pinta nada', () => {
  assert.equal(dialog({ open: false }, 'contenido'), '');
});

test('Dialog: role, aria-modal y aria-labelledby a su h2; Cerrar con un solo texto (R8.1)', () => {
  const html = dialog({}, 'contenido');
  assert.match(html, /^<div class="fixed inset-0[^"]*bg-text\/40/);
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /tabindex="-1"/, 'el panel recibe el foco al abrirse');
  assertLabelledBy(html, 'Resolver alerta');
  assert.match(html, /<h2[^>]*>Resolver alerta<\/h2>/);
  assert.doesNotMatch(html, /aria-label="Resolver alerta"|aria-describedby/);
  assert.match(html, /<button type="button"[^>]*aria-label="Cerrar"/);
  assert.doesNotMatch(html, /Cerrar modal/);
  assert.match(html, /contenido/);
  assert.match(html, /max-w-3xl/, 'lg por defecto, el más parecido a los 42 rem de antes');
});

test('Dialog: descripción enlazada, tamaños, pie fijo y alertdialog', () => {
  const html = dialog({
    description: 'La alerta pasa a resuelta.',
    size: 'sm',
    role: 'alertdialog',
    footer: createElement('button', { type: 'button' }, 'Resolver'),
  }, 'cuerpo');
  assert.match(html, /role="alertdialog"/);
  const describedBy = html.match(/aria-describedby="([^"]+)"/)?.[1];
  assert.ok(describedBy);
  assert.ok(html.includes(`id="${describedBy}" class="mt-1 text-sm text-text-muted">La alerta pasa a resuelta.<`));
  assert.match(html, /max-w-md/);
  assert.match(html, /overflow-y-auto p-6">cuerpo<\/div><div class="[^"]*border-t border-border[^"]*"><button type="button">Resolver<\/button><\/div>/);
  assert.match(dialog({ size: 'md' }), /max-w-xl/);
});

const drawer = (props, ...children) => render(Drawer, { open: true, title: 'ABC-123', onClose: () => {}, ...props }, ...children);

test('Drawer cerrado no pinta nada', () => {
  assert.equal(drawer({ open: false }, 'contenido'), '');
});

test('Drawer: el panel es el diálogo, con aria-modal y aria-labelledby al nombre del objeto (R8.1, R8.2)', () => {
  const html = drawer({ subtitle: 'Operativo · hace 3 min' }, 'contenido');
  assert.match(html, /^<div class="fixed inset-0 z-40[^"]*bg-text\/30/);
  assert.match(html, /<div class="flex-1" aria-hidden="true"><\/div>/, 'el velo no es un control');
  assert.match(html, /<div tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="[^"]+" class="[^"]*md:w-\[32rem\]/);
  assertLabelledBy(html, 'ABC-123');
  assert.match(html, /Operativo · hace 3 min/);
  assert.equal(count(html, 'aria-label="Cerrar"'), 1);
  assert.doesNotMatch(html, /Cerrar panel|Cerrar detalle/);
  assert.match(html, /overflow-y-auto p-5">contenido<\/div><\/div><\/div>$/, 'sin pie si no hay acciones');
});

test('Drawer: el cuerpo desplazable entra en el orden del teclado aunque no tenga enlaces (axe scrollable-region-focusable)', () => {
  const html = drawer({}, 'contenido');
  assert.match(html, /<div tabindex="0" class="[^"]*focus-visible:outline-focus[^"]*overflow-y-auto p-5">contenido</);
});

test('Drawer: anchos sm, md y lg y pie fijo', () => {
  assert.match(drawer({ width: 'sm' }), /md:w-\[24rem\]/);
  assert.match(drawer({ width: 'lg' }), /md:w-\[48rem\]/);
  const html = drawer({ footer: createElement('button', { type: 'button' }, 'Resolver') }, 'contenido');
  assert.match(html, /<div class="border-t border-border bg-surface p-5"><button type="button">Resolver<\/button><\/div>/);
});

test('common/DetailDrawer reexporta el Drawer: abierto por defecto y con el ancho antiguo como clase', () => {
  const html = render(common.DetailDrawer, { title: 'Detalle de evidencia', onClose: () => {}, width: 'md:w-[36rem]' }, 'contenido');
  assert.match(html, /role="dialog" aria-modal="true"/);
  assertLabelledBy(html, 'Detalle de evidencia');
  assert.match(html, /md:w-\[36rem\]/);
  assert.doesNotMatch(html, /md:w-\[32rem\]/);
  assert.match(render(common.DetailDrawer, { title: 'Ruta 7', onClose: () => {}, width: 'lg' }, 'x'), /md:w-\[48rem\]/);
  assert.equal(render(common.DetailDrawer, { title: 'Ruta 7', onClose: () => {}, open: false }, 'x'), '');
  assert.equal(common.DetailSection, DrawerSection);
});

test('DrawerSection: título de sección con tokens, descripción y acciones', () => {
  const html = render(DrawerSection, { title: 'Contexto', description: 'Ruta y conductor', actions: createElement('a', { href: '#x' }, 'Ver') }, 'cuerpo');
  assert.match(html, /^<section/);
  assert.match(html, /<h3 class="[^"]*text-brand">Contexto<\/h3>/);
  assert.match(html, /Ruta y conductor/);
  assert.match(html, /<a href="#x">Ver<\/a>/);
});

const field = (props, control = Input) => render(FormField, {
  label: 'Placa',
  ...props,
  children: (ids) => createElement(control, { ...ids, defaultValue: '' }),
});
const attr = (html, tag, name) => html.match(new RegExp(`<${tag}[^>]*\\s${name}="([^"]*)"`))?.[1];

test('FormField: la etiqueta nombra al control con htmlFor (R8.4)', () => {
  const html = field({});
  const id = attr(html, 'input', 'id');
  assert.ok(id);
  assert.equal(attr(html, 'label', 'for'), id);
  assert.match(html, /<label[^>]*>Placa<\/label>/);
  assert.doesNotMatch(html, /aria-describedby|aria-invalid|aria-required/);
});

test('FormField: ayuda y error enlazados con aria-describedby; el error va debajo del control (U34)', () => {
  const html = field({ help: 'Como figura en la tarjeta.', error: 'La placa ya existe.', required: true }, Select);
  const id = attr(html, 'select', 'id');
  assert.equal(attr(html, 'label', 'for'), id);
  assert.match(html, /<select[^>]*aria-invalid="true"/);
  assert.match(html, /<select[^>]*aria-required="true"/);
  assert.match(html, /<span class="text-status-critical-fg" aria-hidden="true"> \*<\/span>/);
  const describedBy = attr(html, 'select', 'aria-describedby').split(' ');
  assert.equal(describedBy.length, 2);
  const [help, error] = describedBy.map((ref) => html.indexOf(`id="${ref}"`));
  assert.ok(html.indexOf('<select') < help && help < error, 'etiqueta, control, ayuda y error, en ese orden');
  assert.match(html.slice(help), /^id="[^"]+" class="text-xs text-text-muted">Como figura en la tarjeta\.</);
  assert.match(html.slice(error), /^id="[^"]+" class="[^"]*text-status-critical-fg"><svg[^>]*aria-hidden="true"[\s\S]*?<span>La placa ya existe\.<\/span>/);
});

test('Input y Select: controles con tokens, borde de control y estado inválido', () => {
  const input = render(Input, { 'aria-label': 'Buscar alertas', placeholder: 'Buscar…' });
  assert.match(input, /^<input class="[^"]*border-border-control[^"]*w-full" aria-label="Buscar alertas" placeholder="Buscar…"\/>$/);
  assert.match(input, /aria-\[invalid=true\]:border-status-critical-fill/);
  const select = render(Select, { 'aria-label': 'Filtrar por estado', className: 'w-48' }, createElement('option', { value: 'all' }, 'Todos'));
  assert.match(select, /^<select class="[^"]*focus:ring-brand-subtle[^"]*w-48" aria-label="Filtrar por estado"><option value="all">Todos<\/option><\/select>$/);
});

test('Input y Select exigen nombre accesible por tipo (R8.5): lo comprueba tsc', () => {
  const source = readFileSync(new URL('../src/components/ui/accessible-name.type-test.tsx', import.meta.url), 'utf8');
  assert.equal(count(source, '@ts-expect-error -- sin nombre'), 2);
  for (const file of ['input.tsx', 'select.tsx']) {
    const control = readFileSync(new URL(`../src/components/ui/${file}`, import.meta.url), 'utf8');
    assert.match(control, /HTMLAttributes<HTML\w+Element> & AccessibleName/, file);
  }
});

const confirm = (props) => render(ConfirmDialog, {
  open: true, onClose: () => {}, onConfirm: () => {},
  title: 'Resolver alerta', body: 'La alerta pasa a resuelta.', confirmLabel: 'Resolver', ...props,
});

test('ConfirmDialog cerrado no pinta nada', () => {
  assert.equal(confirm({ open: false }), '');
});

test('ConfirmDialog sin nota: diálogo pequeño, qué pasará, Cancelar y la acción que envía el formulario (R8.3)', () => {
  const html = confirm({});
  assert.match(html, /role="dialog"/);
  assert.match(html, /max-w-md/);
  assertLabelledBy(html, 'Resolver alerta');
  assert.match(html, /La alerta pasa a resuelta\./);
  assert.doesNotMatch(html, /<textarea/);
  const formId = attr(html, 'form', 'id');
  assert.match(html, /<form id="[^"]+" novalidate=""/i);
  assert.match(html, new RegExp(`<button type="submit" form="${formId.replace(/[^\w-]/g, '\\$&')}" class="[^"]*bg-brand[^"]*">Resolver</button>`));
  assert.match(html, /<button type="button"[^>]*>Cancelar<\/button>/);
  assert.ok(html.indexOf('>Cancelar<') < html.indexOf('>Resolver<'), 'la acción va a la derecha');
});

test('ConfirmDialog danger con nota obligatoria: alertdialog, rojo y nota enlazada a su etiqueta', () => {
  const html = confirm({
    title: 'Reabrir alerta', confirmLabel: 'Reabrir', tone: 'danger',
    note: { label: 'Motivo de la reapertura', required: true, minLength: 5, maxLength: 2000, help: 'Queda en el historial.' },
  });
  assert.match(html, /role="alertdialog"/);
  assert.match(html, /bg-status-critical-fill/);
  const id = attr(html, 'textarea', 'id');
  assert.equal(attr(html, 'label', 'for'), id);
  assert.match(html, /<label[^>]*>Motivo de la reapertura<span[^>]*aria-hidden="true"> \*<\/span><\/label>/);
  assert.match(html, /<textarea[^>]*aria-required="true"[^>]*maxLength="2000"|<textarea[^>]*maxLength="2000"[^>]*aria-required="true"/);
  assert.match(html, /Queda en el historial\. · 0\/2000/);
  assert.doesNotMatch(html, /aria-invalid/, 'sin error hasta que se intenta confirmar');
});

test('ConfirmDialog pendiente: botones desactivados y la acción ocupada', () => {
  const html = confirm({ pending: true });
  assert.equal(count(html, 'disabled=""'), 2);
  assert.match(html, /aria-busy="true"[^>]*>Resolver</);
});

test('validateConfirmNote: obligatoria, opcional, mínimo, máximo y espacios', () => {
  const required = { label: 'Motivo', required: true, minLength: 5, maxLength: 10 };
  assert.deepEqual(validateConfirmNote('', required), { ok: false, error: 'Escribe una nota para continuar.' });
  assert.deepEqual(validateConfirmNote('   ', required), { ok: false, error: 'Escribe una nota para continuar.' });
  assert.deepEqual(validateConfirmNote(' abc ', required), { ok: false, error: 'La nota debe tener al menos 5 caracteres.' });
  assert.deepEqual(validateConfirmNote('12345678901', required), { ok: false, error: 'La nota no puede tener más de 10 caracteres.' });
  assert.deepEqual(validateConfirmNote('  Foto nueva ', { ...required, maxLength: undefined }), { ok: true, note: 'Foto nueva' });
  const optional = { label: 'Nota', required: false, minLength: 5 };
  assert.deepEqual(validateConfirmNote('  ', optional), { ok: true, note: undefined });
  assert.deepEqual(validateConfirmNote('ok', optional), { ok: false, error: 'La nota debe tener al menos 5 caracteres.' });
});

/** Un `<dl>` válido: solo `<div>` como hijos, y en cada uno un `<dt>` seguido de un `<dd>`. */
function assertValidDefinitionList(html) {
  const lists = html.match(/<dl[^>]*>[\s\S]*?<\/dl>/g) ?? [];
  assert.ok(lists.length > 0, 'sin <dl>');
  for (const list of lists) {
    const inner = list.replace(/^<dl[^>]*>|<\/dl>$/g, '');
    const pairs = inner.replace(/<div[^>]*><dt[^>]*>[\s\S]*?<\/dt><dd[^>]*>[\s\S]*?<\/dd><\/div>/g, '');
    assert.equal(pairs, '', `hijos sueltos en ${list}`);
  }
  assert.equal(count(html, '<dt'), count(html, '<dd'));
}

test('DetailList: un <dl> con un div por par dt + dd, sin pares ocultos (R8.6)', () => {
  const html = render(DetailList, {
    columns: 2,
    items: [
      { label: 'Placa', value: 'ABC-123' },
      { label: 'Conductor', value: createElement('a', { href: '/drivers?driverId=7' }, 'Ana Pérez') },
      { label: 'Resuelto', value: '—', hidden: true },
    ],
  });
  assertValidDefinitionList(html);
  assert.match(html, /^<dl class="grid gap-4 sm:grid-cols-2">/);
  assert.equal(count(html, '<dt'), 2);
  assert.match(html, /<dt class="text-xs font-medium text-text-muted">Placa<\/dt><dd class="[^"]*text-text">ABC-123<\/dd>/);
  assert.match(html, /<dd[^>]*><a href="\/drivers\?driverId=7">Ana Pérez<\/a><\/dd>/);
  assert.doesNotMatch(html, /Resuelto/);
  assert.doesNotMatch(render(DetailList, { items: [{ label: 'Placa', value: 'ABC-123' }] }), /grid-cols-2/);
  assert.equal(render(DetailList, { items: [{ label: 'Resuelto', value: '—', hidden: true }] }), '');
});

test('DetailField y su reexport en common pintan un par válido, no un <p> suelto', () => {
  assert.equal(common.DetailField, DetailField);
  const html = render(common.DetailField, { label: 'Origen' }, 'Alerta de IA');
  assertValidDefinitionList(html);
  assert.match(html, /<dt[^>]*>Origen<\/dt><dd[^>]*>Alerta de IA<\/dd>/);
  assert.doesNotMatch(html, /<p/);
});

// R14.4 y R14.5 — Un detalle de pantalla con las primitivas del PR 3: panel, pares, formulario y
// una confirmación encima. Sin DOM: se comprueba el marcado; el teclado lo prueban
// `dismissable-layer.test.ts` y `modal-layers.test.mjs`.

function detailScreen() {
  return render('div', null,
    createElement(Drawer, {
      open: true, title: 'Choque leve · 12/11 08:30', subtitle: createElement(StatusBadge, { domain: 'incident.severity', value: 'HIGH' }),
      onClose: () => {}, width: 'lg',
      footer: createElement('button', { type: 'button' }, 'Resolver'),
    },
    createElement(DrawerSection, { title: 'Contexto' },
      createElement(DetailList, { columns: 2, items: [{ label: 'Vehículo', value: 'ABC-123' }, { label: 'Conductor', value: 'Ana Pérez' }] })),
    createElement(DrawerSection, { title: 'Asignar' },
      createElement(FormField, { label: 'Responsable', error: 'Elige un responsable.', children: (ids) => createElement(Select, ids, createElement('option', { value: '' }, '—')) }),
      createElement(Input, { 'aria-label': 'Buscar usuario' }))),
    createElement(ConfirmDialog, {
      open: true, onClose: () => {}, onConfirm: () => {}, title: 'Resolver incidente', body: 'El incidente pasa a resuelto.',
      confirmLabel: 'Resolver', note: { label: 'Nota de resolución', required: true, maxLength: 500 },
    }));
}

/** Cada input, select y textarea tiene nombre: aria-label, aria-labelledby o un <label for>. */
function assertNamedControls(html) {
  const controls = html.match(/<(?:input|select|textarea)\b[^>]*>/g) ?? [];
  assert.ok(controls.length > 0);
  for (const control of controls) {
    if (/\saria-label(?:ledby)?="[^"]+"/.test(control)) continue;
    const id = control.match(/\sid="([^"]+)"/)?.[1];
    assert.ok(id && html.includes(`for="${id}"`), `sin nombre accesible: ${control}`);
  }
}

test('detalle con confirmación encima: cada capa nombrada, ids únicos y el diálogo sobre el panel', () => {
  const html = detailScreen();
  const layers = html.match(/<div tabindex="-1" role="(?:dialog|alertdialog)" aria-modal="true" aria-labelledby="[^"]+"/g) ?? [];
  assert.equal(layers.length, 2, 'panel y confirmación, cada uno enfocable');
  for (const layer of layers) {
    const id = layer.match(/aria-labelledby="([^"]+)"/)[1];
    assert.equal(count(html, `id="${id}"`), 1, `id ${id} único`);
  }
  assert.match(html, /<h2 id="[^"]+" class="[^"]*">Choque leve · 12\/11 08:30<\/h2>/);
  assert.match(html, /<h2 id="[^"]+" class="[^"]*">Resolver incidente<\/h2>/);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'sin ids repetidos');
  assert.ok(html.indexOf('z-40') < html.indexOf('z-50'), 'el panel en z-40 y la confirmación en z-50');
  assert.equal(count(html, 'aria-label="Cerrar"'), 2);
});

test('detalle con confirmación: pares válidos, controles con nombre y el error junto a su campo (R8.4–R8.6)', () => {
  const html = detailScreen();
  assertValidDefinitionList(html);
  assertNamedControls(html);
  const select = html.match(/<select[^>]*>/)[0];
  assert.match(select, /aria-invalid="true"/);
  const errorId = select.match(/aria-describedby="([^"]+)"/)[1];
  assert.match(html, new RegExp(`id="${errorId}"[^>]*>[\\s\\S]*?Elige un responsable\\.`));
});

test('Dialog y Drawer delegan Escape y el foco en el hook del fix sobre su panel enfocable (R14.5)', () => {
  for (const file of ['dialog.tsx', 'drawer.tsx']) {
    const source = readFileSync(new URL(`../src/components/ui/${file}`, import.meta.url), 'utf8');
    assert.match(source, /useDismissableLayer\(open, onClose, panelRef\)/, file);
    assert.match(source, /ref=\{panelRef\}\s+tabIndex=\{-1\}/, file);
  }
  const confirmSource = readFileSync(new URL('../src/components/ui/confirm-dialog.tsx', import.meta.url), 'utf8');
  assert.match(confirmSource, /<Dialog\b/, 'ConfirmDialog no tiene capa propia');
  assert.doesNotMatch(confirmSource, /fixed inset-0/);
});

// --- PR 4: DataTable (R7.1, R7.2, R7.4) ---

const tableRows = [
  { id: 'a', name: 'Foto borrosa', severity: 'MEDIUM', plate: 'ABC-123', route: 'Ruta Lima', createdAt: '2026-11-30T10:00:00Z' },
  { id: 'b', name: 'Huella distinta', severity: 'CRITICAL', plate: 'BXR-512', route: 'Ruta Callao', createdAt: '2026-11-30T09:00:00Z' },
  { id: 'c', name: 'Sin recorrido', severity: 'LOW', plate: 'CKT-308', route: 'Ruta Surco', createdAt: '2026-11-30T08:00:00Z' },
];
const severityRank = (value) => -statusOrder('alert.severity').indexOf(value);
const tableColumns = [
  { accessorKey: 'severity', header: 'Severidad', sortingFn: (a, b) => severityRank(a.original.severity) - severityRank(b.original.severity),
    cell: (info) => createElement(StatusBadge, { domain: 'alert.severity', value: info.getValue() }), meta: { priority: 1 } },
  { accessorKey: 'name', header: 'Tipo', meta: { priority: 1, minWidth: '12rem', grow: true } },
  { accessorKey: 'plate', header: 'Vehículo', meta: { priority: 2 } },
  { accessorKey: 'route', header: 'Ruta', meta: { priority: 3 } },
  { id: 'actions', header: '', enableSorting: false, meta: { label: 'Acciones' }, cell: () => 'Ver' },
];
const okView = (rows = tableRows, extra = {}) =>
  ({ status: rows.length ? 'ok' : 'empty', data: rows, stale: false, refreshing: false, degraded: [], updatedAt: Date.now(), ...extra });
const table = (props) => routed(createElement(DataTable, {
  caption: 'Alertas IA', what: 'las alertas', columns: tableColumns, getRowId: (row) => row.id,
  empty: createElement(EmptyState, { variant: 'clear', title: 'Ninguna alerta abierta' }),
  view: okView(), ...props,
}));
const rowOrder = (html) => [...html.matchAll(/data-row-id="([^"]+)"/g)].map((match) => match[1]);

test('DataTable cargando: skeleton con las mismas columnas y aria-busy, sin filas', () => {
  const html = table({ view: { status: 'loading' } });
  assert.match(html, /data-view="loading"[^>]*aria-busy="true"/);
  assert.match(html, /Cargando las alertas/);
  assert.equal(count(html, '<th '), tableColumns.length);
  assert.equal(count(html, 'data-row-id'), 0);
});

test('DataTable vacío: el EmptyState de la pantalla, sin tabla', () => {
  const html = table({ view: okView([]) });
  assert.match(html, /data-empty="clear"/);
  assert.match(html, /Ninguna alerta abierta/);
  assert.doesNotMatch(html, /<table/);
});

test('DataTable con datos: caption, cabeceras sin vacíos y una fila por dato', () => {
  const html = table({});
  assert.match(html, /<caption class="sr-only">Alertas IA<\/caption>/);
  assert.equal(count(html, 'data-row-id'), 3);
  assert.match(html, /<th[^>]*data-column="actions"[^>]*><span class="sr-only">Acciones<\/span><\/th>/, 'la columna de acciones tiene nombre');
  for (const th of html.match(/<th[^>]*>[\s\S]*?<\/th>/g)) assert.doesNotMatch(th, /<th[^>]*><\/th>/);
  assert.match(html, /<th[^>]*sticky top-0/, 'cabecera fija');
  assert.match(html, /@container/, 'las prioridades dependen del contenedor, no de la ventana');
  assert.match(html, /<div class="relative max-h-\[70vh\] overflow-auto"><table/, 'los sr-only absolutos no alargan la página');
});

test('DataTable: la prioridad oculta columnas según el contenedor y lo dice en data-priority (R7.2)', () => {
  const html = table({});
  assert.match(html, /<th[^>]*data-column="plate"[^>]*data-priority="2"[^>]*class="[^"]*@max-4xl:hidden/);
  assert.match(html, /<th[^>]*data-column="route"[^>]*data-priority="3"[^>]*class="[^"]*@max-7xl:hidden/);
  assert.doesNotMatch(html.match(/<th[^>]*data-column="name"[^>]*>/)[0], /hidden/);
  assert.match(html, /<th[^>]*data-column="name"[^>]*><div aria-hidden="true" style="min-width:12rem"><\/div>/, 'el ancho mínimo, dentro de la cabecera');
  assert.match(html, /<th[^>]*data-column="name"[^>]*class="[^"]*w-full/, 'la columna que crece se queda con el sobrante');
  assert.match(html, /<td class="[^"]*w-full max-w-0[^"]*">Foto borrosa<\/td>/, 'y su celda recorta en lugar de ensanchar la tabla');
  assert.equal(count(html, '@max-7xl:hidden'), 1 + 3, 'la cabecera y cada celda de la columna');
});

test('DataTable ordena en cliente con el orden controlado y marca aria-sort en la columna principal', () => {
  const sort = { value: [{ id: 'severity', desc: true }], onChange: () => {} };
  const html = table({ sort });
  assert.deepEqual(rowOrder(html), ['b', 'a', 'c'], 'Crítica, Media, Baja');
  assert.equal(count(html, 'aria-sort='), 1);
  assert.match(html, /<th[^>]*data-column="severity"[^>]*aria-sort="descending"/);
  assert.match(html, /<th[^>]*data-column="name"[^>]*>(?:<div[^>]*><\/div>)?<button type="button"/, 'cada cabecera ordenable es un botón');
  assert.doesNotMatch(html.match(/<th[^>]*data-column="actions"[^>]*>[\s\S]*?<\/th>/)[0], /<button/);

  const asc = table({ sort: { value: [{ id: 'name', desc: false }], onChange: () => {} } });
  assert.deepEqual(rowOrder(asc), ['a', 'b', 'c']);
  assert.match(asc, /data-column="name"[^>]*aria-sort="ascending"/);
});

test('DataTable: la fila se enfoca con Tab y se abre con el teclado; la abierta lleva aria-selected', () => {
  const html = table({ onRowOpen: () => {}, selectedRowId: 'b', rowLabel: (row) => `Abrir ${row.name}` });
  const rows = html.match(/<tr[^>]*data-row-id="[^"]+"[^>]*>/g);
  assert.equal(rows.length, 3);
  for (const row of rows) assert.match(row, /tabindex="0"/);
  assert.match(html, /<tr[^>]*data-row-id="b"[^>]*aria-selected="true"[^>]*aria-label="Abrir Huella distinta"/);
  assert.match(html, /<tr[^>]*data-row-id="a"[^>]*aria-selected="false"/);
  const source = readFileSync(new URL('../src/components/ui/data-table.tsx', import.meta.url), 'utf8');
  assert.match(source, /event\.key === 'Enter' \|\| event\.key === ' '/);

  const readOnly = table({});
  assert.doesNotMatch(readOnly, /tabindex="0"|aria-selected/, 'sin onRowOpen la fila no es interactiva');
});

test('DataTable: una sola paginación, "Mostrando x–y de n", que corta en cliente', () => {
  const pagination = { pageIndex: 1, pageSize: 2, pageSizeOptions: [2, 10], mode: 'client', onChange: () => {} };
  const html = table({ pagination, sort: { value: [{ id: 'severity', desc: true }], onChange: () => {} } });
  assert.deepEqual(rowOrder(html), ['c'], 'la página 2 de la lista ya ordenada');
  assert.match(html, /<nav aria-label="Paginación"/);
  assert.match(html, /Mostrando 3–3 de 3/);
  assert.match(html, /Página 2 de 2/);
  assert.match(html, /<button type="button"[^>]*disabled=""[^>]*>Siguiente/);
  assert.match(html, /<label[^>]*><span[^>]*>Filas por página<\/span><select/, 'el selector tiene nombre');

  const beyond = table({ pagination: { ...pagination, pageIndex: 9 } });
  assert.match(beyond, /Página 2 de 2/, 'una página fuera de rango se acota a la última');
  assert.equal(pageSummary(0, 20, 45), 'Mostrando 1–20 de 45');
  assert.equal(pageSummary(2, 20, 45), 'Mostrando 41–45 de 45');
  assert.equal(pageSummary(0, 20, 0), 'Mostrando 0 de 0');
});

test('DataTable con una sección degradada: las filas y el aviso con el nombre de la sección', () => {
  const degraded = [{ section: 'fleet', reason: 'fleet-service no responde (HTTP 503)' }];
  const html = table({ view: okView(tableRows, { degraded }), sectionLabels: { fleet: 'Vehículos y rutas' } });
  assert.equal(count(html, 'data-row-id'), 3);
  assert.match(html, /data-notice="degraded"/);
  assert.match(html, /Vehículos y rutas:<\/span> fleet-service no responde/);
});

test('DataTable en refetch conserva las filas, con aria-busy y una barra fina (R5.4, U30)', () => {
  const html = table({ view: okView(tableRows, { refreshing: true }) });
  assert.equal(count(html, 'data-row-id'), 3);
  assert.match(html, /data-view="ok"[^>]*aria-busy="true"/);
  assert.doesNotMatch(html, /animate-pulse rounded-md bg-surface-muted/, 'sin skeleton en lugar de filas');
});

test('DataTable sin red y sin datos: "Sin conexión" con Reintentar, nunca un vacío', () => {
  const html = table({ view: { status: 'offline' }, onRetry: () => {} });
  assert.match(html, /data-empty="unavailable"/);
  assert.match(html, /Sin conexión/);
  assert.match(html, /Reintentar/);
  assert.doesNotMatch(html, /Ninguna alerta abierta|<table/);
});

test('DataTable con error y datos previos: los datos y el aviso "No se pudo actualizar"', () => {
  const html = table({ view: { status: 'error', error: new Error('503'), data: tableRows, updatedAt: Date.now() - 180_000 }, onRetry: () => {} });
  assert.equal(count(html, 'data-row-id'), 3);
  assert.match(html, /No se pudo actualizar/);
});

test('el botón de peligro usa el texto del tono crítico, con contraste AA (axe color-contrast)', async () => {
  const { Button } = await vite.ssrLoadModule('/src/components/ui/button.tsx');
  const html = render(Button, { variant: 'danger' }, 'Eliminar');
  assert.match(html, /text-status-critical-fg/);
  assert.doesNotMatch(html, /#EF4444/i);
});
