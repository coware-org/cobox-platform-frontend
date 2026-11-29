import type { DriverStatus } from '../types';

const driverStatusLabels: Record<DriverStatus, string> = {
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Asignado',
  OFFLINE: 'Desconectado',
  ON_ROUTE: 'En ruta',
  ON_BREAK: 'En descanso',
  UNAVAILABLE: 'No disponible',
};

export const driverStatusClasses: Record<DriverStatus, string> = {
  AVAILABLE: 'bg-[#DFF6F1] text-[#0F766E]',
  ASSIGNED: 'bg-blue-50 text-[#2563EB]',
  OFFLINE: 'bg-slate-100 text-[#64748B]',
  ON_ROUTE: 'bg-blue-50 text-[#2563EB]',
  ON_BREAK: 'bg-amber-50 text-[#D97706]',
  UNAVAILABLE: 'bg-red-50 text-[#EF4444]',
};

export function getDriverStatusLabel(status: DriverStatus) {
  return driverStatusLabels[status] ?? status;
}
