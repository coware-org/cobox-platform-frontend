import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dashboardKpis } from '../src/features/dashboard/utils/dashboardKpis.ts';
import type { OperationsDashboard } from '../src/features/dashboard/types/index.ts';

// Lo que devuelve el BFF cuando un servicio cae: ceros (long primitivo) y el fallo en degradedSections
// (DesktopAggregationQueryServiceImpl: optionalSection("fleet" | "deliveries" | "incidents" | "maintenance")).
const zeros = (degradedSections: OperationsDashboard['degradedSections']): OperationsDashboard => ({
  generatedAt: '2026-11-29T10:00:00Z',
  fleet: { totalVehicles: 0, totalDrivers: 0, totalRoutes: 0, vehiclesByStatus: {}, driversByStatus: {}, routesByStatus: {},
    activeRoutes: [], activeRoutesCount: 0, unassignedRoutesCount: 0, unassignedRoutes: [] },
  deliveries: { totalOrders: 0, ordersByStatus: {}, recentOrders: [] },
  incidents: { totalIncidents: 0, incidentsByStatus: {}, incidentsBySeverity: {}, openIncidents: [], openIncidentsCount: 0 },
  maintenance: { totalOpenWork: 0, ordersByStatus: {}, openOrders: [] },
  degradedSections,
});

test('una seccion degradada pasa sus KPIs a null con el motivo aunque el BFF envie 0', () => {
  const reason = 'fleet-service esta caido o no responde (HTTP 503)';
  const kpis = dashboardKpis(zeros([{ section: 'fleet', reason }]));
  for (const key of ['totalVehicles', 'totalDrivers', 'totalRoutes', 'activeRoutes', 'unassignedRoutes'] as const) {
    assert.equal(kpis[key], null, key);
    assert.equal(kpis.reasons[key], reason, key);
  }
  assert.equal(kpis.unavailableSections.fleet, reason);
});

test('las secciones sanas conservan su cero real', () => {
  const kpis = dashboardKpis(zeros([{ section: 'maintenance', reason: 'maintenance-service esta caido o no responde (HTTP 500)' }]));
  assert.equal(kpis.openMaintenance, null);
  assert.equal(kpis.totalVehicles, 0);
  assert.equal(kpis.activeRoutes, 0);
  assert.equal(kpis.totalOrders, 0);
  assert.equal(kpis.openIncidents, 0);
  assert.equal(kpis.reasons.totalVehicles, undefined);
  assert.deepEqual(Object.keys(kpis.unavailableSections), ['maintenance']);
});

test('cada seccion del BFF apaga solo sus KPIs', () => {
  const kpis = dashboardKpis(zeros([
    { section: 'deliveries', reason: 'a' },
    { section: 'incidents', reason: 'b' },
  ]));
  assert.equal(kpis.totalOrders, null);
  assert.equal(kpis.openIncidents, null);
  assert.equal(kpis.totalIncidents, null);
  assert.equal(kpis.openMaintenance, 0);
  assert.equal(kpis.totalVehicles, 0);
});

test('una seccion degradada no ofrece muestras de rutas sin asignar', () => {
  const data = zeros([{ section: 'fleet', reason: 'caido' }]);
  data.fleet.unassignedRoutes = [{ id: 1, title: null, vehicleId: null, driverId: null, orderIds: [], finishedOrderIds: [], status: 'PLANNED' }];
  assert.deepEqual(dashboardKpis(data).unassignedRouteList, []);
});

test('entradas de degradedSections mal formadas se ignoran y dos fallos de la misma seccion se juntan', () => {
  const data = zeros([{ section: 'fleet', reason: 'uno' }, { section: 'fleet', reason: 'dos' }]);
  (data.degradedSections as unknown[]).push({ section: 'incidents' }, null);
  const kpis = dashboardKpis(data);
  assert.equal(kpis.unavailableSections.fleet, 'uno · dos');
  assert.equal(kpis.openIncidents, 0);
});

test('sin degradedSections en la respuesta todo se considera disponible', () => {
  const data = zeros([]);
  delete (data as Partial<OperationsDashboard>).degradedSections;
  assert.equal(dashboardKpis(data).totalVehicles, 0);
});
