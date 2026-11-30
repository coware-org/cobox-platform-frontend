/**
 * Estado de la vista en la URL (ux-foundations R10). Filtros, búsqueda, orden y página viven en
 * `?…` con `replace`; el elemento abierto (`?alertId=`) usa `push`, para que "Atrás" cierre el
 * detalle y vuelva a la lista con el mismo filtro (U21, T10).
 *
 * Cada parámetro tiene un códec tipado. Un valor por defecto no se escribe en la URL y uno
 * desconocido se ignora (se lee el valor por defecto): un enlace viejo o mal copiado nunca rompe
 * la pantalla.
 */
import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

// Métodos, no propiedades función: así un `Codec<'OPEN' | 'all'>` cabe en un esquema de `Codec<unknown>`.
export type Codec<T> = {
  defaultValue: T;
  /** `undefined` si el texto no es un valor válido: se usa el valor por defecto. */
  parse(raw: string): T | undefined;
  serialize(value: T): string;
};

export type UrlSchema = Record<string, Codec<unknown>>;
export type UrlStateOf<S extends UrlSchema> = { [K in keyof S]: S[K] extends Codec<infer T> ? T : never };

/** Texto libre (búsqueda). Se recortan los espacios; vacío es el valor por defecto. */
export function text(options: { default?: string } = {}): Codec<string> {
  return {
    defaultValue: options.default ?? '',
    parse: (raw) => raw.trim() || undefined,
    serialize: (value) => value.trim(),
  };
}

/** Uno de una lista cerrada (`?status=OPEN`). */
export function enumValue<const V extends string>(values: readonly V[], options: { default: V }): Codec<V> {
  return {
    defaultValue: options.default,
    parse: (raw) => (values as readonly string[]).includes(raw) ? (raw as V) : undefined,
    serialize: (value) => value,
  };
}

/**
 * Varios de una lista cerrada, separados por comas (`?severity=CRITICAL,HIGH`), en el orden de la
 * lista y sin repetir. Los desconocidos se descartan; si no queda ninguno, el valor por defecto.
 */
export function enumList<const V extends string>(values: readonly V[], options: { default?: readonly V[] } = {}): Codec<V[]> {
  const canonical = (items: readonly string[]) => values.filter((value) => items.includes(value));
  return {
    defaultValue: canonical(options.default ?? []),
    parse: (raw) => {
      const items = canonical(raw.split(',').map((item) => item.trim()));
      return items.length > 0 ? items : undefined;
    },
    serialize: (items) => canonical(items).join(','),
  };
}

/**
 * Uno de una lista cerrada, o un grupo con nombre (`pending` = abiertas, programadas o en curso).
 * En la URL el grupo se escribe como la lista de sus miembros (`?status=OPEN,SCHEDULED,IN_PROGRESS`)
 * y se lee en cualquier orden: así lo enlaza el dashboard de atención (attention-dashboard R9).
 */
export function enumGroup<const V extends string>(
  values: readonly V[],
  options: { default: V; group: V; members: readonly string[] },
): Codec<V> {
  const { group, members } = options;
  const isGroup = (raw: string) => {
    const items = new Set(raw.split(',').map((item) => item.trim()));
    return items.size === members.length && members.every((member) => items.has(member));
  };
  return {
    defaultValue: options.default,
    parse: (raw) => (isGroup(raw) ? group : (values as readonly string[]).includes(raw) ? (raw as V) : undefined),
    serialize: (value) => (value === group ? members.join(',') : value),
  };
}

/** Entero acotado (`?page=2`). Fuera de rango o con decimales se ignora. */
export function int(options: { default: number; min?: number; max?: number }): Codec<number> {
  const { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = options;
  return {
    defaultValue: options.default,
    parse: (raw) => {
      if (!/^-?\d+$/.test(raw.trim())) return undefined;
      const value = Number(raw);
      return value >= min && value <= max ? value : undefined;
    },
    serialize: (value) => String(value),
  };
}

/** Un criterio de orden: el mismo formato que `SortingState` de TanStack. */
export type SortItem = { id: string; desc: boolean };

function parseSort(raw: string, fields: readonly string[]): SortItem[] {
  const seen = new Set<string>();
  const items: SortItem[] = [];
  for (const part of raw.split(',')) {
    const [id, direction] = part.trim().split(':');
    if (!fields.includes(id) || seen.has(id) || (direction !== 'asc' && direction !== 'desc')) continue;
    seen.add(id);
    items.push({ id, desc: direction === 'desc' });
  }
  return items;
}

/** Orden `campo:asc|desc`, uno o varios (`?sort=severity:desc,createdAt:asc`), solo de campos conocidos. */
export function sort(fields: readonly string[], options: { default?: string } = {}): Codec<SortItem[]> {
  return {
    defaultValue: parseSort(options.default ?? '', fields),
    parse: (raw) => {
      const items = parseSort(raw, fields);
      return items.length > 0 ? items : undefined;
    },
    serialize: (items) => items.map((item) => `${item.id}:${item.desc ? 'desc' : 'asc'}`).join(','),
  };
}

/** Día de calendario `AAAA-MM-DD` (`?from=2026-11-30`), sin hora ni zona. */
export function date(options: { default?: string | null } = {}): Codec<string | null> {
  return {
    defaultValue: options.default ?? null,
    parse: (raw) => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
      if (!match) return undefined;
      const [year, month, day] = match.slice(1).map(Number);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day
        ? raw.trim()
        : undefined;
    },
    serialize: (value) => value ?? '',
  };
}

