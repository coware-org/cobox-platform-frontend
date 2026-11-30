/**
 * Nombres humanos de los objetos del dominio (ux-foundations R11). Solo lógica pura: este módulo
 * se importa desde `node:test` sin Vite, así que no importa servicios ni alias `@/`.
 */

/** Conductor de fleet y usuario de iam: solo los campos que sirven para nombrar. */
export type DriverIdentity = { id: string; email: string | null };
export type UserIdentity = { email: string | null; firstName: string | null; lastName: string | null };

/** driverId -> nombre visible. Se cruza por correo sin distinguir mayúsculas. */
export function buildDriverNameIndex(drivers: DriverIdentity[], users: UserIdentity[]): Map<string, string> {
  const namesByEmail = new Map<string, string>();
  for (const user of users) {
    const email = user.email?.trim().toLowerCase();
    const name = [user.firstName, user.lastName].map((part) => part?.trim() ?? '').filter(Boolean).join(' ');
    if (email && name) namesByEmail.set(email, name);
  }
  const index = new Map<string, string>();
  for (const driver of drivers) {
    const email = driver.email?.trim();
    const name = (email && namesByEmail.get(email.toLowerCase())) || email;
    if (name) index.set(String(driver.id), name);
  }
  return index;
}

// --- Tipos, enlaces y nombres (R11.1, R11.2) ---

export type EntityKind =
  | 'vehicle'
  | 'driver'
  | 'route'
  | 'order'
  | 'alert'
  | 'incident'
  | 'evidence'
  | 'maintenanceOrder'
  | 'user';

/** Pantalla y parámetro de detalle de cada tipo (R10.2). El usuario no tiene pantalla propia. */
const ENTITY_DETAIL: Record<Exclude<EntityKind, 'user'>, { path: string; param: string }> = {
  vehicle: { path: '/vehicles', param: 'vehicleId' },
  driver: { path: '/drivers', param: 'driverId' },
  route: { path: '/routes', param: 'routeId' },
  order: { path: '/orders', param: 'orderId' },
  alert: { path: '/smartvision', param: 'alertId' },
  incident: { path: '/incidents', param: 'incidentId' },
  evidence: { path: '/evidence-analyses', param: 'evidenceId' },
  maintenanceOrder: { path: '/maintenance', param: 'maintenanceOrderId' },
};

/**
 * Pantallas que ya abren su detalle desde la URL. Cada PR de pantalla añade la suya al migrarla;
 * hasta entonces `EntityLink` pinta el nombre sin enlace, para no llevar a una lista que lo ignora.
 */
export const ENTITY_ROUTES_READY: ReadonlySet<EntityKind> = new Set<EntityKind>(['alert', 'incident', 'evidence', 'maintenanceOrder', 'vehicle', 'driver', 'order', 'route']);

/** La URL del detalle (`/vehicles?vehicleId=10`), o null para el usuario. */
export function entityHref(kind: EntityKind, id: string): string | null {
  if (kind === 'user') return null;
  const { path, param } = ENTITY_DETAIL[kind];
  return `${path}?${param}=${encodeURIComponent(id)}`;
}

/** Como `entityHref`, pero solo si la pantalla de destino ya lee su parámetro. */
export function entityLinkHref(kind: EntityKind, id: string | null | undefined): string | null {
  const ref = id?.trim();
  if (!ref || !ENTITY_ROUTES_READY.has(kind)) return null;
  return entityHref(kind, ref);
}

export type VehicleSource = { id: string; plateNumber: string | null; brand?: string | null; model?: string | null };
export type DriverSource = DriverIdentity & { fullName?: string | null };
export type UserSource = UserIdentity & { id: string; auth0Subject: string | null };
export type RouteSource = { id: string; title: string | null };
export type OrderSource = { id: string; addressLine: string | null; city?: string | null };

/** Las listas que ya existen (`/vehicles`, `/drivers`, `/users`, `/routes`, `/orders`); las que falten, no se usan. */
export type EntitySources = {
  vehicles?: VehicleSource[];
  drivers?: DriverSource[];
  users?: UserSource[];
  routes?: RouteSource[];
  orders?: OrderSource[];
};

export type EntityNameResult = {
  name: string;
  /** Dato de apoyo: el correo de una persona, la ciudad de una orden. */
  secondary?: string;
  /** Solo para `title`: el identificador técnico que no se pinta (un subject de Auth0). */
  title?: string;
  /** false cuando el nombre es el último recurso ("Vehículo 10 (sin placa)"). */
  known: boolean;
  /** Un actor de sistema que es otro objeto (`incident:<uuid>`). */
  link?: { kind: EntityKind; id: string };
};

const NONE: EntityNameResult = { name: '—', known: false };
const SYSTEM_INCIDENT = 'incident:';

/** `google-oauth2|1005…`, `auth0|6650…`: nunca se pinta (R11.2, U14). */
const isSubject = (value: string) => value.includes('|');

const text = (value: string | null | undefined) => value?.trim() || null;
/** Los mappers de fleet rellenan la placa o el título que faltan con "Vehiculo #10" o "Ruta #6": no son nombres. */
const real = (value: string | null | undefined) => {
  const clean = text(value);
  return clean && !/^(?:Veh[ií]culo|Ruta) #\d+$/i.test(clean) ? clean : null;
};
const short = (id: string) => (id.length > 8 ? id.slice(0, 8) : id);
const fullName = (user: UserIdentity) =>
  [user.firstName, user.lastName].map((part) => part?.trim() ?? '').filter(Boolean).join(' ') || null;
const sameEmail = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(text(a) && text(b) && text(a)!.toLowerCase() === text(b)!.toLowerCase());
const found = (name: string, secondary?: string | null): EntityNameResult =>
  secondary ? { name, secondary, known: true } : { name, known: true };

