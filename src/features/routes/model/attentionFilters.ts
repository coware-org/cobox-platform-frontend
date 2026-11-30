/**
 * Filtros de la lista de rutas que enlaza el dashboard de atención (attention-dashboard R9, W2):
 * sin asignar, por salir, retrasadas y con el vehículo no disponible. Se evalúan en el cliente
 * sobre `GET /routes` y `GET /vehicles` con la misma definición que fleet usa para contar K1, K8 y
 * K9 (`RouteAttentionRepository`), para que "Ver todas (n)" diga la verdad. Lógica pura con
 * imports relativos: la página la pinta y `node:test` la importa sin Vite.
 */
import { enumGroup, enumValue, sort, type Codec, type SortItem } from '../../../lib/urlState.ts';
import { parseApiDate } from '../../../utils/dates.ts';
import type { Route, RouteStatus } from '../types/index.ts';

export const ROUTE_STATUSES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const satisfies readonly RouteStatus[];
/** Planificadas o en curso: las únicas que pueden necesitar atención (`ACTIVE` de fleet). */
export const ACTIVE_ROUTE_STATUSES = ['PLANNED', 'IN_PROGRESS'] as const satisfies readonly RouteStatus[];

/** El filtro de estado. `active` (planificadas o en curso) solo llega por enlace. */
export const ROUTE_STATUS_FILTERS = ['all', ...ROUTE_STATUSES, 'active'] as const;
export type RouteStatusFilter = (typeof ROUTE_STATUS_FILTERS)[number];
export const ROUTE_STATUS_PARAM = enumGroup(ROUTE_STATUS_FILTERS, { default: 'all', group: 'active', members: ACTIVE_ROUTE_STATUSES });

/** El horizonte de salida de K1 (`departureHorizon=PT2H` del BFF). */
export const DEPARTURE_HORIZON_MS = 2 * 60 * 60 * 1000;
/** Estados del vehículo que lo dejan fuera de una ruta (K9, fase 1). */
export const UNAVAILABLE_VEHICLE_STATUSES: readonly string[] = ['IN_MAINTENANCE', 'OUT_OF_SERVICE'];

/** `?late=true`. Sin el parámetro, falso; cualquier otro texto se ignora. */
function flag(): Codec<boolean> {
  return {
    defaultValue: false,
    parse: (raw) => (raw.trim() === 'true' ? true : undefined),
    serialize: (value) => (value ? 'true' : ''),
  };
}

/** Los parámetros de atención de `/routes`. Sin ellos, la lista se ve como siempre. */
export const ROUTE_ATTENTION_URL = {
  assignment: enumValue(['any', 'missing'], { default: 'any' }),
  departure: enumValue(['any', 'next2h'], { default: 'any' }),
  late: flag(),
  conflict: enumValue(['any', 'vehicleUnavailable'], { default: 'any' }),
  /** Sin orden en la URL, el de la API. */
  sort: sort(['scheduledStart', 'estimatedEnd']),
};

export type RouteAttentionFilters = {
  assignment: 'any' | 'missing';
  departure: 'any' | 'next2h';
  late: boolean;
  conflict: 'any' | 'vehicleUnavailable';
};

export const NO_ATTENTION_FILTERS: RouteAttentionFilters = { assignment: 'any', departure: 'any', late: false, conflict: 'any' };

export function hasAttentionFilters(filters: RouteAttentionFilters): boolean {
  return filters.assignment !== 'any' || filters.departure !== 'any' || filters.late || filters.conflict !== 'any';
}

export function matchesRouteStatus(status: RouteStatus, filter: RouteStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return isActive(status);
  return status === filter;
}

export type AttentionContext = {
  /** El instante de referencia (`asOf`): todas las comparaciones de tiempo usan el mismo. */
  now: number;
  /** El estado del vehículo, o `null` si no se conoce. */
  vehicleStatus: (vehicleId: string) => string | null | undefined;
};

const time = (iso: string | null) => parseApiDate(iso)?.getTime() ?? null;
const isActive = (status: RouteStatus) => (ACTIVE_ROUTE_STATUSES as readonly RouteStatus[]).includes(status);

/** Sin conductor o sin vehículo (`UNASSIGNED` de fleet). */
export function isUnassigned(route: Route): boolean {
  return isActive(route.status) && (!route.driverId || !route.vehicleId);
}

/** En curso, o sale antes del final del horizonte, aunque ya debiera haber salido (`DEPARTING`). */
export function isDeparting(route: Route, now: number): boolean {
  if (!isActive(route.status)) return false;
  if (route.status === 'IN_PROGRESS') return true;
  const start = time(route.scheduledStart);
  return start !== null && start < now + DEPARTURE_HORIZON_MS;
}

/** En curso con el fin estimado ya pasado (`LATE`). Sin fin estimado no se puede medir: no cuenta. */
export function isLate(route: Route, now: number): boolean {
  const end = time(route.estimatedEnd);
  return route.status === 'IN_PROGRESS' && end !== null && end < now;
}

/** Activa con un vehículo en taller o de baja (`VEHICLE_UNAVAILABLE`, fase 1: solo el estado). */
export function hasVehicleUnavailable(route: Route, vehicleStatus: AttentionContext['vehicleStatus']): boolean {
  if (!isActive(route.status) || !route.vehicleId) return false;
  const status = vehicleStatus(route.vehicleId);
  return status != null && UNAVAILABLE_VEHICLE_STATUSES.includes(status);
}

export function matchesAttention(route: Route, filters: RouteAttentionFilters, context: AttentionContext): boolean {
  if (filters.assignment === 'missing' && !isUnassigned(route)) return false;
  if (filters.departure === 'next2h' && !isDeparting(route, context.now)) return false;
  if (filters.late && !isLate(route, context.now)) return false;
  if (filters.conflict === 'vehicleUnavailable' && !hasVehicleUnavailable(route, context.vehicleStatus)) return false;
  return true;
}

const FIELDS: Record<string, (route: Route) => string | null> = {
  scheduledStart: (route) => route.scheduledStart,
  estimatedEnd: (route) => route.estimatedEnd,
};

const byId = (left: Route, right: Route) => Number(left.id) - Number(right.id);

/**
 * Ordena como fleet sus listas: por la hora pedida, sin hora al final y, a igual hora, por número
 * de ruta. Sin criterios, el orden de la API.
 */
export function sortRoutes(routes: Route[], criteria: readonly SortItem[]): Route[] {
  if (criteria.length === 0) return routes;
  return [...routes].sort((left, right) => {
    for (const { id, desc } of criteria) {
      const read = FIELDS[id];
      if (!read) continue;
      const a = time(read(left));
      const b = time(read(right));
      if (a === b) continue;
      if (a === null) return 1;
      if (b === null) return -1;
      return desc ? b - a : a - b;
    }
    return byId(left, right);
  });
}
