/**
 * Estados de datos estándar (ux-foundations R5). Convierte el resultado de una consulta de
 * react-query 5 en uno de cinco estados que las primitivas saben pintar, para que ninguna pantalla
 * confunda "no lo sé" con "cero" (U02).
 *
 * Con react-query 5 una consulta sin red queda en pausa (`fetchStatus: 'paused'`): no es
 * `isLoading` ni `isError`, y por eso hoy cae en el estado vacío. Aquí es `offline`.
 */
import { notMeasured, value, type Measured } from './measured.ts';

/** Una sección que el BFF no pudo componer (`degradedSections` del dashboard y similares). */
export type DegradedSection = { section: string; reason: string };

/** Lo que `queryView` lee de un `UseQueryResult` (cualquier resultado de `useQuery` encaja). */
export type QueryLike<T> = {
  status: 'pending' | 'error' | 'success';
  fetchStatus: 'fetching' | 'paused' | 'idle';
  data: T | undefined;
  error: unknown;
  dataUpdatedAt: number;
};

type WithData<T> = {
  data: T;
  /** Datos de más de `staleTime` que no se pudieron refrescar (sin red). */
  stale: boolean;
  /** Hay un refetch en curso: se indica con `aria-busy`, sin vaciar lo que ya se ve (R5.4). */
  refreshing: boolean;
  degraded: DegradedSection[];
  updatedAt: number;
};

export type QueryView<T> =
  | { status: 'loading' }
  | { status: 'offline'; data?: T; updatedAt?: number }
  | { status: 'error'; error: unknown; data?: T; updatedAt?: number }
  | ({ status: 'empty' } & WithData<T>)
  | ({ status: 'ok' } & WithData<T>);

export type QueryViewOptions<T> = {
  /** Por defecto: una lista vacía, o un dato null. */
  isEmpty?: (data: T) => boolean;
  degraded?: (data: T) => DegradedSection[];
  /** El mismo `staleTime` que la consulta: 30 s por defecto, como `AppProviders`. */
  staleTime?: number;
  now?: number;
};

export const DEFAULT_STALE_TIME = 30_000;

const defaultIsEmpty = (data: unknown) => (Array.isArray(data) ? data.length === 0 : data == null);

export function queryView<T>(query: QueryLike<T>, options: QueryViewOptions<T> = {}): QueryView<T> {
  const { isEmpty = defaultIsEmpty, degraded, staleTime = DEFAULT_STALE_TIME, now = Date.now() } = options;
  const hasData = query.data !== undefined;
  const previous = hasData ? { data: query.data as T, updatedAt: query.dataUpdatedAt } : {};

  if (query.status === 'pending') {
    return query.fetchStatus === 'paused' ? { status: 'offline', ...previous } : { status: 'loading' };
  }
  if (query.status === 'error') {
    return { status: 'error', error: query.error, ...previous };
  }
  const data = query.data as T;
  const paused = query.fetchStatus === 'paused';
  return {
    status: isEmpty(data) ? 'empty' : 'ok',
    data,
    stale: paused && now - query.dataUpdatedAt > staleTime,
    refreshing: query.fetchStatus === 'fetching',
    degraded: degraded?.(data) ?? [],
    updatedAt: query.dataUpdatedAt,
  };
}

/**
 * La misma vista con otros datos: una lista sacada de una respuesta (`{ alerts, degradedSections }`
 * → `alerts`) o filtrada en el cliente. El estado (cargando, sin red, error, datos viejos) no cambia;
 * `empty` u `ok` se recalculan sobre lo seleccionado, para que un filtro sin resultados sea un vacío.
 */
export function mapView<T, U>(
  view: QueryView<T>,
  select: (data: T) => U,
  isEmpty: (data: U) => boolean = defaultIsEmpty,
): QueryView<U> {
  if (view.status === 'loading') return view;
  if (view.status === 'offline' || view.status === 'error') {
    const { data, ...rest } = view;
    return data === undefined ? rest : { ...rest, data: select(data) };
  }
  const data = select(view.data);
  return { ...view, status: isEmpty(data) ? 'empty' : 'ok', data };
}

/** Motivos de un dato sin medir, tal como los lee el gestor junto a "No disponible". */
export const QUERY_REASONS = {
  loading: 'Cargando datos.',
  offline: 'Sin conexión: no se pudo consultar.',
  error: 'No se pudo cargar: el servicio no respondió.',
  missing: 'El servicio no envió este dato.',
} as const;

/**
 * Un valor de la vista como `Measured`. Solo hay valor si la consulta terminó con éxito, su
 * sección no está degradada y el dato no es null: nunca devuelve un 0 que no se midió (R5.3).
 */
export function measuredFrom<T, V>(
  view: QueryView<T>,
  pick: (data: T) => V | null | undefined,
  section?: string,
): Measured<V> {
  if (view.status === 'loading') return notMeasured(QUERY_REASONS.loading);
  if (view.status === 'offline') return notMeasured(QUERY_REASONS.offline);
  if (view.status === 'error') return notMeasured(QUERY_REASONS.error);
  const down = section ? view.degraded.find((item) => item.section === section) : undefined;
  if (down) return notMeasured(down.reason);
  const picked = pick(view.data);
  return picked === null || picked === undefined ? notMeasured(QUERY_REASONS.missing) : value(picked);
}
