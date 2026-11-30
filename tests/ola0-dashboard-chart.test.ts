import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STATUS_ORDER, statusChartRows } from '../src/features/dashboard/utils/statusChart.ts';
import { formatStatusLabel } from '../src/features/dashboard/utils/formatters.ts';

test('las categorias salen en el orden del dominio, no alfabetico, e incluyen las de 0', () => {
  const rows = statusChartRows({ LOW: 2, HIGH: 5 }, STATUS_ORDER.incidentSeverity);
  assert.deepEqual(rows.map((row) => [row.status, row.value]), [['CRITICAL', 0], ['HIGH', 5], ['MEDIUM', 0], ['LOW', 2]]);
});

test('una sola categoria con datos no se queda sola en la grafica', () => {
  const rows = statusChartRows({ OPEN: 3 }, STATUS_ORDER.openMaintenance);
  assert.deepEqual(rows.map((row) => row.status), ['OPEN', 'SCHEDULED', 'IN_PROGRESS']);
});

test('un estado que el dominio no conoce no se pierde: va al final', () => {
  const rows = statusChartRows({ ZOMBIE: 1, ON_ROUTE: 2 }, STATUS_ORDER.vehicles);
  assert.deepEqual(rows.map((row) => row.status), ['OPERATIONAL', 'ON_ROUTE', 'IN_MAINTENANCE', 'OUT_OF_SERVICE', 'ZOMBIE']);
});

test('el orden de cada dominio sigue los enums del backend', () => {
  assert.deepEqual(STATUS_ORDER.routes, ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']);
  assert.deepEqual(STATUS_ORDER.orders, ['RECEIVED', 'PROCESSING', 'READY_FOR_DISPATCH', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']);
  assert.deepEqual(STATUS_ORDER.vehicles, ['OPERATIONAL', 'ON_ROUTE', 'IN_MAINTENANCE', 'OUT_OF_SERVICE']);
});

test('los estados de los enums del backend tienen etiqueta en espanol', () => {
  const expected: Record<string, string> = {
    PLANNED: 'Planificado', OPERATIONAL: 'Operativo', ON_ROUTE: 'En ruta', IN_MAINTENANCE: 'En mantenimiento',
    OUT_OF_SERVICE: 'Fuera de servicio', RECEIVED: 'Recibido', PROCESSING: 'En proceso', RESOLVED: 'Resuelto',
    CLOSED: 'Cerrado', UNAVAILABLE: 'No disponible', ON_BREAK: 'En descanso', INACTIVE: 'Inactivo', CRITICAL: 'Crítica',
  };
  for (const [status, label] of Object.entries(expected)) assert.equal(formatStatusLabel(status), label, status);
  assert.equal(formatStatusLabel('UNKNOWN'), 'Sin estado');
});
