import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDriverNameIndex } from '../src/lib/domain/entities.ts';
import * as driverNames from '../src/features/reports/model/driverNames.ts';

// R11.2, R11.5 — nombres humanos con los datos que ya expone el backend.

test('reports/model/driverNames reexporta el índice de conductores de lib/domain', () => {
  assert.equal(driverNames.buildDriverNameIndex, buildDriverNameIndex);
  const index = buildDriverNameIndex(
    [{ id: '7', email: 'Ana@CoBox.pe' }, { id: '8', email: 'luis@cobox.pe' }, { id: '9', email: null }],
    [{ email: 'ana@cobox.pe', firstName: 'Ana', lastName: 'Rojas' }],
  );
  assert.deepEqual([...index], [['7', 'Ana Rojas'], ['8', 'luis@cobox.pe']]);
});

import {
  ENTITY_ROUTES_READY,
  entityHref,
  entityLinkHref,
  entityOptions,
  filterEntityOptions,
  resolveEntityName,
  toUserSources,
  type EntitySources,
} from '../src/lib/domain/entities.ts';

const SUBJECT = 'google-oauth2|100508715177471048649';

const sources: EntitySources = {
  vehicles: [
    { id: '10', plateNumber: 'DMW-219' },
    { id: '11', plateNumber: 'Vehiculo #11' }, // relleno del mapper de fleet: no es una placa
    { id: '12', plateNumber: '  ' },
  ],
  drivers: [
    { id: '1', email: 'ana@cobox.pe', fullName: null },
    { id: '2', email: 'luis@cobox.pe', fullName: null },
    { id: '3', email: '', fullName: null },
  ],
  users: [
    { id: '41', auth0Subject: SUBJECT, email: 'ANA@cobox.pe', firstName: 'Ana', lastName: 'Rojas' },
    { id: '42', auth0Subject: 'auth0|6650c0f1', email: 'gestor@cobox.pe', firstName: null, lastName: null },
  ],
  routes: [{ id: '5', title: 'Lima Norte - mañana' }, { id: '6', title: 'Ruta #6' }],
  orders: [{ id: '9', addressLine: 'Av. Arequipa 1450', city: 'Lima' }, { id: '8', addressLine: null, city: 'Lima' }],
};

const allNames = (kind: Parameters<typeof resolveEntityName>[0], refs: (string | null)[]) =>
  refs.map((ref) => resolveEntityName(kind, ref, sources));

test('entityHref: el detalle de cada tipo por su parámetro de URL (R10.2); el usuario no tiene página', () => {
  assert.equal(entityHref('vehicle', '10'), '/vehicles?vehicleId=10');
  assert.equal(entityHref('driver', '1'), '/drivers?driverId=1');
  assert.equal(entityHref('route', '5'), '/routes?routeId=5');
  assert.equal(entityHref('order', '9'), '/orders?orderId=9');
  assert.equal(entityHref('alert', 'a b'), '/smartvision?alertId=a%20b');
  assert.equal(entityHref('incident', 'i-1'), '/incidents?incidentId=i-1');
  assert.equal(entityHref('evidence', 'e-1'), '/evidence-analyses?evidenceId=e-1');
  assert.equal(entityHref('maintenanceOrder', '3'), '/maintenance?maintenanceOrderId=3');
  assert.equal(entityHref('user', '41'), null);
});

test('entityLinkHref solo enlaza a las pantallas que ya leen su parámetro (ENTITY_ROUTES_READY)', () => {
  assert.deepEqual([...ENTITY_ROUTES_READY].sort(), ['alert', 'driver', 'evidence', 'incident', 'maintenanceOrder', 'order', 'route', 'vehicle']);
  assert.equal(entityLinkHref('maintenanceOrder', '3'), '/maintenance?maintenanceOrderId=3');
  assert.equal(entityLinkHref('alert', 'a-1'), '/smartvision?alertId=a-1');
  assert.equal(entityLinkHref('vehicle', '10'), '/vehicles?vehicleId=10');
  assert.equal(entityLinkHref('driver', '1'), '/drivers?driverId=1');
  assert.equal(entityLinkHref('incident', ''), null);
});

test('vehículo: la placa; sin placa, "Vehículo 10 (sin placa)", nunca el relleno "#"', () => {
  assert.deepEqual(
    allNames('vehicle', ['10', '11', '12', '99']).map(({ name, known }) => [name, known]),
    [['DMW-219', true], ['Vehículo 11 (sin placa)', false], ['Vehículo 12 (sin placa)', false], ['Vehículo 99 (sin placa)', false]],
  );
});

