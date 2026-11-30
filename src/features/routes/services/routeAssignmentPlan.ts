import type { DriverStatus } from '../../drivers/types/index.ts';
import type { OrderStatus } from '../../orders/types/index.ts';
import type { RouteStatus } from '../types/index.ts';

/**
 * Vista minima de la ruta que necesita el calculo del plan. Se declara aqui,
 * en vez de reusar el recurso completo, para que el modulo no dependa de la
 * forma del recurso y sus pruebas puedan construir casos minimos.
 */
export type RouteAssignmentSnapshot = {
  id: string;
  status: RouteStatus;
  vehicleId: string | null;
  driverId: string | null;
  orderIds: string[];
  finishedOrderIds: string[];
};

/** Proyeccion de la orden necesaria para decidir si exige marcado previo. */
export type OrderCandidate = {
  id: string;
  status: OrderStatus;
};

export type RouteAssignmentSelection = {
  orderIds: string[];
  vehicleId: string;
  driverId: string;
  startRoute: boolean;
};

export type RouteAssignmentPlan = {
  orderIdsToMarkReady: string[];
  orderIdsToAdd: string[];
  vehicleIdToAssign: string | null;
  driverIdToAssign: string | null;
  shouldStartRoute: boolean;
};

// PROCESSING queda fuera: el backend solo marca como lista una orden RECEIVED
// (`Order.markAsReadyForDispatch`) y solo agrega a la ruta las READY_FOR_DISPATCH,
// asi que una orden PROCESSING fallaria siempre.
const ASSIGNABLE_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  'RECEIVED',
  'READY_FOR_DISPATCH',
]);

const NEEDS_READY_MARK_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>(['RECEIVED']);

/**
 * Estados en los que el backend todavia acepta ordenes en la ruta
 * (`ACTIVE_ROUTE_STATUSES` en fleet). Se compara como texto porque el backend
 * tambien puede devolver CANCELLED, que el tipo del front no modela.
 */
const ACTIVE_ROUTE_STATUSES: ReadonlySet<string> = new Set<string>(['PLANNED', 'IN_PROGRESS']);

function isActiveRoute(route: { status: string }): boolean {
  return ACTIVE_ROUTE_STATUSES.has(route.status);
}

function routeOrderIds(route: RouteAssignmentSnapshot): string[] {
  return [...(route.orderIds ?? []), ...(route.finishedOrderIds ?? [])];
}

export function isAssignableOrderStatus(status: OrderStatus): boolean {
  return ASSIGNABLE_ORDER_STATUSES.has(status);
}

function needsReadyMark(status: OrderStatus): boolean {
  return NEEDS_READY_MARK_STATUSES.has(status);
}

/**
 * Compara la seleccion del usuario contra el estado vigente de la ruta y
 * devuelve unicamente las operaciones pendientes, en orden reproducible.
 *
 * El plan es un valor puro: no muta sus entradas, no realiza entrada-salida y
 * no lanza ante datos incompletos. Un plan vacio significa que guardar no tiene
 * nada que hacer, y por lo tanto no debe producir ninguna peticion.
 */
export function buildPlan(
  route: RouteAssignmentSnapshot,
  selection: RouteAssignmentSelection,
  orders: readonly OrderCandidate[],
): RouteAssignmentPlan {
  const assignedOrderIds = new Set(routeOrderIds(route));
  const statusByOrderId = new Map(orders.map((order) => [order.id, order.status]));

  const orderIdsToAdd: string[] = [];
  const orderIdsToMarkReady: string[] = [];

  for (const orderId of selection.orderIds) {
    if (assignedOrderIds.has(orderId)) continue;

    const status = statusByOrderId.get(orderId);
    if (status === undefined || !isAssignableOrderStatus(status)) continue;

    orderIdsToAdd.push(orderId);
    if (needsReadyMark(status)) orderIdsToMarkReady.push(orderId);
  }

  const vehicleIdToAssign =
    selection.vehicleId && selection.vehicleId !== route.vehicleId ? selection.vehicleId : null;
  const driverIdToAssign =
    selection.driverId && selection.driverId !== route.driverId ? selection.driverId : null;

  return {
    orderIdsToMarkReady,
    orderIdsToAdd,
    vehicleIdToAssign,
    driverIdToAssign,
    shouldStartRoute: selection.startRoute && route.status === 'PLANNED',
  };
}

