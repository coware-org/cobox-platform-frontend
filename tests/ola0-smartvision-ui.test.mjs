import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixtures from './fixtures/smartvision.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { AlertDetailDrawer } = await vite.ssrLoadModule('/src/features/alerts/components/AlertDetailDrawer.tsx');
const { mapAlerts, toAlertDetail } = await vite.ssrLoadModule('/src/features/alerts/services/alertMappers.ts');
const { EvidenceAnalysisDetail } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/EvidenceAnalysisDetail.tsx');
const { EvidenceAnalysisStatusBadge } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/EvidenceAnalysisStatusBadge.tsx');
const { toAiEvidenceAnalysisView } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/evidenceMappers.ts');
const { IncidentDetailDrawer } = await vite.ssrLoadModule('/src/features/incidents/components/IncidentDetailDrawer.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

const alertResource = fixtures.alerts[0].alert;
const alertId = alertResource.alertId;
const evidenceId = alertResource.clientEvidenceId;

function render(element, seed = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  seed(client);
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, null,
      createElement(ToastContext.Provider, { value: { toast: () => {} } },
        createElement(QueryClientProvider, { client }, element))),
  );
  client.clear();
  return html;
}

const degradedAnalysis = {
  clientEvidenceId: evidenceId, driverId: 7, routeId: 11, orderId: 19,
  evidenceType: 'DELIVERY_PHOTO', status: 'DEGRADED', provider: 'AWS', visionServices: ['REKOGNITION_DETECT_LABELS'],
  confidenceScore: 93.5, fraudScore: 0, visualAssessment: 'COMPATIBLE', visualConfidence: 0.8275,
  validationSummary: 'Telemetry is absent, so validation is degraded', createdAt: '2026-10-05T15:00:00Z',
};

function renderResolvedDrawer() {
  const row = mapAlerts({ alerts: fixtures.alerts }).alerts[0];
  return render(createElement(AlertDetailDrawer, { alertId, fallbackAlert: row, onClose: () => {} }), (client) => {
    client.setQueryData(['alerts', 'detail', alertId], toAlertDetail({
      ...fixtures.alertDetail,
      alert: { ...fixtures.alertDetail.alert, status: 'RESOLVED', resolvedAt: '2026-10-05T16:00:00Z', linkedIncidentId: null },
      incident: null,
    }));
  });
}

test('el detalle de alerta muestra conductor, vehiculo, ruta y orden del contexto del BFF', () => {
  const html = renderResolvedDrawer();
  assert.match(html, /Resuelta/);
  assert.match(html, /driver@example\.test/);
  assert.match(html, /ABC-123/);
  assert.match(html, /Ruta Lima/);
  assert.match(html, /Av\. Arequipa 100, Lima/);
  assert.doesNotMatch(html, />EVIDENCE_REVIEW_REQUIRED</, 'el tipo de alerta no se pinta crudo');
});

test('crear incidente queda deshabilitado con el motivo visible en una alerta resuelta', () => {
  const html = renderResolvedDrawer();
  const button = html.match(/<button[^>]*>(?:(?!<\/button>).)*Crear incidente(?:(?!<\/button>).)*<\/button>/)?.[0] ?? '';
  assert.match(button, /disabled=""/);
  assert.match(html, /La alerta ya está resuelta/);
});

test('las dos confianzas tienen nombre y escala propios y el fraude no evaluado no es 0%', () => {
  const html = render(createElement(EvidenceAnalysisDetail, { evidenceId, analysis: toAiEvidenceAnalysisView({ ...degradedAnalysis, fraudRisk: 'NOT_EVALUATED', fraudScore: null }) }));
  assert.match(html, /Señal del proveedor de visión \(0–100 %\)/);
  assert.match(html, />94%</);
  assert.match(html, /Certeza visual \(validación dimensional, 0–100 %\)/);
  assert.match(html, /83%/);
  assert.match(html, /No evaluado/);
  assert.match(html, /No significa que el riesgo sea bajo/);
  assert.doesNotMatch(html, />0%</);
  assert.match(html, /Foto de entrega/);
  assert.doesNotMatch(html, />DELIVERY_PHOTO</);
});

test('las metricas nulas se muestran no medidas con su motivo, nunca 0', () => {
  const html = render(createElement(EvidenceAnalysisDetail, {
    evidenceId,
    analysis: toAiEvidenceAnalysisView({ clientEvidenceId: evidenceId, status: 'COMPLETED', evidenceType: 'SIGNED_RECEIPT', confidenceScore: null, fraudScore: null }),
  }));
  assert.match(html, /No medido/);
  assert.match(html, /no devolvió una señal/);
  assert.doesNotMatch(html, />0%</);
  assert.match(html, /Signed Receipt/);
});

test('el estado degradado se explica en lugar de mostrarse como codigo', () => {
  const html = renderToStaticMarkup(createElement(EvidenceAnalysisStatusBadge, { status: 'DEGRADED' }));
  assert.match(html, /Validación incompleta/);
});

test('un incidente del conductor muestra origen Conductor', () => {
  const html = render(createElement(IncidentDetailDrawer, {
    incidentId: '123e4567-e89b-42d3-a456-426614174099',
    fallbackIncident: {
      id: 1, incidentId: '123e4567-e89b-42d3-a456-426614174099', type: 'Choque leve', description: 'Golpe en el parachoques',
      reportedAt: '2026-10-05T15:00:00', severity: 'MEDIUM', status: 'OPEN', sourceType: 'DRIVER', sourceAlertId: null, sourceClientEvidenceId: null,
    },
    onClose: () => {},
  }));
  assert.match(html, />Conductor</);
  assert.doesNotMatch(html, />Manual</);
});
