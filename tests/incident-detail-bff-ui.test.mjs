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
const { IncidentDetailDrawer } = await vite.ssrLoadModule('/src/features/incidents/components/IncidentDetailDrawer.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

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

function renderDrawer(detail, props = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(['incidents', 'detail', detail.incident.incidentId], detail);
  client.setQueryData(['users', 'directory'], [
    { id: '5', auth0Subject: 'auth0|lucia', email: 'lucia@cobox.test', firstName: 'Lucía', lastName: 'Paredes' },
  ]);
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(IncidentDetailDrawer, {
        incidentId: detail.incident.incidentId, onClose: () => {}, ...props,
      })))));
  client.clear();
  return html;
}

test('el panel de incidente muestra el contexto operativo y lo que no se pudo leer', () => {
  const html = renderDrawer(toIncidentDetail(resource));
  assert.match(html, /Contexto operativo/);
  assert.match(html, /conductor17@fleet\.example/);
  assert.match(html, /XYZ-987/);
  assert.match(html, /Ruta 552 - centro/);
  assert.match(html, /delivery-service no responde/);
  assert.match(html, /Resuelto/);
});

test('el panel se titula con el tipo, nombra al responsable y deja el UUID en Detalles técnicos', () => {
  const detail = toIncidentDetail({ ...resource, incident: { ...resource.incident, type: 'ACCIDENT', responsibleUserId: 5 } });
  const html = renderDrawer(detail);
  const title = html.match(/<h2 id="[^"]+" class="text-lg[^"]*">([^<]+)<\/h2>/)?.[1];
  assert.equal(title, 'Accidente');
  assert.match(html, /Lucía Paredes/);
  assert.doesNotMatch(html, /Usuario #|Detalle de incidencia/);
  assert.ok(html.indexOf(incidentId) > html.indexOf('Detalles técnicos'), 'el UUID solo en Detalles técnicos');
  assert.match(html, /role="dialog"/);
});

test('un incidente de IA enlaza su alerta y su evidencia (U12)', () => {
  const alertId = 'a0000000-0000-4000-8000-000000000001';
  const evidenceId = 'e0000000-0000-4000-8000-000000000001';
  const detail = toIncidentDetail({
    ...resource,
    incident: { ...resource.incident, sourceType: 'AI_ALERT', sourceAlertId: alertId, sourceClientEvidenceId: evidenceId },
  });
  const html = renderDrawer(detail);
  assert.match(html, new RegExp(`href="/smartvision\\?alertId=${alertId}"[^>]*>Alerta a0000000<`));
  assert.match(html, new RegExp(`href="/evidence-analyses\\?evidenceId=${evidenceId}"[^>]*>Evidencia e0000000<`));
  assert.match(html, /Ver en Evidencias/);
});

test('un reporte del conductor sin alerta dice que no la trae, en lugar de esconder la sección', () => {
  const html = renderDrawer(toIncidentDetail(resource));
  assert.match(html, /Incidente sin alerta ni evidencia vinculadas/);
  assert.match(html, /la verás en esa alerta, en Alertas IA/);
});
