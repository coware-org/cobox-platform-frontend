import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from './fixtures/maintenance.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { WorkOrderDrawer } = await vite.ssrLoadModule('/src/features/maintenance/components/WorkOrderDrawer.tsx');
const { PartPickerDialog } = await vite.ssrLoadModule('/src/features/maintenance/components/PartPickerDialog.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

const order = {
  ...fixture.orders[0],
  workOrderNumber: 'OT-2026-000001',
  costSource: 'LINES',
  version: 4,
  status: 'AWAITING_PARTS',
  totals: {
    currency: 'PEN', partsTotal: 112.1, laborTotal: 42, otherTotal: 20, grandTotal: 174.1,
    taxBreakdown: [{ igvRate: 0.18, base: 95, igv: 17.1 }],
  },
  partLines: [{ id: 10, sku: 'SIM-023-RDE-M06', description: 'Rodaje de empuje', quantity: 1, unit: 'EA',
    status: 'PENDING_STOCK', priceStatus: 'SIMULADO', lineTotal: 112.1 }],
  laborLines: [{ id: 11, description: 'Inspección', hours: 1.5, status: 'OPEN', lineTotal: 42 }],
  otherCharges: [{ id: 12, description: 'Grúa', documentRef: 'F001', igvRate: 0, amount: 20, status: 'ACTIVE' }],
  closeBlockers: [{ code: 'PARTS_PENDING', message: 'Falta recibir 1 repuesto' }],
};

function render(component, props, client) {
  return renderToStaticMarkup(createElement(MemoryRouter, {},
    createElement(ToastContext.Provider, { value: { toast() {} } },
      createElement(QueryClientProvider, { client }, createElement(component, props)))));
}

test('detalle de OT muestra las líneas, los totales del servidor y el historial', () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['maintenance-orders', 1, 'status-history'], [
    { toStatus: 'AWAITING_PARTS', changedAt: '2026-11-30T18:00:00Z', changedBy: 'seed' },
  ]);
  const html = render(WorkOrderDrawer, { orderId: '1', order, onClose() {}, onAction() {} }, client);
  for (const text of ['OT-2026-000001', 'Rodaje de empuje', 'Mano de obra', 'Precio simulado', 'Otros cargos',
    'Desglose de IGV', 'Historial', 'Esperando repuestos', 'Falta recibir 1 repuesto', 'Completar tarea']) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /S\/\s174\.10/);
  assert.match(html, /<button[^>]*disabled[^>]*>Completar<\/button>/);
  assert.doesNotMatch(html, />Registrar costo</);
  client.clear();
});

test('el selector de repuestos usa una lista de opciones con stock, precio y unidades', () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['maintenance-catalog', 'parts', 10, ''], { items: [{
    id: 10, sku: 'SIM-001', description: 'Aceite', unit: 'GAL', active: true, compatibility: 'COMPATIBLE', onHand: 4,
    currentPrice: { unitPrice: 84.96, currency: 'PEN', verificationStatus: 'SIMULADO' },
  }] });
  const html = render(PartPickerDialog, { vehicleId: 10, onClose() {}, onSave() {} }, client);
  assert.match(html, /<select[^>]*size="6"/);
  assert.equal((html.match(/<input\b/g) ?? []).length, 1);
  assert.match(html, /<input[^>]*type="search"/);
  assert.match(html, /SIM-001 · Aceite · S\/\s84\.96 · Stock 4\sgal · Compatible · Precio simulado/);
  client.clear();
});

test('un catálogo caído avisa de la falla y permite reintentar', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  await assert.rejects(client.fetchQuery({
    queryKey: ['maintenance-catalog', 'parts', 10, ''],
    queryFn: async () => { throw new Error('Service unavailable'); },
  }));
  try {
    const html = render(PartPickerDialog, { vehicleId: 10, onClose() {}, onSave() {} }, client);
    assert.match(html, /No pudimos cargar los repuestos/);
    assert.match(html, /Reintentar/);
    assert.doesNotMatch(html, /Sin repuestos para esta búsqueda/);
    assert.match(html, /<button[^>]*type="submit"[^>]*disabled/);
  } finally {
    client.clear();
  }
});

test('una OT cerrada muestra el total del servidor con céntimos y carece de acciones de edición', () => {
  const client = new QueryClient();
  try {
    const closed = { ...order, status: 'CLOSED', totals: { ...order.totals, grandTotal: 410.94 }, closeBlockers: [] };
    const html = render(WorkOrderDrawer, { orderId: '1', order: closed, onClose() {}, onAction() {} }, client);
    assert.match(html, /data-status="CLOSED"[^>]*>[\s\S]*?Cerrada/);
    assert.match(html, /S\/\s410\.94/);
    assert.doesNotMatch(html, />Añadir repuesto<|>Completar tarea<|>Cerrar costos</);
  } finally {
    client.clear();
  }
});
