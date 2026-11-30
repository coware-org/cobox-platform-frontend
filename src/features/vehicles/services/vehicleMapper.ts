import { formatNumber } from '../../../lib/format.ts';
import type { BackendVehicleResource, Vehicle } from '../types/index.ts';

const statusByLegacyValue = {
  operational: 'OPERATIONAL',
  maintenance: 'IN_MAINTENANCE',
  out_of_service: 'OUT_OF_SERVICE',
} as const;

/**
 * Normaliza el recurso del backend. La capacidad y el estado son columnas
 * nullables en fleet: se propagan como `null` en vez de inventar 0 u
 * `OPERATIONAL`, que harian asignable un vehiculo del que no se sabe nada.
 */
export function toVehicle(resource: BackendVehicleResource): Vehicle {
  const status = resource.vehicleStatus ?? (resource.status && resource.status in statusByLegacyValue
    ? statusByLegacyValue[resource.status as keyof typeof statusByLegacyValue]
    : resource.status);

  return {
    id: String(resource.id),
    plateNumber: resource.plateNumber?.trim() || resource.plate?.trim() || `Vehículo #${resource.id}`,
    brand: resource.brand?.trim() || null,
    model: resource.model?.trim() || null,
    capacityKg: resource.capacityKg ?? resource.capacity ?? null,
    status: (status ?? null) as Vehicle['status'],
  };
}

export function formatVehicleCapacity(value: number | null): string {
  return value === null ? '—' : `${formatNumber(value)} kg`;
}
