import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compareByStatusOrder,
  filterWorkOrders,
  formatRuleThresholds,
  hasExtraFilters,
  WORK_ORDER_PRIORITY_PARAM,
  WORK_ORDER_SORT_PARAM,
  WORK_ORDER_STATUS_PARAM,
  workOrderCounts,
  type WorkOrderFilters,
} from '../src/features/maintenance/model/workOrders.ts';
import type { MaintenanceOrder } from '../src/features/maintenance/types/index.ts';
import fixture from './fixtures/maintenance.json' with { type: 'json' };

// ux-foundations PR 8: cifras, filtros y orden de la lista de órdenes de trabajo.

const orders = fixture.orders as unknown as MaintenanceOrder[];
const ALL: WorkOrderFilters = { status: 'all', type: 'all', priority: 'all', q: '' };
const plates: Record<number, string> = { 10: 'DMW-219', 11: 'ABC-123', 12: 'XYZ-987', 13: 'BCD-456' };
const plate = (vehicleId: number) => plates[vehicleId] ?? `Vehículo ${vehicleId} (sin placa)`;
const ids = (list: MaintenanceOrder[]) => list.map((order) => order.id);

test('los KPI cuentan por estado; "cerradas" son las completadas y las canceladas', () => {
  assert.deepEqual(workOrderCounts(orders), { total: 6, open: 2, scheduled: 1, inProgress: 1, closed: 2 });
  assert.deepEqual(workOrderCounts([]), { total: 0, open: 0, scheduled: 0, inProgress: 0, closed: 0 });
});

test('en descendente, lo pendiente primero y la prioridad más urgente primero', () => {
  const statuses = ['COMPLETED', 'IN_PROGRESS', 'OPEN', 'CANCELLED', 'SCHEDULED'];
  assert.deepEqual(
    [...statuses].sort((a, b) => -compareByStatusOrder('maintenance.status', a, b)),
    ['OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  );
  assert.deepEqual(
    ['LOW', 'CRITICAL', 'MEDIUM', 'HIGH'].sort((a, b) => -compareByStatusOrder('maintenance.priority', a, b)),
    ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  );
});

test('filtra por estado, por el grupo "cerradas", por tipo y por prioridad', () => {
  assert.deepEqual(ids(filterWorkOrders(orders, ALL)), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, status: 'OPEN' })), [2, 6]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, status: 'closed' })), [4, 5]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, type: 'PREVENTIVE' })), [2, 3]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, priority: 'HIGH' })), [1, 6]);
});

test('busca por placa, número de OT, tipo o motivo, sin tildes ni mayúsculas', () => {
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, q: 'dmw' }, plate)), [1, 4]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, q: 'OT 3' }, plate)), [3]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, q: 'averia' }, plate)), [1, 6]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, q: 'predictivo' }, plate)), [4]);
  assert.equal(hasExtraFilters(ALL), false);
  assert.equal(hasExtraFilters({ ...ALL, status: 'OPEN' }), false, 'el estado no es un filtro extra');
  assert.equal(hasExtraFilters({ ...ALL, q: 'x' }), true);
});

test('umbrales de una regla: km y días con formato, null no aplica (nunca 0)', () => {
  // `formatDistance` separa la unidad con un espacio fino que no se parte.
  const plain = (text: string) => text.replace(/\s/g, ' ');
  assert.equal(plain(formatRuleThresholds({ name: 'Aceite', thresholdKm: 10000, thresholdDays: 180 })), '10,000 km o 180 días, lo que ocurra primero');
  assert.equal(formatRuleThresholds({ name: 'Frenos', thresholdKm: null, thresholdDays: 1 }), '1 día, lo que ocurra primero');
  assert.equal(formatRuleThresholds({ name: 'Nada', thresholdKm: null, thresholdDays: null }), 'Sin umbral definido');
});

// attention-dashboard W2, tarea 28: el destino de K5 en la URL.

test('"sin cerrar" son las abiertas, programadas y en curso; "crítica o alta", las dos más urgentes', () => {
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, status: 'pending' })), [1, 2, 3, 6]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, priority: 'urgent' })), [1, 4, 6]);
  assert.deepEqual(ids(filterWorkOrders(orders, { ...ALL, status: 'pending', priority: 'urgent' })), [1, 6]);
  assert.equal(hasExtraFilters({ ...ALL, priority: 'urgent' }), true);
});

test('?status= y ?priority= leen la lista explícita en cualquier orden y la escriben canónica', () => {
  assert.equal(WORK_ORDER_STATUS_PARAM.parse('OPEN,SCHEDULED,IN_PROGRESS'), 'pending');
  assert.equal(WORK_ORDER_STATUS_PARAM.parse('IN_PROGRESS,OPEN,SCHEDULED'), 'pending');
  assert.equal(WORK_ORDER_STATUS_PARAM.parse('OPEN,SCHEDULED'), undefined, 'un subconjunto no es un grupo');
  assert.equal(WORK_ORDER_STATUS_PARAM.parse('OPEN'), 'OPEN');
  assert.equal(WORK_ORDER_STATUS_PARAM.parse('closed'), 'closed');
  assert.equal(WORK_ORDER_STATUS_PARAM.serialize('pending'), 'OPEN,SCHEDULED,IN_PROGRESS');
  assert.equal(WORK_ORDER_STATUS_PARAM.defaultValue, 'all');
  assert.equal(WORK_ORDER_PRIORITY_PARAM.parse('HIGH,CRITICAL'), 'urgent');
  assert.equal(WORK_ORDER_PRIORITY_PARAM.serialize('urgent'), 'CRITICAL,HIGH');
  assert.equal(WORK_ORDER_PRIORITY_PARAM.parse('HIGH'), 'HIGH');
  assert.equal(WORK_ORDER_PRIORITY_PARAM.parse('URGENT'), undefined);
});

test('?sort=createdAt: la lista no trae la fecha de alta y ordena por el número de OT', () => {
  assert.deepEqual(WORK_ORDER_SORT_PARAM.parse('priority:desc,createdAt:asc'), [
    { id: 'priority', desc: true },
    { id: 'id', desc: false },
  ]);
  assert.deepEqual(WORK_ORDER_SORT_PARAM.parse('createdAt:desc,id:asc'), [{ id: 'id', desc: true }], 'sin repetir la columna');
  assert.deepEqual(WORK_ORDER_SORT_PARAM.defaultValue, [
    { id: 'status', desc: true },
    { id: 'priority', desc: true },
  ]);
});
