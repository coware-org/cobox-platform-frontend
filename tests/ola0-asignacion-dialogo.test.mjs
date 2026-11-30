import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

const { RouteAssignmentDialog } = await vite.ssrLoadModule('/src/features/routes/components/RouteAssignmentDialog.tsx');

function route(overrides = {}) {
  return { id: '1', title: 'Ruta 1', status: 'PLANNED', vehicleId: null, driverId: null, orderIds: [], finishedOrderIds: [], ...overrides };
}

function order(id, status = 'READY_FOR_DISPATCH', weightKg = 100) {
  return {
    id,
    status,
    weightKg,
    city: 'Lima',
    country: 'PE',
    addressLine: `Av. ${id}`,
    assignment: { routeId: null },
  };
}

const vehicles = [
  { id: '7', plateNumber: 'AAA-111', capacityKg: 1000, status: 'ON_ROUTE' },
  { id: '8', plateNumber: 'BBB-222', capacityKg: null, status: 'OPERATIONAL' },
  { id: '9', plateNumber: 'CCC-333', capacityKg: 500, status: null },
];
const drivers = [{ id: '3', email: 'c@test', fullName: 'Ana Ruiz', licenceNumber: 'L3', status: 'ON_ROUTE' }];

function render(props) {
  return renderToStaticMarkup(
    createElement(RouteAssignmentDialog, {
      open: true,
      route: null,
      routes: [],
      lockedOrderId: null,
      vehicles,
      drivers,
      orders: [],
      isSubmitting: false,
      warnings: [],
      failure: null,
      appliedOrderIds: [],
      onSelectedRouteChange: () => {},
      onSelectedVehicleChange: () => {},
      onSelectedDriverChange: () => {},
      onDismissWarnings: () => {},
      onClose: () => {},
      onSubmit: () => {},
      ...props,
    }),
  );
}

test('con vehiculo y conductor asignados se muestran en solo lectura', () => {
  const fixed = route({ vehicleId: '7', driverId: '3', orderIds: ['10'] });
  const html = render({ route: fixed, routes: [fixed], orders: [order('10', 'READY_FOR_DISPATCH', 300)] });

  assert.doesNotMatch(html, /id="route-assignment-vehicle"/);
  assert.doesNotMatch(html, /id="route-assignment-driver"/);
  assert.match(html, /AAA-111/);
  assert.match(html, /Cambiar el vehiculo asignado aun no esta disponible/);
  assert.match(html, /Ana Ruiz - L3/);
  assert.match(html, /Cambiar el conductor asignado aun no esta disponible/);
  assert.match(html, /Carga de la ruta/);
});

test('el selector de vehiculos no muestra 0 kg ni ofrece vehiculos sin estado', () => {
  const html = render({ route: route(), routes: [route()] });

  assert.match(html, /id="route-assignment-vehicle"/);
  assert.match(html, /BBB-222 \(—\)/);
  assert.doesNotMatch(html, /CCC-333/);
  assert.doesNotMatch(html, /0 kg\)/);
});

test('un vehiculo sin capacidad registrada deja la capacidad como desconocida', () => {
  const fixed = route({ vehicleId: '8', orderIds: ['10'] });
  const html = render({ route: fixed, routes: [fixed], orders: [order('10')] });

  assert.match(html, /Capacidad desconocida/);
  assert.match(html, /El vehiculo no tiene capacidad registrada/);
});

test('en una ruta en progreso solo se ofrecen ordenes y se ocultan las de otra ruta activa', () => {
  const inProgress = route({ status: 'IN_PROGRESS' });
  const other = route({ id: '2', orderIds: ['20'] });
  const html = render({ route: inProgress, routes: [inProgress, other], orders: [order('10'), order('20')] });

  assert.match(html, /La ruta ya no esta planificada: no admite asignar vehiculo/);
  assert.match(html, /La ruta ya no esta planificada: no admite asignar conductor/);
  assert.match(html, /Orden #10/);
  assert.doesNotMatch(html, /Orden #20/);
});
