import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixtures from './fixtures/smartvision.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { alertsService } = await vite.ssrLoadModule('/src/features/alerts/services/alertsService.ts');
const { alertsKeys, refreshAlertQueries } = await vite.ssrLoadModule('/src/features/alerts/hooks/useAlerts.ts');
const { toAlertDetail } = await vite.ssrLoadModule('/src/features/alerts/services/alertMappers.ts');
const { AlertDetailDrawer } = await vite.ssrLoadModule('/src/features/alerts/components/AlertDetailDrawer.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

const alertId = fixtures.alertDetail.alert.alertId;

async function withAdapter(adapter, run) {
  const previous = fleetApi.defaults.adapter;
  fleetApi.defaults.adapter = adapter;
  try { return await run(); } finally { fleetApi.defaults.adapter = previous; }
}

function render(detail) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['alerts', 'detail', alertId], detail);
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(AlertDetailDrawer, { alertId, onClose: () => {} })))));
  client.clear();
  return html;
}

test('el detalle de alerta se pide al BFF, no a ai-validation', async () => {
  const urls = [];
  const detail = await withAdapter(async (config) => {
    urls.push(config.url);
    return { config, status: 200, statusText: 'OK', headers: {}, data: fixtures.alertDetail };
  }, () => alertsService.getAlertDetail(alertId));
  assert.deepEqual(urls, [`/api/v1/desktop/smartvision/alerts/${alertId}`]);
  assert.equal(detail.incident?.status, 'IN_PROGRESS');
  assert.equal(detail.analysis?.fraudRisk, 'MEDIUM');
});

test('tras una mutacion se invalida el detalle del BFF ademas de la bandeja', async () => {
  const client = new QueryClient();
  client.setQueryData(alertsKeys.detail(alertId), toAlertDetail(fixtures.alertDetail));
  client.setQueryData(alertsKeys.list(), { alerts: [], degradedSections: [] });
  client.setQueryData(alertsKeys.detail('otra'), toAlertDetail(fixtures.alertDetail));
  await refreshAlertQueries(client, alertId);
  assert.equal(client.getQueryState(alertsKeys.detail(alertId)).isInvalidated, true);
  assert.equal(client.getQueryState(alertsKeys.list()).isInvalidated, true);
  client.clear();
});

test('el drawer pinta el incidente vinculado del detalle con su estado actual', () => {
  const html = render(toAlertDetail(fixtures.alertDetail));
  assert.match(html, /Incidente vinculado/);
  assert.match(html, /data-status="IN_PROGRESS"[^>]*>(?:<svg.*?<\/svg>)?<span[^>]*>En curso</, 'el estado del incidente, del mapa de estados');
  assert.match(html, /Ir al incidente/);
  assert.match(html, /La IA no tiene suficiente certeza sobre la evidencia \(señal del proveedor 61 %\)/);
});

test('un analisis o incidente que el BFF no pudo leer muestra su motivo, no un vacio', () => {
  const html = render(toAlertDetail({
    ...fixtures.alertDetail, analysis: null, incident: null,
    degradedSections: [
      { section: 'smartvision.analysis', reason: 'ai-validation-service no responde (HTTP 503)' },
      { section: 'incident', reason: 'incident-service no responde (HTTP 503)' },
    ],
  }));
  assert.match(html, /No se pudo leer el análisis de esta evidencia: ai-validation-service no responde/);
  assert.match(html, /No se pudo consultar el incidente de esta alerta: incident-service no responde/);
  assert.doesNotMatch(html, /todavía no tiene un incidente vinculado/);
});

test('una alerta cerrada por su incidente lo dice', () => {
  const html = render(toAlertDetail({
    ...fixtures.alertDetail,
    alert: { ...fixtures.alertDetail.alert, status: 'RESOLVED', resolvedAt: '2026-10-05T16:00:00Z', resolvedBy: 'incident:9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31', resolutionNotes: 'Cerrada por el incidente 9a4e1f72' },
  }));
  assert.match(html, /Cerrada por el incidente 9a4e1f72/);
});

test('reabrir envia la nota a ai-validation', async () => {
  const calls = [];
  await withAdapter(async (config) => {
    calls.push({ method: config.method, url: config.url, data: JSON.parse(config.data) });
    return { config, status: 200, statusText: 'OK', headers: {}, data: { ...fixtures.alertDetail.alert, status: 'OPEN', reopenNotes: 'El conductor envio otra foto' } };
  }, () => alertsService.reopenAlert(alertId, { notes: 'El conductor envio otra foto' }));
  assert.deepEqual(calls, [{ method: 'patch', url: `/api/v1/ai-validation/alerts/${alertId}/reopen`, data: { notes: 'El conductor envio otra foto' } }]);
});

test('una alerta resuelta muestra Reabrir y oculta Resolver', () => {
  const resolved = render(toAlertDetail({ ...fixtures.alertDetail, alert: { ...fixtures.alertDetail.alert, status: 'RESOLVED', resolvedAt: '2026-10-05T16:00:00Z' } }));
  const reopen = resolved.match(/<button[^>]*>(?:(?!<\/button>).)*Reabrir(?:(?!<\/button>).)*<\/button>/)?.[0] ?? '';
  assert.ok(reopen, 'hay boton Reabrir');
  assert.doesNotMatch(reopen, /disabled=""/);
  assert.doesNotMatch(resolved, />Resolver</);

  const open = render(toAlertDetail(fixtures.alertDetail));
  assert.match(open, /Resolver/);
  assert.doesNotMatch(open, /Reabrir/);
});

test('una alerta reabierta muestra cuando y por que', () => {
  const html = render(toAlertDetail({ ...fixtures.alertDetail, alert: { ...fixtures.alertDetail.alert, status: 'OPEN', reopenedAt: '2026-10-05T17:00:00Z', reopenNotes: 'El conductor envio otra foto' } }));
  assert.match(html, /Reabierta el/);
  assert.match(html, /El conductor envio otra foto/);
});

test('crear incidente lee reason DRIVER_REPORT_EXISTS de ai-validation', async () => {
  const incidentId = '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31';
  const result = await withAdapter(async (config) => {
    assert.equal(config.url, `/api/v1/ai-validation/alerts/${alertId}/incident`);
    return { config, status: 200, statusText: 'OK', headers: {}, data: { alertId, clientEvidenceId: 'e', incidentId, created: false, reason: 'DRIVER_REPORT_EXISTS' } };
  }, () => alertsService.createIncidentFromAlert(alertId));
  assert.deepEqual(result, { incidentId, created: false, reason: 'DRIVER_REPORT_EXISTS' });
});
