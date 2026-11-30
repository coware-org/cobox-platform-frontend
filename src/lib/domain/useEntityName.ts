/**
 * Nombres de entidades con las consultas que ya existen (ux-foundations R11.2). Comparte la caché
 * de react-query con las pantallas (`['vehicles', 'fleet']`, `['drivers']`…), así que nombrar un
 * vehículo en una alerta no hace un GET más si la lista ya está cargada.
 */
import { useQuery } from '@tanstack/react-query';
import { fleetApi } from '@/services';
import { driversService } from '@/features/drivers/services';
import { ordersService } from '@/features/orders/services';
import { routesService } from '@/features/routes/services';
import { vehiclesService } from '@/features/vehicles/services';
import {
  entityOptions,
  resolveEntityName,
  toUserSources,
  type EntityKind,
  type EntityNameResult,
  type EntityOption,
  type EntitySources,
  type SelectableEntityKind,
  type UserSource,
} from './entities';

export const ENTITY_QUERY_KEYS = {
  vehicles: ['vehicles', 'fleet'],
  drivers: ['drivers'],
  users: ['users', 'directory'],
  routes: ['routes', 'fleet'],
  orders: ['orders'],
} as const;

type SourceName = keyof typeof ENTITY_QUERY_KEYS;

/** Listas que necesita cada tipo: un conductor se nombra cruzando fleet con iam por correo. */
const NEEDS: Record<EntityKind, SourceName[]> = {
  vehicle: ['vehicles'],
  driver: ['drivers', 'users'],
  user: ['users'],
  route: ['routes'],
  order: ['orders'],
  alert: [],
  incident: [],
  evidence: [],
  maintenanceOrder: [],
};

export const usersDirectoryService = {
  async getUsers(): Promise<UserSource[]> {
    const { data } = await fleetApi.get<unknown>('/api/v1/users');
    return toUserSources(data);
  },
};

/**
 * Las listas se piden como mucho cada 5 minutos. Los usuarios, si fallan (un rol sin permiso), no
 * se reintentan al montar cada nombre: se queda el último recurso.
 */
const NAMES_STALE_MS = 5 * 60_000;

export function useUsersDirectory(enabled = true) {
  return useQuery({
    queryKey: ENTITY_QUERY_KEYS.users,
    queryFn: usersDirectoryService.getUsers,
    staleTime: NAMES_STALE_MS,
    retry: false,
    retryOnMount: false,
    enabled,
  });
}

function useEntitySources(needs: SourceName[]) {
  const options = (name: SourceName) => ({ enabled: needs.includes(name), staleTime: NAMES_STALE_MS });
  const queries = {
    vehicles: useQuery({ queryKey: ENTITY_QUERY_KEYS.vehicles, queryFn: vehiclesService.getVehicles, ...options('vehicles') }),
    drivers: useQuery({ queryKey: ENTITY_QUERY_KEYS.drivers, queryFn: driversService.getDrivers, ...options('drivers') }),
    users: useUsersDirectory(needs.includes('users')),
    routes: useQuery({ queryKey: ENTITY_QUERY_KEYS.routes, queryFn: routesService.getRoutes, ...options('routes') }),
    orders: useQuery({ queryKey: ENTITY_QUERY_KEYS.orders, queryFn: ordersService.getOrders, ...options('orders') }),
  };
  const sources: EntitySources = {
    vehicles: queries.vehicles.data,
    drivers: queries.drivers.data,
    users: queries.users.data,
    routes: queries.routes.data,
    orders: queries.orders.data,
  };
  return {
    sources,
    loading: needs.some((name) => queries[name].isPending && !queries[name].isError),
    error: needs.some((name) => queries[name].isError),
  };
}

/** Lo que una entidad necesita para nombrarse; nada si ya trae nombre o si es un actor de sistema. */
function needsFor(kind: EntityKind, ref: string | number | null | undefined, provided: string | null | undefined): SourceName[] {
  const id = ref == null ? '' : String(ref).trim();
  if (!id || (provided?.trim() && !provided.includes('|'))) return [];
  if (kind === 'user' && id.startsWith('incident:')) return [];
  return NEEDS[kind];
}

export type EntityName = EntityNameResult & { loading: boolean };

/**
 * `useEntityName('vehicle', 10)` → `{ name: 'DMW-219', known: true, loading: false }`. `options.name`
 * es el nombre que ya trae el BFF y gana a todo (R11.5). Si una lista falla, se queda el último
 * recurso ("Usuario sin perfil"), nunca el subject.
 */
export function useEntityName(
  kind: EntityKind,
  ref: string | number | null | undefined,
  options?: { name?: string | null },
): EntityName {
  const { sources, loading } = useEntitySources(needsFor(kind, ref, options?.name));
  return { ...resolveEntityName(kind, ref, sources, options?.name), loading };
}

export type EntityOptionsState = { options: EntityOption[]; loading: boolean; error: boolean };

/** Las opciones de `EntitySelect`, con su estado de carga (R11.4). */
export function useEntityOptions(kind: SelectableEntityKind): EntityOptionsState {
  const { sources, loading, error } = useEntitySources(NEEDS[kind]);
  return { options: entityOptions(kind, sources), loading, error };
}
