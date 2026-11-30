/**
 * Cifras, filtros y orden de la lista de órdenes de trabajo (ux-foundations R2.6, R7, R10). Lógica
 * pura con imports relativos: la página la pinta y `node:test` la importa sin Vite.
 */
import { statusSpec, type StatusDomain } from '../../../lib/domain/statuses.ts';
import { formatDistance, formatNumber } from '../../../lib/format.ts';
import { sort, type Codec, type SortItem } from '../../../lib/urlState.ts';
import type {
  MaintenanceOrder,
  MaintenanceOrderStatus,
  MaintenancePriority,
  MaintenanceRule,
  MaintenanceType,
} from '../types/index.ts';

/** En el orden del mapa de estados: lo pendiente primero. */
export const WORK_ORDER_STATUSES = ['OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const satisfies readonly MaintenanceOrderStatus[];
export const WORK_ORDER_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const satisfies readonly MaintenancePriority[];
export const WORK_ORDER_TYPES = ['PREVENTIVE', 'CORRECTIVE', 'PREDICTIVE'] as const satisfies readonly MaintenanceType[];

/** Cerrada: ya no queda nada por hacer en el taller. */
export const CLOSED_STATUSES: readonly MaintenanceOrderStatus[] = ['COMPLETED', 'CANCELLED'];

/** Sin cerrar: todavía queda trabajo en el taller (K5 del dashboard de atención). */
export const PENDING_STATUSES = ['OPEN', 'SCHEDULED', 'IN_PROGRESS'] as const satisfies readonly MaintenanceOrderStatus[];
/** Las dos prioridades que el dashboard de atención trata como urgentes (K5). */
export const URGENT_PRIORITIES = ['CRITICAL', 'HIGH'] as const satisfies readonly MaintenancePriority[];

/**
 * El filtro de estado: todas (por defecto), las cerradas, un estado concreto o, solo por enlace
 * desde el dashboard de atención, las que siguen sin cerrar (`pending`).
 */
export const STATUS_FILTERS = ['all', 'closed', ...WORK_ORDER_STATUSES, 'pending'] as const;
export type WorkOrderStatusFilter = (typeof STATUS_FILTERS)[number];
export const TYPE_FILTERS = ['all', ...WORK_ORDER_TYPES] as const;
export type WorkOrderTypeFilter = (typeof TYPE_FILTERS)[number];
/** Igual: `urgent` (crítica o alta) solo llega por enlace desde el dashboard de atención. */
export const PRIORITY_FILTERS = ['all', ...WORK_ORDER_PRIORITIES, 'urgent'] as const;
export type WorkOrderPriorityFilter = (typeof PRIORITY_FILTERS)[number];

/** Los filtros que solo llegan por enlace: el `<select>` los ofrece solo mientras están puestos. */
export const LINK_ONLY_FILTERS: readonly string[] = ['pending', 'urgent'];

/**
 * Un valor de la lista o un grupo de valores. En la URL el grupo se escribe como la lista de sus
 * miembros (`?status=OPEN,SCHEDULED,IN_PROGRESS`), que es como lo enlaza el dashboard de atención
 * (attention-dashboard R9), y se lee en cualquier orden.
 */
function groupedEnum<V extends string>(values: readonly V[], options: { default: V; group: V; members: readonly string[] }): Codec<V> {
  const isGroup = (raw: string) => {
    const items = new Set(raw.split(',').map((item) => item.trim()));
    return items.size === options.members.length && options.members.every((member) => items.has(member));
  };
  return {
    defaultValue: options.default,
    parse: (raw) => (isGroup(raw) ? options.group : (values as readonly string[]).includes(raw) ? (raw as V) : undefined),
    serialize: (value) => (value === options.group ? options.members.join(',') : value),
  };
}

export const WORK_ORDER_STATUS_PARAM = groupedEnum(STATUS_FILTERS, { default: 'all', group: 'pending', members: PENDING_STATUSES });
export const WORK_ORDER_PRIORITY_PARAM = groupedEnum(PRIORITY_FILTERS, { default: 'all', group: 'urgent', members: URGENT_PRIORITIES });

const workOrderSort = sort(['id', 'status', 'priority'], { default: 'status:desc,priority:desc' });

/**
 * `?sort=`. La lista de OT no trae la fecha de alta: `createdAt` se lee como el número de OT, que
 * maintenance-service asigna en orden de creación.
 */
export const WORK_ORDER_SORT_PARAM: Codec<SortItem[]> = {
  defaultValue: workOrderSort.defaultValue,
  parse: (raw) =>
    workOrderSort.parse(
      raw
        .split(',')
        .map((part) => part.trim().replace(/^createdAt:/, 'id:'))
        .join(','),
    ),
  serialize: (items) => workOrderSort.serialize(items),
};

export type WorkOrderCounts = { total: number; open: number; scheduled: number; inProgress: number; closed: number };

export function workOrderCounts(orders: MaintenanceOrder[]): WorkOrderCounts {
  const counts: WorkOrderCounts = { total: orders.length, open: 0, scheduled: 0, inProgress: 0, closed: 0 };
  for (const order of orders) {
    if (order.status === 'OPEN') counts.open += 1;
    else if (order.status === 'SCHEDULED') counts.scheduled += 1;
    else if (order.status === 'IN_PROGRESS') counts.inProgress += 1;
    else if (CLOSED_STATUSES.includes(order.status)) counts.closed += 1;
  }
  return counts;
}

/**
 * Ascendente por el orden semántico del mapa de estados: del último estado al primero, o de la
 * prioridad más baja a la más alta. Desc da "abierta primero" y "más urgente primero".
 */
export function compareByStatusOrder(domain: StatusDomain, left: string, right: string): number {
  return statusSpec(domain, right).order - statusSpec(domain, left).order;
}

export type WorkOrderFilters = {
  status: WorkOrderStatusFilter;
  type: WorkOrderTypeFilter;
  priority: WorkOrderPriorityFilter;
  q: string;
};

function matchesStatus(status: MaintenanceOrderStatus, filter: WorkOrderStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'closed') return CLOSED_STATUSES.includes(status);
  if (filter === 'pending') return (PENDING_STATUSES as readonly MaintenanceOrderStatus[]).includes(status);
  return status === filter;
}

