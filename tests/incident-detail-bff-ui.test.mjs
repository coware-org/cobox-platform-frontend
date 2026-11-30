import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { incidentsService } = await vite.ssrLoadModule('/src/features/incidents/services/incidentsService.ts');
const { toIncidentDetail } = await vite.ssrLoadModule('/src/features/incidents/services/incidentMappers.ts');
const { IncidentDetailPanel } = await vite.ssrLoadModule('/src/features/incidents/components/IncidentDetailPanel.tsx');

const incidentId = '123e4567-e89b-42d3-a456-426614174099';
const resource = {
  incident: {
    id: 1, incidentId, type: 'Choque leve', description: 'Golpe en el parachoques', reportedAt: '2026-10-05T15:00:00',
    severity: 'MEDIUM', status: 'RESOLVED', sourceType: 'DRIVER', reportedByDriverId: 17, driverId: 17, routeId: 552,
    orderId: 9401, resolvedAt: '2026-10-05T18:00:00Z',
  },
  context: {
    driver: { id: 17, displayName: 'conductor17@fleet.example', email: 'conductor17@fleet.example' },
    route: { id: 552, title: 'Ruta 552 - centro' }, vehicle: { id: 9, plateNumber: 'XYZ-987', source: 'ROUTE' },
    order: null, degradedSections: [{ section: 'order', reason: 'delivery-service no responde (HTTP 503)' }],
  },
};

test('el detalle de incidente se pide al BFF', async () => {
  const previous = fleetApi.defaults.adapter;
  const urls = [];
  fleetApi.defaults.adapter = async (config) => {
    urls.push(config.url);
    return { config, status: 200, statusText: 'OK', headers: {}, data: resource };
  };
  try {
    const detail = await incidentsService.getIncidentDetail(incidentId);
    assert.equal(detail.context.vehiclePlate, 'XYZ-987');
  } finally {
    fleetApi.defaults.adapter = previous;
  }
  assert.deepEqual(urls, [`/api/v1/desktop/incidents/${incidentId}`]);
});

test('el panel de incidente muestra el contexto operativo y lo que no se pudo leer', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const detail = toIncidentDetail(resource);
  client.setQueryData(['incidents', 'detail', incidentId], detail);
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(QueryClientProvider, { client }, createElement(IncidentDetailPanel, {
      incident: detail.incident, onClose: () => {}, onChangeStatus: () => {}, onAssignResponsible: () => {},
    }))));
  client.clear();
  assert.match(html, /Contexto operativo/);
  assert.match(html, /conductor17@fleet\.example/);
  assert.match(html, /XYZ-987/);
  assert.match(html, /Ruta 552 - centro/);
  assert.match(html, /delivery-service no responde/);
  assert.match(html, /Resuelto/);
});
