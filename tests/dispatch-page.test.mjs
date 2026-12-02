import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axeBlockingViolations } from './helpers/axe.mjs';
import { vite } from './helpers/vite.mjs';

const { DispatchPage } = await vite.ssrLoadModule('/src/features/dispatch/DispatchPage.tsx');
const { dispatchAvailabilityKey, applyDispatchAction, loadDispatchAvailability } = await vite.ssrLoadModule('/src/features/dispatch/availability.ts');
const { CreateRouteDialog } = await vite.ssrLoadModule('/src/features/routes/components/CreateRouteDialog.tsx');
const { validateCreateRoute } = await vite.ssrLoadModule('/src/features/routes/validations/index.ts');
const { parseLimaDateTimeInput } = await vite.ssrLoadModule('/src/utils/dates.ts');
const { routesService } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { AdministrativeCloseDialog } = await vite.ssrLoadModule('/src/features/orders/components/AdministrativeCloseDialog.tsx');
const { ordersService } = await vite.ssrLoadModule('/src/features/orders/services/ordersService.ts');
const { apiClient, fleetApi } = await vite.ssrLoadModule('/src/services/index.ts');
const noop = () => {};
const window = { from: '2030-01-01T13:00:00.000Z', to: '2030-01-01T23:00:00.000Z' };

function render(node, configure = noop, url = '/dispatch?date=2030-01-01') {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  configure(client);
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [url] }, createElement(QueryClientProvider, { client },
      createElement(ToastContext.Provider, { value: { toast: noop } }, node))),
  );
  client.clear();
  return html;
}

test('despacho muestra disponibilidad, el aviso de activación y la falta de pedidos sin inventar datos', async () => {
  const html = render(createElement(DispatchPage), (client) => {
    client.setQueryData([...dispatchAvailabilityKey, { window, onlyAvailable: false, limit: 12 }], {
      asOf: '2030-01-01T13:00:00Z',
      routes: { nextCursor: null, items: [{
        id: 12, title: 'Ruta Centro', status: 'PLANNED', window, vehicleId: null, driverId: null,
        loadKg: 20, remainingKg: null, reasons: [],
      }] },
      drivers: { nextCursor: null, items: [{
        id: 4, fullName: 'Ana Pérez', email: null, available: true,
        reasons: [{ code: 'ACCOUNT_PENDING_ACTIVATION', blocking: false, message: 'Activa su cuenta antes de arrancar.' }],
      }] },
      vehicles: { nextCursor: 'VEHICLES-cursor', items: [{
        id: 5, plateNumber: 'ABC-123', capacityKg: 100, available: false,
        reasons: [{ code: 'BOOKED', blocking: true, message: 'Reservado por la ruta 31.' }],
      }] },
      orders: null,
      degradedSections: [{ section: 'orders', reason: 'Delivery no respondió.' }],
    });
  });
  for (const text of ['Ruta Centro', 'Ana Pérez', 'Activa su cuenta', 'Reservado por la ruta 31', 'Delivery no respondió', 'Siguiente']) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /1 ene 2030/);
  assert.match(html, /Restricción\. <\/span>Reservado por la ruta 31\./);
  assert.doesNotMatch(html, /Añadir a la ruta|Asignar conductor|Asignar vehículo/);
  assert.deepEqual(await axeBlockingViolations(html), []);
});

test('crear ruta requiere una ventana ordenada y usa la hora de Lima con independencia del navegador', async () => {
  const html = render(createElement(CreateRouteDialog, {
    open: true, onClose: noop, onSubmit: noop, initialWindow: { from: '2030-01-01T08:00', to: '2030-01-01T18:00' },
  }));
  assert.equal((html.match(/type="datetime-local"/g) ?? []).length, 2);
  assert.match(html, /Hora de Lima/i);
  assert.match(html, /1 ene 2030/);
  assert.deepEqual(await axeBlockingViolations(html), []);
  assert.equal(parseLimaDateTimeInput('2030-01-01T08:00')?.toISOString(), window.from);
  assert.equal(parseLimaDateTimeInput('2030-02-31T08:00'), null);
  assert.equal(validateCreateRoute({ title: 'Ruta Centro', scheduledStart: window.from, estimatedEnd: window.to }), null);
  assert.match(validateCreateRoute({ title: 'Ruta Centro', scheduledStart: window.to, estimatedEnd: window.from }), /posterior/);
});