function matchesPriority(priority: MaintenancePriority, filter: WorkOrderPriorityFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'urgent') return (URGENT_PRIORITIES as readonly MaintenancePriority[]).includes(priority);
  return priority === filter;
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Filtra por estado, tipo, prioridad y texto. El texto se busca sin distinguir mayúsculas ni
 * tildes en el número de la OT ("OT 3"), la placa del vehículo (`vehicleName`), el tipo y el motivo.
 */
export function filterWorkOrders(
  orders: MaintenanceOrder[],
  filters: WorkOrderFilters,
  vehicleName: (vehicleId: number) => string = (vehicleId) => String(vehicleId),
): MaintenanceOrder[] {
  const term = fold(filters.q.trim());
  return orders.filter((order) => {
    if (!matchesStatus(order.status, filters.status)) return false;
    if (filters.type !== 'all' && order.maintenanceType !== filters.type) return false;
    if (!matchesPriority(order.priority, filters.priority)) return false;
    if (!term) return true;
    const haystack = [
      `OT ${order.id}`,
      vehicleName(order.vehicleId),
      statusSpec('maintenance.type', order.maintenanceType).label,
      REASON_LABELS[order.reason] ?? order.reason ?? '',
    ].join(' ');
    return fold(haystack).includes(term);
  });
}

export function hasExtraFilters(filters: WorkOrderFilters): boolean {
  return filters.type !== 'all' || filters.priority !== 'all' || filters.q.trim() !== '';
}

/** El motivo con que se abrió la OT. No es un estado: no lleva tono. */
export const REASON_LABELS: Record<MaintenanceOrder['reason'], string> = {
  SCHEDULED: 'Programado',
  BREAKDOWN: 'Avería',
  INSPECTION: 'Inspección',
  OTHER: 'Otro',
};

/** "10,000 km o 180 días, lo que ocurra primero". Un umbral null no aplica, nunca es 0. */
export function formatRuleThresholds(rule: MaintenanceRule): string {
  const parts = [
    rule.thresholdKm == null ? null : formatDistance(rule.thresholdKm),
    rule.thresholdDays == null ? null : `${formatNumber(rule.thresholdDays)} ${rule.thresholdDays === 1 ? 'día' : 'días'}`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(' o ')}, lo que ocurra primero` : 'Sin umbral definido';
}
