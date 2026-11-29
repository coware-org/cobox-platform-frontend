import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dashboardKpis } from '../src/features/dashboard/utils/dashboardKpis.ts';
import type { OperationsDashboard, RouteSummary } from '../src/features/dashboard/types/index.ts';

const route = (id: number, driverId: number | null): RouteSummary => ({
  id, title: null, vehicleId: null, driverId, orderIds: [], finishedOrderIds: [], status: 'PLANNED',
});

const dashboard = (fleet: Partial<OperationsDashboard['fleet']>, incidents: Partial<OperationsDashboard['incidents']>): OperationsDashboard => ({
  generatedAt: '2026-11-29T10:00:00Z',
  fleet: { totalVehicles: 0, totalDrivers: 0, totalRoutes: 25, vehiclesByStatus: {}, driversByStatus: {}, routesByStatus: {},
    activeRoutes: Array.from({ length: 10 }, (_, i) => route(i, 1)), ...fleet },
  deliveries: { totalOrders: 0, ordersByStatus: {}, recentOrders: [] },
  incidents: { totalIncidents: 30, incidentsByStatus: {}, incidentsBySeverity: {},
    openIncidents: [], ...incidents },
  maintenance: { totalOpenWork: 0, ordersByStatus: {}, openOrders: [] },
  degradedSections: [],
});

test('los KPIs usan los conteos reales y no el largo de las muestras', () => {
  const kpis = dashboardKpis(dashboard(
    { activeRoutesCount: 23, unassignedRoutesCount: 2, unassignedRoutes: [route(40, null), route(41, null)] },
    { openIncidentsCount: 25 },
  ));
  assert.equal(kpis.activeRoutes, 23);
  assert.equal(kpis.openIncidents, 25);
  assert.equal(kpis.unassignedRoutes, 2);
  assert.deepEqual(kpis.unassignedRouteList.map((r) => r.id), [40, 41]);
});

test('sin conteos del BFF cae al largo de la lista y deja desconocidas las rutas sin asignar', () => {
  const kpis = dashboardKpis(dashboard({}, { openIncidents: [] }));
  assert.equal(kpis.activeRoutes, 10);
  assert.equal(kpis.openIncidents, 0);
  assert.equal(kpis.unassignedRoutes, null);
  assert.deepEqual(kpis.unassignedRouteList, []);
});

test('un conteo de cero es un dato, no una ausencia', () => {
  const kpis = dashboardKpis(dashboard({ activeRoutesCount: 0, unassignedRoutesCount: 0 }, { openIncidentsCount: 0 }));
  assert.equal(kpis.activeRoutes, 0);
  assert.equal(kpis.unassignedRoutes, 0);
});
