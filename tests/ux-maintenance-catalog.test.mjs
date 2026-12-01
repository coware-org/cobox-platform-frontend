import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

const { MaintenanceCatalogView } = await vite.ssrLoadModule(
  '/src/features/maintenance/components/MaintenanceCatalogView.tsx',
);

test('los filtros y el detalle del repuesto se recuperan desde el enlace del catálogo', () => {
  const model = { id: 6, code: 'HINO-300', brand: 'Hino', model: '300' };
  const price = {
    id: 8, supplier: { id: 4, legalName: 'Repuestos Lima' },
    unitPrice: 118, currency: 'PEN', igvRate: 0.18, verificationStatus: 'SIMULADO',
    preferred: true, validFrom: '2026-11-01', validTo: null,
  };
  const part = {
    id: 13, sku: 'ACE-13', description: 'Filtro de aceite', unit: 'EA',
    currentPrice: price, onHand: 1, active: true, lowStock: true,
  };
  const filters = { catalogQ: '', vehicleModelId: 6, vmrsSystem: '045', lowStock: 'true', catalogCursor: '' };
  const client = new QueryClient();
  client.setQueryData(['maintenance-catalog', 'models'], [model]);
  client.setQueryData(['maintenance-catalog', 'vmrs'], [{ code: '045', name: 'Motor' }]);
  client.setQueryData(['maintenance-catalog', 'parts', filters], { items: [part], nextCursor: 'next' });
  client.setQueryData(['maintenance-catalog', 'part', 13], {
    part, prices: [price], vehicleModels: [model],
    stock: [{ locationName: 'Almacén central', onHand: 1, reorderPoint: 4 }],
    recentMovements: [{
      id: 9, type: 'RECEIPT', quantity: 4, createdAt: '2026-11-15T15:00:00Z',
      locationCode: 'ALM', documentRef: 'GUIA-09',
    }],
  });
  try {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ['/maintenance?tab=catalog&vehicleModelId=6&vmrsSystem=045&lowStock=true&partId=13'] },
        createElement(QueryClientProvider, { client }, createElement(MaintenanceCatalogView))),
    );
    assert.match(html, /<option value="6" selected="">Hino 300/);
    assert.match(html, /<option value="045" selected="">Motor/);
    assert.match(html, /<option value="true" selected="">Stock bajo/);
    assert.match(html, /data-row-id="13"[^>]*aria-selected="true"/);
    assert.match(html, /Siguiente página/);
    const drawer = html.slice(html.indexOf('role="dialog"'));
    for (const text of ['Repuestos Lima', 'HINO-300 · Hino 300', 'Almacén central', 'GUIA-09', 'Registrar recepción']) {
      assert.ok(drawer.includes(text), text);
    }
    assert.match(drawer, /S\/\s118\.00/);
  } finally {
    client.clear();
  }
});
