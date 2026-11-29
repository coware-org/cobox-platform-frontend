import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vite } from './helpers/vite.mjs';

const { ordersService } = await vite.ssrLoadModule('/src/features/orders/services/ordersService.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { OrderFormDialog } = await vite.ssrLoadModule('/src/features/orders/components/OrderFormDialog.tsx');
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');

test('la lista para órdenes solo incluye usuarios con ROLE_CLIENT', async () => {
  const originalAdapter = fleetApi.defaults.adapter;
  fleetApi.defaults.adapter = async (config) => ({
    config,
    status: 200,
    statusText: 'OK',
    headers: {},
    data: [
      { id: 12, email: 'cliente@example.test', firstName: 'Ana', lastName: 'Ríos', roles: ['ROLE_CLIENT'] },
      { id: 13, email: 'driver@example.test', firstName: 'Luis', lastName: 'Paz', roles: ['ROLE_DRIVER'] },
      { id: 14, email: 'manager@example.test', firstName: 'Eva', lastName: 'Sol', roles: ['ROLE_MANAGER'] },
    ],
  });

  try {
    assert.deepEqual(await ordersService.getClients(), [
      { id: 12, name: 'Ana Ríos', email: 'cliente@example.test' },
    ]);
  } finally {
    fleetApi.defaults.adapter = originalAdapter;
  }
});

test('el formulario ofrece un selector de clientes y no un campo para escribir el ID', () => {
  const html = renderToStaticMarkup(createElement(OrderFormDialog, {
    open: true,
    isSubmitting: false,
    clients: [{ id: 12, name: 'Ana Ríos', email: 'ana@example.test' }],
    isClientsLoading: false,
    isClientsError: false,
    onRetryClients: () => {},
    onClose: () => {},
    onSubmit: () => {},
  }));

  assert.match(html, /<select[^>]*id="order-client"/);
  assert.match(html, /grid min-w-0 gap-4 md:grid-cols-2/);
  assert.match(html, /class="[^"]*w-full min-w-0"/);
  assert.match(html, /Ana Ríos — ana@example\.test/);
  assert.doesNotMatch(html, /ID del Cliente/);
  assert.doesNotMatch(html, /placeholder="Ej\. 1"/);
});
