import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Truck } from 'lucide-react';
import { vite } from './helpers/vite.mjs';

const { DashboardPage, DashboardSkeleton } = await vite.ssrLoadModule('/src/features/dashboard/pages/DashboardPage.tsx');
const { KpiCard } = await vite.ssrLoadModule('/src/components/ui/kpi-card.tsx');
const { notMeasured, value } = await vite.ssrLoadModule('/src/lib/measured.ts');
const { StatusBadge } = await vite.ssrLoadModule('/src/components/ui/status-badge.tsx');
const { DashboardStatusChart } = await vite.ssrLoadModule('/src/features/dashboard/components/DashboardStatusChart.tsx');

const dashboard = (overrides = {}) => ({
  generatedAt: '2026-11-29T10:00:00Z',
  fleet: { totalVehicles: 4, totalDrivers: 3, totalRoutes: 2, vehiclesByStatus: { OPERATIONAL: 4 }, driversByStatus: {},
    routesByStatus: { IN_PROGRESS: 1, PLANNED: 1 }, activeRoutes: [], activeRoutesCount: 1, unassignedRoutesCount: 0, unassignedRoutes: [] },
  deliveries: { totalOrders: 0, ordersByStatus: {}, recentOrders: [] },
  incidents: { totalIncidents: 0, incidentsByStatus: {}, incidentsBySeverity: {}, openIncidents: [], openIncidentsCount: 0 },
  maintenance: { totalOpenWork: 0, ordersByStatus: {}, openOrders: [] },
  degradedSections: [],
  ...overrides,
});

function renderPage(data) {
  const client = new QueryClient();
  client.setQueryData(['dashboard', 'operations'], data);
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/dashboard'] },
    createElement(QueryClientProvider, { client }, createElement(DashboardPage))));
  client.clear();
  return html;
}

const count = (html, pattern) => html.match(new RegExp(pattern, 'g'))?.length ?? 0;
// El dashboard pinta sus KPI con la primitiva `KpiCard`: el null del BFF llega como `not_measured`.
const kpi = ({ value: count, unavailableReason }) => renderToStaticMarkup(createElement(KpiCard, {
  id: 'open-maintenance', title: 'Mantenimiento', detail: 'Trabajos abiertos', icon: Truck,
  value: count === null ? notMeasured(unavailableReason) : value(count),
}));

test('un KPI null se pinta como "—" y "No disponible" con el motivo; un 0 es un 0 normal', () => {
  const unavailable = kpi({ value: null, unavailableReason: 'maintenance-service esta caido' });
  assert.match(unavailable, /—/);
  assert.match(unavailable, /No disponible/);
  assert.match(unavailable, /maintenance-service esta caido/);
  assert.doesNotMatch(unavailable, />0</);

  const zero = kpi({ value: 0 });
  assert.match(zero, />0</);
  assert.match(zero, /Trabajos abiertos/);
  assert.doesNotMatch(zero, /No disponible|—/);
});

test('una seccion degradada muestra un aviso y "No disponible" en vez de ceros', () => {
  const reason = 'maintenance-service esta caido o no responde (HTTP 503)';
  const html = renderPage(dashboard({ degradedSections: [{ section: 'maintenance', reason }] }));
  assert.match(html, /role="alert"/);
  assert.match(html, /Mantenimiento/);
  assert.ok(count(html, reason.replace(/[()]/g, '\\$&')) >= 2, 'el motivo aparece en el aviso y en los widgets');
  assert.doesNotMatch(html, /No hay trabajos de mantenimiento abiertos/);
  assert.doesNotMatch(html, /No hay informacion disponible/);
});

test('mantenimiento vacio de verdad: un solo mensaje de vacio, sin "No disponible"', () => {
  const html = renderPage(dashboard());
  assert.doesNotMatch(html, /role="alert"/);
  assert.doesNotMatch(html, /No disponible/);
  assert.doesNotMatch(html, /No hay informacion disponible|Sin estados de/);
  assert.equal(count(html, 'No hay trabajos de mantenimiento abiertos\\.'), 2, 'grafica y lista dicen lo mismo');
});

test('sin conteo de rutas sin asignar el KPI se muestra como no disponible, no se oculta', () => {
  const data = dashboard();
  delete data.fleet.unassignedRoutesCount;
  delete data.fleet.unassignedRoutes;
  const html = renderPage(data);
  assert.match(html, /Rutas sin asignar/);
  assert.match(html, /No disponible/);
});

test('la grafica distingue vacio de no disponible y no ocupa 224 px para decirlo', () => {
  const empty = renderToStaticMarkup(createElement(DashboardStatusChart, {
    title: 'Mantenimiento por estado', data: { OPEN: 0 }, order: ['OPEN', 'SCHEDULED'], emptyMessage: 'No hay trabajos de mantenimiento abiertos.',
  }));
  assert.match(empty, /No hay trabajos de mantenimiento abiertos/);
  assert.doesNotMatch(empty, /recharts|No disponible/);

  const unavailable = renderToStaticMarkup(createElement(DashboardStatusChart, {
    title: 'Mantenimiento por estado', data: {}, order: ['OPEN'], emptyMessage: 'No hay trabajos.', unavailableReason: 'caido',
  }));
  assert.match(unavailable, /No disponible/);
  assert.match(unavailable, /caido/);
  assert.doesNotMatch(unavailable, /No hay trabajos/);
});

test('HIGH y CRITICAL se distinguen por color, texto e icono; CANCELLED es neutro', () => {
  // El dashboard usa el badge único con el dominio de cada valor (ux-foundations R2.5).
  const badge = (value, domain = 'incident.severity') => renderToStaticMarkup(createElement(StatusBadge, { domain, value }));
  const high = badge('HIGH');
  const critical = badge('CRITICAL');
  assert.match(high, /text-status-warning-fg/);
  assert.match(high, /Alta/);
  assert.match(high, /<svg/);
  assert.match(critical, /text-status-critical-fg/);
  assert.match(critical, /Crítica/);
  assert.match(critical, /<svg/);
  assert.doesNotMatch(badge('CANCELLED', 'route.status'), /critical/);
  assert.match(badge('CANCELLED', 'route.status'), /text-status-neutral-fg/);
  for (const [value, domain] of [['HIGH'], ['CRITICAL'], ['MEDIUM'], ['OPEN', 'incident.status'], ['ESCALATED', 'incident.status'], ['CANCELLED', 'route.status']]) {
    assert.doesNotMatch(badge(value, domain), /#EF4444|#D97706/i, value);
  }
});

test('el skeleton y el contenido mantienen KPI, listas y gráficas en el mismo orden', () => {
  const html = renderToStaticMarkup(createElement(DashboardSkeleton));
  assert.match(html, /lg:grid-cols-4/);
  assert.equal(count(html, 'h-32'), 7);
  assert.equal(count(html, 'h-36'), 5);
  assert.equal(count(html, 'h-52'), 5);
  const populated = renderPage(dashboard());
  assert.match(populated, /lg:grid-cols-4/);
  assert.ok(populated.indexOf('Rutas activas</h2>') < populated.indexOf('Vehículos por estado</h2>'));
});