function userName(ref: string, users: UserSource[] = []): EntityNameResult {
  if (ref.startsWith(SYSTEM_INCIDENT)) {
    const id = ref.slice(SYSTEM_INCIDENT.length);
    return { name: `Incidente ${short(id)}`, known: true, link: { kind: 'incident', id } };
  }
  const user = users.find((candidate) => candidate.id === ref || candidate.auth0Subject === ref);
  const name = user ? fullName(user) : null;
  if (user && name) return found(name, text(user.email));
  if (user && text(user.email)) return found(text(user.email)!);
  return { name: 'Usuario sin perfil', title: ref, known: false };
}

function driverName(id: string, sources: EntitySources): EntityNameResult {
  const driver = sources.drivers?.find((candidate) => candidate.id === id);
  const email = text(driver?.email);
  const contact = email && !isSubject(email) ? email : null;
  const user = email ? sources.users?.find((candidate) => sameEmail(candidate.email, email)) : undefined;
  const provided = text(driver?.fullName);
  const name = provided && !isSubject(provided) ? provided : user && fullName(user);
  if (name) return found(name, contact === name ? null : contact);
  if (contact) return { name: `Conductor sin nombre (${contact})`, known: false };
  return { name: `Conductor ${id} (sin nombre)`, known: false };
}

/**
 * Nombre humano de un objeto con los datos que ya expone el backend (R11.2). Nunca devuelve un
 * subject de Auth0, "#-" ni "Conductor #n": el último recurso dice qué falta. `provided` es el
 * nombre que ya trae el BFF y se prefiere a todo lo demás (R11.5).
 */
export function resolveEntityName(
  kind: EntityKind,
  ref: string | number | null | undefined,
  sources: EntitySources,
  provided?: string | null,
): EntityNameResult {
  const id = ref == null ? '' : String(ref).trim();
  if (!id) return NONE;
  const given = text(provided);
  if (given && !isSubject(given)) return found(given);

  switch (kind) {
    case 'vehicle': {
      const vehicle = sources.vehicles?.find((candidate) => candidate.id === id);
      const plate = real(vehicle?.plateNumber);
      const secondary = [text(vehicle?.brand), text(vehicle?.model)].filter(Boolean).join(' ');
      return { ...found(plate ?? `Vehículo ${id} (sin placa)`, secondary), known: Boolean(plate) };
    }
    case 'driver':
      return driverName(id, sources);
    case 'user':
      return userName(id, sources.users);
    case 'route': {
      const title = real(sources.routes?.find((route) => route.id === id)?.title);
      return title ? found(title) : { name: `Ruta ${id} (sin título)`, known: false };
    }
    case 'order': {
      const order = sources.orders?.find((candidate) => candidate.id === id);
      const address = text(order?.addressLine);
      return address ? found(address, text(order?.city)) : { name: `Orden ${id} (sin dirección)`, known: false };
    }
    case 'alert':
      return found(`Alerta ${short(id)}`);
    case 'incident':
      return found(`Incidente ${short(id)}`);
    case 'evidence':
      return found(`Evidencia ${short(id)}`);
    case 'maintenanceOrder':
      return found(`OT ${id}`);
  }
}

// --- Opciones de EntitySelect (R11.4) ---

/** Tipos que se eligen de una lista que ya existe. */
export type SelectableEntityKind = 'vehicle' | 'driver' | 'route' | 'order' | 'user';

export type EntityOption = { id: string; name: string; secondary?: string; search: string };

/** Minúsculas, sin tildes y sin separadores: "DMW-219" casa con "dmw219" y "mañana" con "manana". */
export function searchKey(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const idsOf: Record<SelectableEntityKind, (sources: EntitySources) => string[]> = {
  vehicle: (sources) => (sources.vehicles ?? []).map((item) => item.id),
  driver: (sources) => (sources.drivers ?? []).map((item) => item.id),
  route: (sources) => (sources.routes ?? []).map((item) => item.id),
  order: (sources) => (sources.orders ?? []).map((item) => item.id),
  user: (sources) => (sources.users ?? []).map((item) => item.id),
};

/** Una opción por objeto, con su nombre humano, ordenadas por nombre. */
export function entityOptions(kind: SelectableEntityKind, sources: EntitySources): EntityOption[] {
  return idsOf[kind](sources)
    .map((id) => {
      const { name, secondary } = resolveEntityName(kind, id, sources);
      const option: EntityOption = { id, name, search: searchKey(`${name} ${secondary ?? ''}`) };
      return secondary ? { ...option, secondary } : option;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Las opciones que contienen el texto buscado en su nombre o en su dato de apoyo. */
export function filterEntityOptions(options: EntityOption[], query: string): EntityOption[] {
  const key = searchKey(query);
  return key ? options.filter((option) => option.search.includes(key)) : options;
}

// --- Usuarios de iam (`GET /api/v1/users`) ---

type BackendUser = { id?: number | string | null; auth0Subject?: string | null; email?: string | null; firstName?: string | null; lastName?: string | null };

/** `UserResource` de iam (`id`, `auth0Subject`, `email`, `firstName`, `lastName`) en arreglo o en `{ data }`. */
export function toUserSources(data: unknown): UserSource[] {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && 'data' in data && Array.isArray(data.data)
      ? data.data
      : [];
  return (list as (BackendUser | null)[])
    .filter((user): user is BackendUser => user != null && user.id != null && String(user.id).trim() !== '')
    .map((user) => ({
      id: String(user.id),
      auth0Subject: user.auth0Subject ?? null,
      email: user.email ?? null,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
    }));
}
