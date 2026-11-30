import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  assignableRoutesForDriver,
  assignableVehicles,
  assignmentAvailability,
  buildPlan,
  canDriverTakeRoute,
  candidateOrdersForRoute,
  candidateRoutesForOrder,
} from '../src/features/routes/services/routeAssignmentPlan.ts';
import type { RouteAssignmentSnapshot } from '../src/features/routes/services/routeAssignmentPlan.ts';
import { routeLoad } from '../src/features/routes/services/routeCapacity.ts';
import { toVehicle } from '../src/features/vehicles/services/vehicleMapper.ts';
import type { OrderStatus, RouteStatus } from '../src/features/routes/types/index.ts';
import type { DriverStatus } from '../src/features/drivers/types/index.ts';

function route(overrides: Partial<RouteAssignmentSnapshot> = {}): RouteAssignmentSnapshot {
  return {
    id: '1',
    status: 'PLANNED' as RouteStatus,
    vehicleId: null,
    driverId: null,
    orderIds: [],
    finishedOrderIds: [],
    ...overrides,
  };
}

function order(id: string, status: string, weightKg: number | null = 10) {
  return { id, status: status as OrderStatus, weightKg };
}

// El backend aun no modela CANCELLED en el tipo del front, pero puede llegar.
const CANCELLED = 'CANCELLED' as RouteStatus;

// --- 1. Ordenes que ya estan en otra ruta activa ---------------------------

test('las candidatas excluyen las ordenes que ya estan en otra ruta activa', () => {
  const routes = [
    route({ id: '1' }),
    route({ id: '2', status: 'PLANNED' as RouteStatus, orderIds: ['20'] }),
    route({ id: '3', status: 'IN_PROGRESS' as RouteStatus, orderIds: ['30'] }),
    route({ id: '4', status: 'COMPLETED' as RouteStatus, orderIds: ['40'] }),
  ];

  const candidates = candidateOrdersForRoute(
    [order('20', 'READY_FOR_DISPATCH'), order('30', 'READY_FOR_DISPATCH'), order('40', 'READY_FOR_DISPATCH'), order('50', 'RECEIVED')],
    routes[0],
    routes,
  );

  assert.deepEqual(candidates.map((item) => item.id), ['40', '50']);
});

test('la propia ruta no cuenta como otra ruta activa', () => {
  const own = route({ id: '1', orderIds: [] });
  const candidates = candidateOrdersForRoute([order('10', 'READY_FOR_DISPATCH')], own, [own]);

  assert.deepEqual(candidates.map((item) => item.id), ['10']);
});

// --- 2 y 3. Disponibilidad de vehiculo, conductor y ordenes -----------------

test('una ruta planificada sin recursos admite asignar todo', () => {
  assert.deepEqual(assignmentAvailability(route()), { canEditOrders: true, canEditVehicle: true, canEditDriver: true });
});

test('si la ruta ya tiene vehiculo o conductor no se ofrece cambiarlo', () => {
  assert.deepEqual(assignmentAvailability(route({ vehicleId: '7' })), {
    canEditOrders: true,
    canEditVehicle: false,
    canEditDriver: true,
  });
  assert.deepEqual(assignmentAvailability(route({ driverId: '3' })), {
    canEditOrders: true,
    canEditVehicle: true,
    canEditDriver: false,
  });
});

test('en una ruta en progreso solo se pueden agregar ordenes', () => {
  assert.deepEqual(assignmentAvailability(route({ status: 'IN_PROGRESS' as RouteStatus })), {
    canEditOrders: true,
    canEditVehicle: false,
    canEditDriver: false,
  });
});

test('una ruta completada o cancelada no admite ninguna asignacion', () => {
  const none = { canEditOrders: false, canEditVehicle: false, canEditDriver: false };
  assert.deepEqual(assignmentAvailability(route({ status: 'COMPLETED' as RouteStatus })), none);
  assert.deepEqual(assignmentAvailability(route({ status: CANCELLED })), none);
});

test('las rutas para una orden excluyen las canceladas', () => {
  const routes = [route({ id: '1' }), route({ id: '2', status: CANCELLED }), route({ id: '3', status: 'IN_PROGRESS' as RouteStatus })];

  assert.deepEqual(candidateRoutesForOrder(routes, '50').map((item) => item.id), ['1', '3']);
});

test('si la orden ya esta en una ruta activa ninguna otra ruta la acepta', () => {
  const routes = [route({ id: '1' }), route({ id: '2', orderIds: ['50'] }), route({ id: '3', status: 'IN_PROGRESS' as RouteStatus })];

  assert.deepEqual(candidateRoutesForOrder(routes, '50'), []);
});

test('una orden que solo figura en una ruta completada sigue pudiendo ir a otra ruta', () => {
  const routes = [route({ id: '1' }), route({ id: '2', status: 'COMPLETED' as RouteStatus, orderIds: ['50'] })];

  assert.deepEqual(candidateRoutesForOrder(routes, '50').map((item) => item.id), ['1']);
});