test('conductor: el nombre de iam por correo; sin usuario, el correo; sin nada, sin "#"', () => {
  assert.deepEqual(resolveEntityName('driver', '1', sources), { name: 'Ana Rojas', secondary: 'ana@cobox.pe', known: true });
  const noUser = resolveEntityName('driver', '2', sources);
  assert.equal(noUser.name, 'Conductor sin nombre (luis@cobox.pe)');
  assert.equal(noUser.known, false);
  assert.equal(resolveEntityName('driver', '3', sources).name, 'Conductor 3 (sin nombre)');
  assert.equal(resolveEntityName('driver', '77', {}).name, 'Conductor 77 (sin nombre)');
  const named = resolveEntityName('driver', '2', { drivers: [{ id: '2', email: 'luis@cobox.pe', fullName: 'Luis Paz' }] });
  assert.equal(named.name, 'Luis Paz');
});

test('usuario: por id o por subject de Auth0; el subject nunca sale a la vista', () => {
  assert.deepEqual(resolveEntityName('user', SUBJECT, sources), { name: 'Ana Rojas', secondary: 'ANA@cobox.pe', known: true });
  assert.equal(resolveEntityName('user', '41', sources).name, 'Ana Rojas');
  assert.deepEqual(resolveEntityName('user', 'auth0|6650c0f1', sources), { name: 'gestor@cobox.pe', known: true });
  const stranger = resolveEntityName('user', 'auth0|desconocido', sources);
  assert.deepEqual(stranger, { name: 'Usuario sin perfil', title: 'auth0|desconocido', known: false });
  // Sin la lista de usuarios (la consulta falló): nunca el subject.
  assert.equal(resolveEntityName('user', SUBJECT, {}).name, 'Usuario sin perfil');
});

test('actor de sistema: "incident:<uuid>" es "Incidente 286b6522" con su enlace', () => {
  assert.deepEqual(resolveEntityName('user', 'incident:286b6522-0c1d-4e8a-9f3b-5a7c2d1e0f99', sources), {
    name: 'Incidente 286b6522',
    known: true,
    link: { kind: 'incident', id: '286b6522-0c1d-4e8a-9f3b-5a7c2d1e0f99' },
  });
});

test('ruta: el título; orden: la dirección con la ciudad; sin dato, qué falta', () => {
  assert.equal(resolveEntityName('route', '5', sources).name, 'Lima Norte - mañana');
  assert.equal(resolveEntityName('route', '6', sources).name, 'Ruta 6 (sin título)');
  assert.deepEqual(resolveEntityName('order', '9', sources), { name: 'Av. Arequipa 1450', secondary: 'Lima', known: true });
  assert.equal(resolveEntityName('order', '8', sources).name, 'Orden 8 (sin dirección)');
});

test('alerta, incidente, evidencia y OT: un identificador corto y legible', () => {
  assert.equal(resolveEntityName('alert', '907d425d-1111-2222-3333-444455556666', {}).name, 'Alerta 907d425d');
  assert.equal(resolveEntityName('incident', '286b6522-aaaa', {}).name, 'Incidente 286b6522');
  assert.equal(resolveEntityName('evidence', 'ev-42', {}).name, 'Evidencia ev-42');
  assert.equal(resolveEntityName('maintenanceOrder', '3', {}).name, 'OT 3');
});

test('sin referencia, "—"; con nombre del BFF, se prefiere (R11.5) salvo que sea un subject', () => {
  for (const ref of [null, undefined, '', '  ']) assert.deepEqual(resolveEntityName('driver', ref, sources), { name: '—', known: false });
  assert.deepEqual(resolveEntityName('driver', '2', sources, 'Luis Paz'), { name: 'Luis Paz', known: true });
  assert.equal(resolveEntityName('user', SUBJECT, sources, SUBJECT).name, 'Ana Rojas');
});

