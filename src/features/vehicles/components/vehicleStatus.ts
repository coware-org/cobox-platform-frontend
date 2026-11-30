import type { VehicleStatus } from '../types';

export const vehicleStatusLabels: Record<VehicleStatus, string> = {
  OPERATIONAL: 'Operativo',
  ON_ROUTE: 'En ruta',
  IN_MAINTENANCE: 'En mantenimiento',
  OUT_OF_SERVICE: 'Fuera de servicio',
};

export function getVehicleStatusLabel(status: VehicleStatus | null): string {
  return status ? (vehicleStatusLabels[status] ?? status) : 'Sin estado';
}

export const vehicleStatusClasses: Record<VehicleStatus, string> = {
  OPERATIONAL: 'bg-[#DFF6F1] text-[#0F766E]',
  ON_ROUTE: 'bg-blue-50 text-[#2563EB]',
  IN_MAINTENANCE: 'bg-amber-50 text-[#B45309]',
  OUT_OF_SERVICE: 'bg-red-50 text-[#EF4444]',
};
