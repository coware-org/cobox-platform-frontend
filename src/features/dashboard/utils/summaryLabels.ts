import { humanizeCode } from '../../../lib/domain/glossary.ts';
import { statusOrder, statusSpec } from '../../../lib/domain/statuses.ts';
import type { MaintenanceOrderSummary, OrderSummary } from '../types/index.ts';

/**
 * Textos de las filas del dashboard. Las muestras del BFF solo traen ids de vehículo, conductor y
 * técnico: sin pedir más listas, se nombran con un identificador corto ("Vehículo 10") y la falta
 * de asignación se dice con palabras, nunca "#-" (U14). Los nombres llegan con el paso 4.
 */
const ASSIGNEE = {
  vehicle: { one: 'Vehículo', none: 'Sin vehículo' },
  driver: { one: 'Conductor', none: 'Sin conductor' },
  technician: { one: 'Técnico', none: 'Sin técnico' },
} as const;

export function assignedLabel(kind: keyof typeof ASSIGNEE, id: number | null | undefined): string {
  return id == null ? ASSIGNEE[kind].none : `${ASSIGNEE[kind].one} ${id}`;
}

/** "Lima, Perú"; sin ninguno de los dos, "Sin ubicación registrada". */
export function orderPlace(order: Pick<OrderSummary, 'city' | 'country'>): string {
  return [order.city, order.country].filter((part) => part?.trim()).join(', ') || 'Sin ubicación registrada';
}

/** "Mantenimiento correctivo"; sin tipo, "OT 34". Un tipo desconocido se humaniza, no se oculta. */
export function maintenanceTitle(order: Pick<MaintenanceOrderSummary, 'id' | 'maintenanceType'>): string {
  const type = order.maintenanceType?.trim();
  if (!type) return `OT ${order.id}`;
  if (!statusOrder('maintenance.type').includes(type)) return `Mantenimiento: ${humanizeCode(type)}`;
  return `Mantenimiento ${statusSpec('maintenance.type', type).label.toLowerCase()}`;
}