// --- 4. Capacidad -------------------------------------------------------------

test('la carga suma las ordenes actuales y las seleccionadas contra la capacidad', () => {
  const load = routeLoad({
    routeOrderIds: ['1'],
    finishedOrderIds: [],
    selectedOrderIds: ['1', '2'],
    orders: [order('1', 'READY_FOR_DISPATCH', 300), order('2', 'RECEIVED', 200)],
    capacityKg: 1000,
  });

  assert.deepEqual(load, { kind: 'KNOWN', loadKg: 500, capacityKg: 1000, exceeded: false });
});

test('la carga marca el exceso de capacidad', () => {
  const load = routeLoad({
    routeOrderIds: [],
    finishedOrderIds: [],
    selectedOrderIds: ['1'],
    orders: [order('1', 'READY_FOR_DISPATCH', 1200)],
    capacityKg: 1000,
  });

  assert.equal(load.kind, 'KNOWN');
  assert.equal(load.kind === 'KNOWN' && load.exceeded, true);
});

test('las ordenes ya entregadas no cuentan en la carga', () => {
  const load = routeLoad({
    routeOrderIds: ['1', '2'],
    finishedOrderIds: ['1'],
    selectedOrderIds: [],
    orders: [order('1', 'DELIVERED', 900), order('2', 'IN_TRANSIT', 100)],
    capacityKg: 500,
  });

  assert.deepEqual(load, { kind: 'KNOWN', loadKg: 100, capacityKg: 500, exceeded: false });
});

test('sin vehiculo no hay capacidad con la que comparar', () => {
  const load = routeLoad({ routeOrderIds: [], finishedOrderIds: [], selectedOrderIds: [], orders: [], capacityKg: undefined });

  assert.deepEqual(load, { kind: 'NO_VEHICLE', loadKg: 0 });
});

test('una capacidad nula es desconocida, nunca cero', () => {
  const load = routeLoad({
    routeOrderIds: [],
    finishedOrderIds: [],
    selectedOrderIds: ['1'],
    orders: [order('1', 'READY_FOR_DISPATCH', 100)],
    capacityKg: null,
  });

  assert.deepEqual(load, { kind: 'UNKNOWN', loadKg: 100, capacityKg: null, missingWeightOrderIds: [] });
});

test('un peso nulo o una orden desconocida dejan la carga desconocida', () => {
  const load = routeLoad({
    routeOrderIds: ['9'],
    finishedOrderIds: [],
    selectedOrderIds: ['1', '2'],
    orders: [order('1', 'READY_FOR_DISPATCH', null), order('2', 'READY_FOR_DISPATCH', 50)],
    capacityKg: 1000,
  });

  assert.deepEqual(load, { kind: 'UNKNOWN', loadKg: null, capacityKg: 1000, missingWeightOrderIds: ['9', '1'] });
});

// --- 5. Vehiculos sin estado no son asignables ------------------------------

test('un vehiculo sin estado no se considera operativo para asignar', () => {
  const vehicles = [toVehicle({ id: 1, plateNumber: 'A', capacityKg: 100 }), toVehicle({ id: 2, plateNumber: 'B', capacityKg: 100, vehicleStatus: 'OPERATIONAL' })];

  assert.deepEqual(assignableVehicles(vehicles, route()).map((vehicle) => vehicle.id), ['2']);
});

// --- 6. Panel de conductor ----------------------------------------------------

test('solo un conductor disponible puede tomar una ruta', () => {
  assert.equal(canDriverTakeRoute('AVAILABLE' as DriverStatus), true);
  for (const status of ['ON_ROUTE', 'ON_BREAK', 'UNAVAILABLE', 'ASSIGNED', 'OFFLINE']) {
    assert.equal(canDriverTakeRoute(status as DriverStatus), false, status);
  }
});

test('las rutas para un conductor son las planificadas sin conductor', () => {
  const routes = [
    route({ id: '1' }),
    route({ id: '2', driverId: '9' }),
    route({ id: '3', driverId: '4' }),
    route({ id: '4', status: 'IN_PROGRESS' as RouteStatus }),
    route({ id: '5', status: CANCELLED }),
  ];

  assert.deepEqual(assignableRoutesForDriver(routes).map((item) => item.id), ['1']);
});

// --- 8. PROCESSING no es asignable --------------------------------------------

test('las ordenes en PROCESSING no son candidatas ni entran en el plan', () => {
  assert.deepEqual(candidateOrdersForRoute([order('1', 'PROCESSING')], route()), []);

  const plan = buildPlan(route(), { orderIds: ['1', '2'], vehicleId: '', driverId: '', startRoute: false }, [
    order('1', 'PROCESSING'),
    order('2', 'RECEIVED'),
  ]);

  assert.deepEqual(plan.orderIdsToMarkReady, ['2']);
  assert.deepEqual(plan.orderIdsToAdd, ['2']);
});