/** Lee la URL con el esquema: cada parámetro ausente o desconocido toma su valor por defecto. */
export function decodeUrlState<S extends UrlSchema>(schema: S, params: URLSearchParams): UrlStateOf<S> {
  const state: Record<string, unknown> = {};
  for (const [key, codec] of Object.entries(schema)) {
    const raw = params.get(key);
    const parsed = raw === null ? undefined : codec.parse(raw);
    state[key] = parsed === undefined ? codec.defaultValue : parsed;
  }
  return state as UrlStateOf<S>;
}

/** Parámetro de página: cambiar cualquier otro (un filtro, el orden) vuelve a la primera. */
export const PAGE_KEY = 'page';

/**
 * La URL siguiente tras aplicar `patch`. Conserva los parámetros que no son del esquema
 * (`?alertId=`), no escribe los valores por defecto y, si el cambio no toca la página, la quita.
 */
export function encodeUrlState<S extends UrlSchema>(
  schema: S,
  params: URLSearchParams,
  patch: Partial<UrlStateOf<S>>,
): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    const codec = schema[key];
    if (!codec || value === undefined) continue;
    const serialized = codec.serialize(value);
    if (serialized === '' || serialized === codec.serialize(codec.defaultValue)) next.delete(key);
    else next.set(key, serialized);
  }
  if (PAGE_KEY in schema && !(PAGE_KEY in patch)) next.delete(PAGE_KEY);
  return next;
}

/**
 * `const [state, setState] = useUrlState(schema)`. `setState` escribe con `replace`: cambiar un
 * filtro no llena el historial. El esquema debe ser estable (declarado fuera del componente).
 */
export function useUrlState<S extends UrlSchema>(schema: S): [UrlStateOf<S>, (patch: Partial<UrlStateOf<S>>) => void] {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const search = params.toString();
  const state = useMemo(() => decodeUrlState(schema, new URLSearchParams(search)), [schema, search]);
  const locationState: unknown = location.state;
  const setState = useCallback(
    (patch: Partial<UrlStateOf<S>>) =>
      setParams((current) => encodeUrlState(schema, current, patch), { replace: true, state: locationState }),
    [schema, setParams, locationState],
  );
  return [state, setState];
}

/** Marca en `location.state` de un detalle abierto desde la lista: cerrar puede volver atrás. */
export type DetailLocationState = { fromList?: boolean };

export function isFromList(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as DetailLocationState).fromList === true;
}

export type DetailNavigation =
  | { kind: 'push' | 'replace'; params: URLSearchParams; state: DetailLocationState | null }
  | { kind: 'back' };

/**
 * Abrir un detalle: `push` con la marca `fromList`, para que "Atrás" vuelva a la lista. Si ya hay
 * uno abierto desde la lista, se sustituye (`replace`) y "Atrás" sigue llevando a la lista.
 */
export function openDetailNavigation(params: URLSearchParams, key: string, id: string, state: unknown): DetailNavigation {
  const next = new URLSearchParams(params);
  next.set(key, id);
  const replacing = params.has(key) && isFromList(state);
  return { kind: replacing ? 'replace' : 'push', params: next, state: { fromList: true } };
}

/**
 * Cerrar un detalle: atrás si se abrió desde la lista; si llegó por un enlace (la campana, otra
 * pantalla, una URL compartida), se quita el parámetro con `replace` para no sacar al gestor de la app.
 */
export function closeDetailNavigation(params: URLSearchParams, key: string, state: unknown): DetailNavigation {
  if (isFromList(state)) return { kind: 'back' };
  const next = new URLSearchParams(params);
  next.delete(key);
  return { kind: 'replace', params: next, state: null };
}

export type UrlDetail = { id: string | null; open: (id: string) => void; close: () => void };

/** Fleet usa IDs numéricos; el parámetro de detalle termina en la ruta de la API. */
export function isFleetId(id: string | null): id is string {
  return id !== null && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
}

/** El elemento abierto de una lista (`useUrlDetail('alertId')`). */
export function useUrlDetail(key: string): UrlDetail {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const id = params.get(key)?.trim() || null;
  const locationState: unknown = location.state;

  const go = useCallback(
    (target: DetailNavigation) => {
      if (target.kind === 'back') navigate(-1);
      else navigate({ search: target.params.toString() }, { replace: target.kind === 'replace', state: target.state });
    },
    [navigate],
  );
  const open = useCallback(
    (nextId: string) => go(openDetailNavigation(params, key, nextId, locationState)),
    [go, params, key, locationState],
  );
  const close = useCallback(() => go(closeDetailNavigation(params, key, locationState)), [go, params, key, locationState]);
  return { id, open, close };
}
