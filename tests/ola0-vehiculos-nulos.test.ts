import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatVehicleCapacity, toVehicle } from '../src/features/vehicles/services/vehicleMapper.ts';
import { statusSpec } from '../src/lib/domain/statuses.ts';

// --- 5. Vehiculos con datos nulos -------------------------------------------

test('el mapper propaga capacidad y estado nulos en lugar de inventarlos', () => {
  const vehicle = toVehicle({ id: 5, plateNumber: 'ABC-123' });

  assert.equal(vehicle.capacityKg, null);
  assert.equal(vehicle.status, null);
  assert.equal(vehicle.brand, null);
  assert.equal(vehicle.model, null);
});

test('el mapper conserva los valores conocidos y el formato heredado', () => {
  assert.deepEqual(toVehicle({ id: 5, plateNumber: 'ABC-123', capacityKg: 0, vehicleStatus: 'ON_ROUTE', brand: ' Toyota ', model: 'Hiace' }), {
    id: '5',
    plateNumber: 'ABC-123',
    brand: 'Toyota',
    model: 'Hiace',
    capacityKg: 0,
    status: 'ON_ROUTE',
  });
  assert.equal(toVehicle({ id: 6, plate: 'X', capacity: 200, status: 'maintenance' }).status, 'IN_MAINTENANCE');
});

test('la capacidad y el estado nulos se muestran como desconocidos', () => {
  assert.equal(formatVehicleCapacity(null), '—');
  assert.equal(formatVehicleCapacity(1500), `${(1500).toLocaleString('es-PE')} kg`);
  assert.equal(statusSpec('vehicle.status', null).label, 'Sin dato');
  assert.equal(statusSpec('vehicle.status', 'OPERATIONAL').label, 'Operativo');
});
