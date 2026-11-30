import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from './fixtures/maintenance.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 8, tarea 39 (R8.4, R11.4, U13): los formularios de la OT y del plan con
// FormField, y el vehículo y el técnico elegidos por su nombre, no tecleando su ID.

const { WorkOrderDialog } = await vite.ssrLoadModule('/src/features/maintenance/components/WorkOrderDialog.tsx');
const { MaintenancePlanDialog } = await vite.ssrLoadModule('/src/features/maintenance/components/MaintenancePlanDialog.tsx');
const { parseCreateOrder } = await vite.ssrLoadModule('/src/features/maintenance/services/orderDialogPayloads.ts');
const { ENTITY_QUERY_KEYS } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');
const { toVehicle } = await vite.ssrLoadModule('/src/features/vehicles/services/vehicleMapper.ts');
const { toUserSources } = await vite.ssrLoadModule('/src/lib/domain/entities.ts');

const noop = () => {};
const handlers = {
  onClose: noop, onCreate: noop, onSchedule: noop, onComplete: noop, onCancel: noop,
  onJob: noop, onParts: noop, onReceiveParts: noop, onCost: noop, onRules: noop,
};

function render(element) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(ENTITY_QUERY_KEYS.vehicles, fixture.vehicles.map(toVehicle));
  client.setQueryData(ENTITY_QUERY_KEYS.users, toUserSources(fixture.users));
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(QueryClientProvider, { client }, element)));
  client.clear();
  return html;
}

const order = (id) => fixture.orders.find((item) => item.id === id);
const workOrderDialog = (type, props = {}) =>
  render(createElement(WorkOrderDialog, { type, order: null, isSubmitting: false, ...handlers, ...props }));

/** Cada `<input>` y `<select>` tiene una `<label for>` que lo nombra (axe `label`, `select-name`). */
function assertEveryControlLabelled(html) {
  const ids = [...html.matchAll(/<(?:input|select)[^>]*\sid="([^"]+)"/g)].map((match) => match[1]);
  const controls = html.match(/<(?:input|select)\b/g)?.length ?? 0;
  assert.equal(ids.length, controls, 'todos los controles tienen id');
  for (const id of ids) assert.match(html, new RegExp(`<label for="${id.replace(/[:]/g, '\\$&')}"`), id);
}

test('crear OT: vehículo y técnico son combobox por nombre, sin "Vehículo ID" ni "Técnico ID" (U13)', () => {
  const html = workOrderDialog('create-order');
  assert.match(html, /Crear orden de trabajo \(OT\)/);
  for (const label of ['Vehículo', 'Técnico']) {
    const id = html.match(new RegExp(`<label for="([^"]+)"[^>]*>${label}`))?.[1];
    assert.ok(id, `${label} tiene etiqueta`);
    assert.match(html, new RegExp(`<input[^>]*id="${id}"[^>]*role="combobox"`), label);
  }
  assert.match(html, /Busca por placa/);
  assert.doesNotMatch(html, /Vehiculo ID|Vehículo ID|Tecnico ID|Técnico ID|ID numérico/);
  assertEveryControlLabelled(html);
});

test('crear OT: tipo, prioridad y motivo con las etiquetas del glosario y los valores por defecto de siempre', () => {
  const html = workOrderDialog('create-order');
  assert.match(html, /<option value="PREVENTIVE" selected="">Preventivo<\/option>/);
  assert.match(html, /<option value="MEDIUM" selected="">Media<\/option>/);
  assert.match(html, /<option value="SCHEDULED" selected="">Programado<\/option>/);
  for (const label of ['Crítica', 'Avería', 'Inspección']) assert.match(html, new RegExp(`>${label}</option>`), label);
  assert.doesNotMatch(html, /Critica|Averia|Inspeccion/);
});

test('cada diálogo de la OT nombra todos sus campos y no ofrece "Cancelar" junto a "Cancelar OT"', () => {
  for (const type of ['schedule', 'complete', 'cancel', 'job', 'parts', 'receive-parts', 'cost']) {
    const html = workOrderDialog(type, { order: order(1) });
    assertEveryControlLabelled(html);
    assert.match(html, />Volver</, type);
    assert.doesNotMatch(html, />Cancelar</, type);
  }
});

test('completar avisa del odómetro inicial; recibir repuesto solo ofrece los solicitados', () => {
  assert.match(workOrderDialog('complete', { order: order(1) }), /No puede ser menor que el inicial: 120,500 km/);
  const receive = workOrderDialog('receive-parts', { order: order(1) });
  assert.match(receive, /<option value="22">Disco de freno × 1<\/option>/);
  assert.doesNotMatch(receive, /Pastillas de freno/);
});

test('un campo vacío se reporta bajo su control, en español, y no viaja como 0', () => {
  const parsed = parseCreateOrder({});
  assert.equal(parsed.ok, false);
  assert.equal(parsed.fields.vehicleId, 'Elige el vehículo de la lista');
  assert.equal(parsed.fields.openingOdometer, 'Indica el odómetro inicial');
  assert.equal(parsed.fields.scheduledTimelapseDays, 'Indica los días programados');
  assert.equal(parseCreateOrder({ vehicleId: '10', openingOdometer: '1', scheduledTimelapseDays: '1', technicianId: 'x' }).fields.technicianId, 'Elige al técnico de la lista');
});

test('plan de mantenimiento: el vehículo por su placa y cada umbral con su etiqueta', () => {
  const html = render(createElement(MaintenancePlanDialog, { type: 'create-plan', plan: null, isSubmitting: false, ...handlers }));
  assert.match(html, /Crear plan de mantenimiento/);
  assert.match(html, /role="combobox"/);
  for (const label of ['Nombre de la regla 1', 'Cada cuántos km', 'Cada cuántos días']) assert.match(html, new RegExp(`<label[^>]*>${label}`), label);
  assert.doesNotMatch(html, /Vehiculo ID|Vehículo ID|programaci/i);
  assertEveryControlLabelled(html);
  const rules = render(createElement(MaintenancePlanDialog, { type: 'rules', plan: fixture.schedules[0], isSubmitting: false, ...handlers }));
  assert.match(rules, /value="Cambio de aceite"/);
  assert.match(rules, /Nombre de la regla 2/);
  assert.doesNotMatch(rules, /role="combobox"/, 'el vehículo de un plan no se cambia');
});
