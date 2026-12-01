import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseCancelOrder,
  parseCompleteOrder,
  parseCreateOrder,
  parseRegisterCost,
  parseRequestParts,
  parseScheduleOrder,
  parseStartOrder,
} from '../src/features/maintenance/services/orderDialogPayloads.ts';

const validCreate = {
  vehicleId: '7',
  plannedStart: '2026-12-01T08:00',
  plannedEnd: '2026-12-04T12:00',
  maintenanceType: 'CORRECTIVE',
  priority: 'HIGH',
  reason: 'BREAKDOWN',
};

test('crear orden: convierte el formulario en el payload tipado', () => {
  const result = parseCreateOrder(validCreate);
  assert.deepEqual(result.ok && result.payload, {
    vehicleId: 7,
    plannedStart: '2026-12-01T13:00:00.000Z',
    plannedEnd: '2026-12-04T17:00:00.000Z',
    maintenanceType: 'CORRECTIVE',
    priority: 'HIGH',
    reason: 'BREAKDOWN',
    technicianId: undefined,
  });
});

test('crear orden: los selects sin tocar usan sus valores por defecto visibles', () => {
  const result = parseCreateOrder({ vehicleId: '7' });
  assert.equal(result.ok && result.payload.maintenanceType, 'PREVENTIVE');
  assert.equal(result.ok && result.payload.priority, 'MEDIUM');
  assert.equal(result.ok && result.payload.reason, 'SCHEDULED');
});

test('crear orden: un campo numerico vacio es un error, no un 0', () => {
  for (const field of ['vehicleId', 'plannedStart', 'plannedEnd'] as const) {
    const result = parseCreateOrder({ ...validCreate, [field]: '' });
    assert.equal(result.ok, false, `${field} vacio debio rechazarse`);
    assert.ok(!result.ok && result.errors.every((error) => !/expected|received/i.test(error)), 'mensajes en espanol');
  }
});

test('arrancar orden: odometro 0 es valido (vehiculo nuevo), negativo no', () => {
  assert.equal(parseStartOrder({ openingOdometer: '0' }).ok, true);
  assert.equal(parseStartOrder({ openingOdometer: '-1' }).ok, false);
});

test('crear orden: tecnico vacio se omite; tecnico invalido se rechaza', () => {
  assert.equal(parseCreateOrder({ ...validCreate, technicianId: '' }).ok, true);
  assert.equal(parseCreateOrder({ ...validCreate, technicianId: 'abc' }).ok, false);
  const withTech = parseCreateOrder({ ...validCreate, technicianId: '4' });
  assert.equal(withTech.ok && withTech.payload.technicianId, 4);
});

test('programar, completar, repuestos y costo rechazan vacios', () => {
  assert.equal(parseScheduleOrder({}).ok, false);
  assert.equal(parseCompleteOrder({ closingOdometer: '' }).ok, false);
  assert.equal(parseRequestParts({ partName: 'Filtro', quantity: '' }).ok, false);
  assert.equal(parseRequestParts({ partName: '', quantity: '2' }).ok, false);
  assert.equal(parseRegisterCost({ amount: '' }).ok, false);
});

test('costo: moneda por defecto PEN y monto positivo', () => {
  const result = parseRegisterCost({ amount: '150.50' });
  assert.deepEqual(result.ok && result.payload, { amount: 150.5, currency: 'PEN' });
  assert.equal(parseRegisterCost({ amount: '0' }).ok, false);
});

test('cancelar exige motivo', () => {
  assert.equal(parseCancelOrder({ reason: '  ' }).ok, false);
  assert.deepEqual(parseCancelOrder({ reasonCode: 'DUPLICATE', reason: 'Duplicada' }), { ok: true, payload: { reasonCode: 'DUPLICATE', reason: 'Duplicada' } });
});