test('nunca "#-", "#n" ni un subject en ningún nombre', () => {
  const kinds = ['vehicle', 'driver', 'route', 'order', 'alert', 'incident', 'evidence', 'maintenanceOrder', 'user'] as const;
  for (const kind of kinds) {
    // Un subject solo llega como actor (acknowledgedBy, resolvedBy…), es decir, como usuario.
    const refs = kind === 'user' ? ['1', '41', '-', SUBJECT, 'auth0|x', null] : ['1', '6', '11', '-', null];
    for (const ref of refs) {
      for (const data of [sources, {}]) {
        const { name, secondary } = resolveEntityName(kind, ref, data);
        assert.doesNotMatch(`${name} ${secondary ?? ''}`, /#|\|/, `${kind} ${ref}`);
      }
    }
  }
});

test('opciones de EntitySelect: nombre humano, ordenadas y buscables por placa, nombre o correo', () => {
  const drivers = entityOptions('driver', sources);
  assert.deepEqual(drivers.map((option) => [option.id, option.name]), [
    ['1', 'Ana Rojas'],
    ['3', 'Conductor 3 (sin nombre)'],
    ['2', 'Conductor sin nombre (luis@cobox.pe)'],
  ]);
  assert.deepEqual(filterEntityOptions(drivers, 'ROJAS').map((option) => option.id), ['1']);
  assert.deepEqual(filterEntityOptions(drivers, 'ana@cobox').map((option) => option.id), ['1']);
  assert.deepEqual(filterEntityOptions(drivers, '  ').map((option) => option.id), ['1', '3', '2']);
  const routes = entityOptions('route', sources);
  assert.deepEqual(filterEntityOptions(routes, 'manana').map((option) => option.id), ['5'], 'sin distinguir tildes');
  assert.deepEqual(filterEntityOptions(entityOptions('vehicle', sources), 'dmw219').map((option) => option.id), ['10']);
  const users = entityOptions('user', sources);
  assert.ok(users.every((option) => !option.name.includes('|') && !option.search.includes('|')));
});

test('usuarios de iam: id como texto, subject y nombre; acepta el arreglo o { data }', () => {
  const raw = [{ id: 41, auth0Subject: SUBJECT, email: 'ana@cobox.pe', firstName: 'Ana', lastName: 'Rojas', roles: [] }, { id: 42 }];
  const expected = [
    { id: '41', auth0Subject: SUBJECT, email: 'ana@cobox.pe', firstName: 'Ana', lastName: 'Rojas' },
    { id: '42', auth0Subject: null, email: null, firstName: null, lastName: null },
  ];
  assert.deepEqual(toUserSources(raw), expected);
  assert.deepEqual(toUserSources({ data: raw }), expected);
  assert.deepEqual(toUserSources(null), []);
  assert.deepEqual(toUserSources([null, { email: 'sin-id@cobox.pe' }]), []);
});

// R11.4 — teclado del combobox de EntitySelect (patrón combobox de ARIA 1.2 con lista).

import { CLOSED, comboboxStep } from '../src/components/ui/entity-select-state.ts';

test('combobox: escribir abre la lista con la primera opción activa', () => {
  assert.deepEqual(comboboxStep(CLOSED, { type: 'type', query: 'dm', count: 3 }), {
    state: { open: true, dirty: true, query: 'dm', active: 0 }, handled: true,
  });
  assert.equal(comboboxStep(CLOSED, { type: 'type', query: 'zz', count: 0 }).state.active, -1);
});

test('combobox: flechas abren y recorren en círculo; Enter elige la activa y cierra', () => {
  const down = comboboxStep(CLOSED, { type: 'key', key: 'ArrowDown', count: 3 });
  assert.deepEqual(down, { state: { open: true, dirty: false, query: '', active: 0 }, handled: true });
  const up = comboboxStep(CLOSED, { type: 'key', key: 'ArrowUp', count: 3 });
  assert.equal(up.state.active, 2);
  let state = down.state;
  for (const expected of [1, 2, 0]) {
    state = comboboxStep(state, { type: 'key', key: 'ArrowDown', count: 3 }).state;
    assert.equal(state.active, expected);
  }
  assert.equal(comboboxStep({ ...state, active: 0 }, { type: 'key', key: 'ArrowUp', count: 3 }).state.active, 2);
  assert.deepEqual(comboboxStep({ ...state, active: 1 }, { type: 'key', key: 'Enter', count: 3 }), {
    state: CLOSED, select: 1, handled: true,
  });
});

test('combobox: Escape cierra la lista; con la lista cerrada no se lo queda (cierra el diálogo)', () => {
  const open = { open: true, dirty: true, query: 'dm', active: 0 };
  assert.deepEqual(comboboxStep(open, { type: 'key', key: 'Escape', count: 3 }), { state: CLOSED, handled: true });
  assert.deepEqual(comboboxStep(CLOSED, { type: 'key', key: 'Escape', count: 3 }), { state: CLOSED, handled: false });
  assert.deepEqual(comboboxStep(CLOSED, { type: 'key', key: 'Enter', count: 3 }), { state: CLOSED, handled: false });
  assert.deepEqual(comboboxStep(open, { type: 'key', key: 'Tab', count: 3 }), { state: CLOSED, handled: false });
  assert.deepEqual(comboboxStep(open, { type: 'close' }), { state: CLOSED, handled: false });
});

test('combobox: el botón abre o cierra; una lista vacía no deja opción activa', () => {
  assert.deepEqual(comboboxStep(CLOSED, { type: 'toggle', count: 2 }).state, { open: true, dirty: false, query: '', active: -1 });
  assert.deepEqual(comboboxStep({ open: true, dirty: false, query: '', active: -1 }, { type: 'toggle', count: 2 }).state, CLOSED);
  assert.equal(comboboxStep(CLOSED, { type: 'key', key: 'ArrowDown', count: 0 }).state.active, -1);
});
