import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from './fixtures/orders.json' with { type: 'json' };
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';
import { vite } from './helpers/vite.mjs';

const { OrdersPage } = await vite.ssrLoadModule('/src/features/orders/pages/OrdersPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { visibleAtWidth } = await vite.ssrLoadModule('/src/components/ui/data-table-layout.ts');
/** La orden ya mapeada, como la deja `ordersService` en la caché. */
const toOrder = (order) => ({
  id: String(order.id), clientId: order.clientId, addressLine: order.addressLine, city: order.city, country: order.country,
  postalCode: order.postalCode, referenceLatitude: 0, referenceLongitude: 0, notes: order.notes, weightKg: order.weightKg,
  status: order.orderStatus, createdAt: order.createdAt ?? null,
  assignment: { routeId: null, routeTitle: null, driverId: null, driverName: null, driverEmail: null, driverLicenceNumber: null, vehicleId: null, vehiclePlate: null },
});

const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const pathOf = (file) => new URL(`../${file}`, import.meta.url);
const read = (file) => readFileSync(pathOf(file), 'utf8');

function checkScreen(files) {
  for (const file of files) {
    assert.ok(MIGRATED_FILES.includes(file), file);
    assert.deepEqual(read(file).split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
    assert.doesNotMatch(read(file), /\bMetricCard\b|<Badge\b/, file);
  }
  assert.deepEqual(checkFiles(files), []);
}

/** Columnas de la tabla con su prioridad y ancho mínimo, del HTML del servidor. */
function columnsOf(html) {
  const headers = [...html.matchAll(/<th[^>]*data-column="([^"]+)"[^>]*data-priority="(\d)"[^>]*><div aria-hidden="true" style="min-width:([\d.]+)rem">/g)];
  return headers.map(([, id, priority, minWidth]) => ({ id, priority: Number(priority), minWidth: Number(minWidth) }));
}

/** Las columnas visibles a cada ancho de ventana y que caben sin desplazamiento horizontal (R7.2). */
function assertFits(columns, expected) {
  assert.ok(columns.length > 0 && columns.every(({ minWidth }) => minWidth > 0));
  for (const [viewport, ids] of Object.entries(expected)) {
    const rem = 16;
    // Menú de 16rem, padding lg:p-8 a ambos lados, borde lateral, scroll vertical y borde de tabla.
    const container = Number(viewport) - 20 * rem - 1 - 17 - 2;
    const visible = columns.filter(({ priority }) => visibleAtWidth(priority, container / rem));
    assert.deepEqual(visible.map(({ id }) => id), ids, `${viewport} px`);
    const needed = visible.reduce((sum, { minWidth }) => sum + (minWidth + 1.5) * rem, 17);
    assert.ok(needed <= container, `${viewport} px: ${needed} px de columnas en ${container} px`);
  }
}

test('Órdenes usa tokens, copy revisado y primitivas compartidas', () => {
  checkScreen([
    'src/features/orders/pages/OrdersPage.tsx',
    'src/features/orders/model/orderList.ts',
    'src/features/orders/components/OrderDrawer.tsx',
    'src/features/orders/components/OrderTraceability.tsx',
  ]);
  // El panel en línea y sus etiquetas propias no vuelven.
  assert.doesNotMatch(read('src/features/orders/pages/OrdersPage.tsx'), /statusClasses|statusLabels|lg:col-span-2|useReactTable/);
});

test('Órdenes: las columnas caben a 1024, 1280, 1440 y 1920 px', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(['orders'], fixture.orders.map(toOrder));
  client.setQueryData(['routes', 'fleet'], []);
  client.setQueryData(['drivers'], []);
  client.setQueryData(['vehicles', 'fleet'], []);
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/orders'] },
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(OrdersPage)))));
  client.clear();
  const essential = ['id', 'route', 'status'];
  const wide = ['id', 'route', 'driver', 'status', 'createdAt'];
  assertFits(columnsOf(html), {
    1024: essential,
    1280: wide,
    1440: wide,
    1920: ['id', 'route', 'driver', 'vehicle', 'weight', 'status', 'createdAt'],
  });
});

test('Rutas usa tokens, copy revisado y el mapa único de estados', () => {
  checkScreen(['src/features/routes/pages/RoutesPage.tsx', 'src/features/routes/components/RouteDrawer.tsx']);
  for (const file of ['RouteStatusBadge.tsx', 'RouteDetailsPanel.tsx', 'routeStatus.ts']) {
    assert.ok(!existsSync(pathOf(`src/features/routes/components/${file}`)), file);
  }
  assert.ok(!existsSync(pathOf('src/modules/routes')));
  // Sus tipos en minúsculas solo los usaba el servicio que llamaba esa copia: ninguno vuelve.
  assert.ok(!existsSync(pathOf('src/modules/fleet.types.ts')));
  assert.ok(!existsSync(pathOf('src/services/fleet.service.ts')));
  // La tarjeta se rehace en el despacho (paso 3); aquí solo cambia su badge.
  assert.match(read('src/features/routes/components/RouteCard.tsx'), /<StatusBadge domain="route\.status"/);
});
