import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assignedLabel, maintenanceTitle, orderPlace } from '../src/features/dashboard/utils/summaryLabels.ts';
import { STATUS_ORDER, statusChartRows } from '../src/features/dashboard/utils/statusChart.ts';
import { statusSpec } from '../src/lib/domain/statuses.ts';

test('una asignación que falta se dice con palabras, nunca "#-"', () => {
  assert.equal(assignedLabel('vehicle', 10), 'Vehículo 10');
  assert.equal(assignedLabel('vehicle', null), 'Sin vehículo');
  assert.equal(assignedLabel('driver', undefined), 'Sin conductor');
  assert.equal(assignedLabel('technician', 0), 'Técnico 0');
});

test('la ubicación de la orden junta lo que hay', () => {
  assert.equal(orderPlace({ city: 'Lima', country: 'Perú' }), 'Lima, Perú');
  assert.equal(orderPlace({ city: null, country: 'Perú' }), 'Perú');
  assert.equal(orderPlace({ city: ' ', country: null }), 'Sin ubicación registrada');
});

test('el tipo de mantenimiento sale traducido; sin tipo, la OT por su número', () => {
  assert.equal(maintenanceTitle({ id: 34, maintenanceType: 'CORRECTIVE' }), 'Mantenimiento correctivo');
  assert.equal(maintenanceTitle({ id: 35, maintenanceType: null }), 'OT 35');
  assert.equal(maintenanceTitle({ id: 36, maintenanceType: 'TIRE_ROTATION' }), 'Mantenimiento: Tire Rotation');
});

test('las gráficas nombran cada barra como su badge', () => {
  const rows = statusChartRows({ PLANNED: 5 }, STATUS_ORDER.routes, (status) => statusSpec('route.status', status).label);
  assert.deepEqual(rows.map((row) => row.label), ['Planificada', 'En curso', 'Completada', 'Cancelada']);
});