export function isPlanEmpty(plan: RouteAssignmentPlan): boolean {
  return (
    plan.orderIdsToMarkReady.length === 0 &&
    plan.orderIdsToAdd.length === 0 &&
    plan.vehicleIdToAssign === null &&
    plan.driverIdToAssign === null &&
    !plan.shouldStartRoute
  );
}

/**
 * Ordenes que se pueden agregar a la ruta. Con `routes` se descartan ademas las
 * que ya estan en otra ruta activa: el backend las rechaza con 409.
 */
export function candidateOrdersForRoute<T extends OrderCandidate>(
  orders: readonly T[],
  route: RouteAssignmentSnapshot,
  routes: readonly RouteAssignmentSnapshot[] = [],
): T[] {
  const assignedOrderIds = new Set(routeOrderIds(route));
  const busyOrderIds = new Set(
    routes.filter((other) => other.id !== route.id && isActiveRoute(other)).flatMap((other) => other.orderIds ?? []),
  );

  return orders.filter(
    (order) => !assignedOrderIds.has(order.id) && !busyOrderIds.has(order.id) && isAssignableOrderStatus(order.status),
  );
}

export type AssignmentAvailability = {
  canEditOrders: boolean;
  canEditVehicle: boolean;
  canEditDriver: boolean;
};

/**
 * Que dimensiones de la ruta admite cambiar el backend hoy: ordenes solo en
 * rutas activas; vehiculo y conductor solo en PLANNED y si aun no tienen uno
 * (reemplazarlo responde 409, `RouteCommandServiceImpl`).
 */
export function assignmentAvailability(route: RouteAssignmentSnapshot): AssignmentAvailability {
  const isPlanned = route.status === 'PLANNED';

  return {
    canEditOrders: isActiveRoute(route),
    canEditVehicle: isPlanned && !route.vehicleId,
    canEditDriver: isPlanned && !route.driverId,
  };
}

export function assignableVehicles<T extends { id: string; status: string | null }>(
  vehicles: readonly T[],
  route: RouteAssignmentSnapshot,
): T[] {
  return vehicles.filter(
    (vehicle) => vehicle.status === 'OPERATIONAL' || vehicle.id === route.vehicleId,
  );
}

export function assignableDrivers<T extends { id: string; status: string }>(
  drivers: readonly T[],
  route: RouteAssignmentSnapshot,
): T[] {
  return drivers.filter((driver) => driver.status === 'AVAILABLE' || driver.id === route.driverId);
}

/**
 * Rutas que aceptarian la orden: activas y sin contenerla. Si la orden ya esta
 * en una ruta activa no hay destino posible (el backend responde 409 y no
 * existe endpoint para quitarla de su ruta actual).
 */
export function candidateRoutesForOrder<T extends RouteAssignmentSnapshot>(
  routes: readonly T[],
  orderId: string,
): T[] {
  const active = routes.filter(isActiveRoute);
  if (active.some((route) => (route.orderIds ?? []).includes(orderId))) return [];

  return active.filter((route) => !routeOrderIds(route).includes(orderId));
}

/** El backend solo asigna conductores `AVAILABLE` (`Driver.hasAvailable`). */
export function canDriverTakeRoute(status: DriverStatus): boolean {
  return status === 'AVAILABLE';
}

/** Rutas a las que se puede asignar un conductor: planificadas y sin conductor. */
export function assignableRoutesForDriver<T extends RouteAssignmentSnapshot>(routes: readonly T[]): T[] {
  return routes.filter((route) => route.status === 'PLANNED' && !route.driverId);
}
