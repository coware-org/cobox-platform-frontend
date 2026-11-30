import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderDetailActions } from '../src/features/orders/services/orderActions.ts';
import type { OrderStatus } from '../src/features/routes/types/index.ts';

// --- 7. Acciones de la orden segun el rol -------------------------------------

test('el gestor no ve las acciones de transito ni de entrega', () => {
  const manager = ['ROLE_MANAGER'] as const;

  assert.deepEqual(orderDetailActions('READY_FOR_DISPATCH' as OrderStatus, manager), {
    canMarkReady: false,
    canMarkInTransit: false,
    canComplete: false,
  });
  assert.equal(orderDetailActions('IN_TRANSIT' as OrderStatus, manager).canComplete, false);
  assert.equal(orderDetailActions('RECEIVED' as OrderStatus, manager).canMarkReady, true);
});

test('el conductor conserva las acciones de transito y entrega', () => {
  const driver = ['ROLE_DRIVER'] as const;

  assert.equal(orderDetailActions('READY_FOR_DISPATCH' as OrderStatus, driver).canMarkInTransit, true);
  assert.equal(orderDetailActions('IN_TRANSIT' as OrderStatus, driver).canComplete, true);
});
