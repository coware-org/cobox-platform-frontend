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

// Cambio intencional (Ola 0, F0.6): antes este test fijaba que, sin conteo del BFF, el KPI caia al
// largo de la lista. Esas listas son muestras (openIncidents trae como mucho 10), asi que con 25
// incidentes abiertos el dashboard decia "10", y con la lista vacia decia "0" aunque no supiera nada.
// Ahora un conteo ausente es un KPI desconocido (null, "No disponible"), nunca list.length.
test('sin conteos del BFF los KPIs quedan desconocidos y no caen al largo de la muestra', () => {
  const kpis = dashboardKpis(dashboard({}, { openIncidents: Array.from({ length: 10 }, (_, i) => ({
    id: i, incidentId: `INC-${i}`, type: null, severity: 'HIGH', status: 'OPEN', reportedAt: null, responsibleUserId: null,
  })) }));
  assert.equal(kpis.activeRoutes, null);
  assert.equal(kpis.openIncidents, null);
  assert.equal(kpis.unassignedRoutes, null);
  assert.deepEqual(kpis.unassignedRouteList, []);
  assert.ok(kpis.reasons.activeRoutes);
  assert.ok(kpis.reasons.openIncidents);
  assert.ok(kpis.reasons.unassignedRoutes);
});

test('un conteo de cero es un dato, no una ausencia', () => {
  const kpis = dashboardKpis(dashboard({ activeRoutesCount: 0, unassignedRoutesCount: 0 }, { openIncidentsCount: 0 }));
  assert.equal(kpis.activeRoutes, 0);
  assert.equal(kpis.unassignedRoutes, 0);
});
