import type { CoboxRole } from '../../../app/auth/roles.ts';
import type { OrderStatus } from '../types/index.ts';

export type OrderDetailActions = {
  canMarkReady: boolean;
  canMarkInTransit: boolean;
  canComplete: boolean;
};

/**
 * Acciones del detalle de orden. Transito y entrega son `hasRole('DRIVER')` en
 * delivery (`OrderController`), asi que al gestor le responderian 403.
 */
export function orderDetailActions(status: OrderStatus, roles: readonly CoboxRole[]): OrderDetailActions {
  const isDriver = roles.includes('ROLE_DRIVER');

  return {
    canMarkReady: status === 'RECEIVED',
    canMarkInTransit: status === 'READY_FOR_DISPATCH' && isDriver,
    canComplete: status === 'IN_TRANSIT' && isDriver,
  };
}
