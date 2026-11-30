import { formatStatusLabel } from './formatters.ts';

/**
 * Orden fijo de cada dominio, tomado de los enums del backend (RouteStatus, VehicleStatus, OrderStatus,
 * IncidentSeverity, OPEN_MAINTENANCE_STATUSES del BFF). El BFF solo envia las claves presentes y en
 * orden alfabetico; aqui se completan con 0 para que el cero se vea y el orden no cambie entre cargas.
 */
export const STATUS_ORDER = {
  vehicles: ['OPERATIONAL', 'ON_ROUTE', 'IN_MAINTENANCE', 'OUT_OF_SERVICE'],
  routes: ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  orders: ['RECEIVED', 'PROCESSING', 'READY_FOR_DISPATCH', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
  incidentSeverity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  openMaintenance: ['OPEN', 'SCHEDULED', 'IN_PROGRESS'],
} as const satisfies Record<string, readonly string[]>;

export type StatusChartRow = {
  status: string;
  label: string;
  value: number;
};

/** `label`: la etiqueta del mapa de estados de su dominio; por defecto, la genérica del dashboard. */
export function statusChartRows(
  data: Record<string, number>,
  order: readonly string[],
  label: (status: string) => string = formatStatusLabel,
): StatusChartRow[] {
  const unknown = Object.keys(data).filter((status) => !order.includes(status));
  return [...order, ...unknown].map((status) => ({
    status,
    label: label(status),
    value: data[status] ?? 0,
  }));
}