test('la consulta pagina por sección y las escrituras envían ventana y versión', async () => {
  const previous = [apiClient.defaults.adapter, fleetApi.defaults.adapter];
  const requests = [];
  const adapter = async config => {
    requests.push({ path: config.url, method: config.method, data: JSON.parse(config.data) });
    return {
      data: { id: 12, routeStatus: 'PLANNED', ordersIds: [], finishedOrderIds: [] },
      status: 200, statusText: 'OK', headers: {}, config,
    };
  };
  apiClient.defaults.adapter = adapter;
  fleetApi.defaults.adapter = adapter;

  try {
    await loadDispatchAvailability({ window, onlyAvailable: true, limit: 12 }, undefined, { section: 'ORDERS', cursor: 'abc' });
    await routesService.createRoute({ title: '  Ruta Centro  ', scheduledStart: window.from, estimatedEnd: window.to });
    await applyDispatchAction('12', 7, { kind: 'driver', id: 4, label: 'Ana Pérez' });
    await applyDispatchAction('12', 8, { kind: 'order', id: 15, label: 'Orden 15' });
    await ordersService.closeAdministratively('15', '  Confirmado por almacén  ');
  } finally {
    [apiClient.defaults.adapter, fleetApi.defaults.adapter] = previous;
  }

  assert.deepEqual(requests, [
    { path: '/api/v1/desktop/dispatch/availability', method: 'post',
      data: { window, onlyAvailable: true, limit: 12, include: ['ORDERS'], cursor: 'abc' } },
    { path: '/api/v1/routes', method: 'post',
      data: { title: 'Ruta Centro', scheduledStart: window.from, estimatedEnd: window.to } },
    { path: '/api/v1/routes/12/driver', method: 'put', data: { driverId: 4, expectedVersion: 7 } },
    { path: '/api/v1/routes/12/orders', method: 'post', data: { orderId: 15, expectedVersion: 8 } },
    { path: '/api/v1/orders/15/administrative-close', method: 'patch', data: { reason: 'Confirmado por almacén' } },
  ]);
});

test('el cierre administrativo pide un motivo y confirma la orden afectada', async () => {
  const html = render(createElement(AdministrativeCloseDialog, { orderId: '15', onClose: noop, onAccepted: noop }));
  assert.match(html, /role="alertdialog"/);
  assert.match(html, /Marcar entregada la orden 15/);
  assert.match(html, /Motivo del cierre/);
  assert.match(html, /maxlength="500"/i);
  assert.match(html, /aria-required="true"/);
  assert.deepEqual(await axeBlockingViolations(html), []);
});

test('despacho ofrece el cierre solo para la orden pendiente de la ruta en curso seleccionada', () => {
  const html = render(createElement(DispatchPage), (client) => {
    client.setQueryData(['routes', 'fleet', '12'], {
      id: '12', title: 'Ruta Centro', status: 'IN_PROGRESS', version: 7,
      startedAt: window.from, estimatedEnd: window.to, finishedOrderIds: ['16'],
    });
    client.setQueryData([...dispatchAvailabilityKey, { window, routeId: 12, onlyAvailable: false, limit: 12 }], {
      asOf: window.from, routes: null, drivers: null, vehicles: null, degradedSections: [],
      orders: { nextCursor: null, items: [
        { id: 15, currentRouteId: 12, status: 'IN_TRANSIT', reasons: [] },
        { id: 16, currentRouteId: 12, status: 'DELIVERED', reasons: [] },
        { id: 17, currentRouteId: 13, status: 'IN_TRANSIT', reasons: [] },
      ] },
    });
  }, '/dispatch?date=2030-01-01&routeId=12');
  assert.deepEqual([...html.matchAll(/aria-label="Marcar entregada la orden (\d+)"/g)].map((match) => match[1]), ['15']);
});
