import { resolveEntityName } from '@/lib/domain/entities';
import { notMeasured } from '@/lib/measured';
import { measuredFrom, type QueryView } from '@/lib/queryView';
import type { Vehicle } from '../types';

export function vehicleName(vehicle: Vehicle) {
  return resolveEntityName('vehicle', vehicle.id, { vehicles: [vehicle] });
}

export function vehicleCounts(vehicles: Vehicle[]) {
  const operational = vehicles.filter((vehicle) => vehicle.status === 'OPERATIONAL');
  return {
    total: vehicles.length,
    operational: operational.length,
    onRoute: vehicles.filter((vehicle) => vehicle.status === 'ON_ROUTE').length,
    unavailable: vehicles.filter((vehicle) => vehicle.status === 'IN_MAINTENANCE' || vehicle.status === 'OUT_OF_SERVICE').length,
    capacity: operational.reduce<number | null>(
      (sum, { capacityKg }) => sum === null || capacityKg === null ? null : sum + capacityKg,
      0,
    ),
  };
}

export function operationalCapacity(view: QueryView<ReturnType<typeof vehicleCounts>>) {
  if ((view.status === 'ok' || view.status === 'empty') && view.data.capacity === null) {
    return notMeasured<number>('Falta registrar la capacidad de algún vehículo operativo.');
  }
  return measuredFrom(view, (counts) => counts.capacity);
}
