import { searchKey } from '@/lib/domain/entities';
import { QUERY_REASONS, type QueryView } from '@/lib/queryView';
import type { Order, OrderStatus } from '../types';

export const ORDER_STATUS_FILTERS = [
  'all', 'RECEIVED', 'PROCESSING', 'READY_FOR_DISPATCH', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED',
] as const satisfies readonly ('all' | OrderStatus)[];

/** Sección de la vista que falta si las rutas no cargan: sin ellas no se sabe la ruta de la orden. */
export const ROUTES_SECTION = 'routes';

/** "Orden 61": el identificador corto que acompaña a la dirección. */
export const orderLabel = (order: Pick<Order, 'id'>) => `Orden ${order.id}`;

export function orderCounts(orders: Order[]) {
  const count = (status: OrderStatus) => orders.filter((order) => order.status === status).length;
  return {
    total: orders.length,
    ready: count('READY_FOR_DISPATCH'),
    inTransit: count('IN_TRANSIT'),
    delivered: count('DELIVERED'),
  };
}

/** Busca por número, dirección, ciudad y título de la ruta, sin tildes ni mayúsculas. */
export function orderMatches(order: Order, term: string): boolean {
  if (!term) return true;
  return [order.id, order.addressLine, order.city, order.assignment.routeTitle ?? '']
    .some((field) => searchKey(field).includes(term));
}

/**
 * La lista de órdenes depende también de las rutas: la ruta, el conductor y el vehículo de una
 * orden salen de la ruta que la contiene. Mientras las rutas cargan, la lista carga; si fallan,
 * las órdenes se ven igual y la sección `routes` queda degradada, para que la columna diga
 * "No disponible" y no "Sin ruta" (U02).
 */
export function withRoutes<T>(orders: QueryView<T>, routes: QueryView<unknown>): QueryView<T> {
  if (orders.status !== 'ok' && orders.status !== 'empty') return orders;
  if (routes.status === 'loading') return { status: 'loading' };
  if ((routes.status === 'offline' || routes.status === 'error') && routes.data === undefined) {
    const reason = routes.status === 'offline' ? QUERY_REASONS.offline : QUERY_REASONS.error;
    return { ...orders, degraded: [...orders.degraded, { section: ROUTES_SECTION, reason }] };
  }
  const refreshing = orders.refreshing || ((routes.status === 'ok' || routes.status === 'empty') && routes.refreshing);
  return { ...orders, refreshing };
}

export function routesUnavailable(view: QueryView<unknown>): boolean {
  return (view.status === 'ok' || view.status === 'empty') && view.degraded.some(({ section }) => section === ROUTES_SECTION);
}
