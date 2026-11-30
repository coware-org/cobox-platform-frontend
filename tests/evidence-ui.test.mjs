import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';
import { AxiosError } from 'axios';

const { EvidenceAnalysisDetail } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/EvidenceAnalysisDetail.tsx');
const { EvidenceAnalysisStatusBadge } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/EvidenceAnalysisStatusBadge.tsx');
const { toAiEvidenceAnalysisView } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/evidenceMappers.ts');
const evidenceId = '123e4567-e89b-42d3-a456-426614174000';

function renderDetail(props, photo, client = new QueryClient()) {
  if (photo) client.setQueryData(['evidence-photo', 'anonymous', evidenceId], photo);
  const html = renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(EvidenceAnalysisDetail, { evidenceId, ...props })));
  client.clear();
  return html;
}

test('un fallo de IA no impide renderizar la foto autorizada', () => {
  const html = renderDetail({ error: new Error('IA indisponible') }, {
    clientEvidenceId: evidenceId, downloadUrl: 'https://bucket.example.test/image?signature=example',
    expiresAt: new Date(Date.now() + 60_000).toISOString(), mimeType: 'image/jpeg',
  });
  assert.match(html, /Foto de la evidencia de entrega/);
  assert.match(html, /IA indisponible/);
  assert.match(html, /https:\/\/bucket.example.test\/image/);
  assert.doesNotMatch(html, /Authorization|Bearer/);
});

test('el análisis permanece visible mientras la foto está cargando', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({ clientEvidenceId: evidenceId, status: 'COMPLETED', validationSummary: 'Entrega validada', confidenceScore: 1, fraudScore: 0.2 }) });
  assert.match(html, /Cargando foto/);
  assert.match(html, /Entrega validada/);
  assert.match(html, />1%</);
  // fraudScore ya no se pinta: era una constante por regla, no una probabilidad (R3).
  assert.doesNotMatch(html, />20%</);
});

test('un fallo de actualización conserva el último resultado de IA', () => {
  const html = renderDetail({ error: new Error('timeout'), analysis: toAiEvidenceAnalysisView({ clientEvidenceId: evidenceId, status: 'REVIEW_REQUIRED', validationSummary: 'Revisar firma' }) });
  assert.match(html, /últimos datos disponibles/);
  assert.match(html, /Revisar firma/);
});

test('los estados desconocidos tienen una representación segura', () => {
  const html = renderToStaticMarkup(createElement(EvidenceAnalysisStatusBadge, { status: 'WAITING_CONTEXT' }));
  assert.match(html, /Waiting Context/);
});


test('una descarga denegada no oculta el resultado del análisis', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await client.fetchQuery({
    queryKey: ['evidence-photo', 'anonymous', evidenceId],
    queryFn: () => Promise.reject(new AxiosError('Forbidden', undefined, undefined, undefined, { status: 403 })),
  }).catch(() => {});
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({ clientEvidenceId: evidenceId, status: 'COMPLETED', validationSummary: 'Entrega validada' }) }, null, client);
  assert.match(html, /No tienes permiso/);
  assert.match(html, /Entrega validada/);
  assert.doesNotMatch(html, /<img/);
});

test('el servicio de foto usa JWT solo para pedir la autorización de descarga', async () => {
  const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
  const { setAuthTokenGetter } = await vite.ssrLoadModule('/src/lib/auth0Token.ts');
  const { evidencePhotoService } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/evidencePhotoService.ts');
  const adapter = fleetApi.defaults.adapter;
  setAuthTokenGetter(async () => 'manager-token');
  let calls = 0;
  fleetApi.defaults.adapter = async (config) => {
    calls++;
    assert.equal(config.url, `/api/v1/mobile/evidence/${evidenceId}/download-url`);
    assert.equal(config.headers.Authorization, 'Bearer manager-token');
    return { config, status: 200, statusText: 'OK', headers: {}, data: {
      clientEvidenceId: evidenceId, httpMethod: 'GET', downloadUrl: 'https://bucket.example.test/image?signature=example',
      expiresAt: new Date(Date.now() + 60_000).toISOString(), mimeType: 'image/jpeg', requiredHeaders: {},
    } };
  };
  try {
    const ticket = await evidencePhotoService.getDownloadTicket(evidenceId);
    assert.equal(ticket.clientEvidenceId, evidenceId);
    assert.equal(calls, 1);
    assert.deepEqual(Object.keys(ticket).sort(), ['clientEvidenceId', 'downloadUrl', 'expiresAt', 'mimeType']);
  } finally {
    fleetApi.defaults.adapter = adapter;
    setAuthTokenGetter(null);
  }
});

test('las tres dimensiones se muestran con su certeza visual y sin origen declarado se dice', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'COMPLETED',
    visualAssessment: 'COMPATIBLE', visualConfidence: 0.92,
    geographicAssessment: 'MATCH', contextAssessment: 'PARTIAL',
    verdict: 'COMPATIBLE', recommendation: 'AUTO_APPROVE',
    reasonCodes: ['CONTEXT_PARTIAL_DATA'], validationSummary: 'Entrega validada',
  }) });
  assert.match(html, /Tres dimensiones/);
  assert.match(html, /92%/);
  assert.match(html, /Visual/);
  assert.match(html, /Geográfica/);
  assert.match(html, /Contextual/);
  assert.match(html, /Aprobación sugerida/);
  assert.match(html, /La app no declaró si la foto se tomó con la cámara/);
});

test('el origen de la captura se muestra cuando la app lo declara', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'COMPLETED',
    visualAssessment: 'COMPATIBLE', captureSource: 'CAMERA', locationSource: 'EXIF',
    reasonCodes: [],
  }) });
  assert.match(html, /Origen de la captura/);
  assert.match(html, /Cámara de la app/);
  assert.match(html, /Metadatos de la foto/);
});

test('sin evaluacion dimensional las dimensiones son no medidas y el resto del detalle queda intacto', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'COMPLETED', validationSummary: 'Entrega validada',
    confidenceScore: 1, fraudScore: 0.2,
  }) });
  assert.match(html, /Tres dimensiones/);
  assert.match(html, /No medido/);
  assert.match(html, /anterior a la validación dimensional/);
  assert.match(html, /data-status="COMPLETED"[^>]*>(?:<svg.*?<\/svg>)?<span[^>]*>Completado</, 'el análisis es masculino: el glosario de los estados');
  assert.match(html, /Entrega validada/);
});

test('veredicto y acción recomendada se separan del estado del análisis', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'REVIEW_REQUIRED',
    verdict: 'REVIEW_REQUIRED', recommendation: 'MANUAL_REVIEW',
    reasonCodes: ['GEO_UNVERIFIABLE'],
  }) });
  assert.match(html, /Requiere revisión/);
  assert.match(html, /Veredicto/);
  assert.match(html, /Revisión requerida/);
  assert.match(html, /Acción recomendada/);
  assert.match(html, /Inspeccionar evidencia manualmente/);
});

test('un motivo no catalogado se muestra con su código crudo', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'COMPLETED',
    reasonCodes: ['MOTIVO_DESCONOCIDO'],
  }) });
  assert.match(html, /MOTIVO_DESCONOCIDO/);
});

test('los ejes ausentes se degradan sin romper el renderizado', () => {
  const html = renderDetail({ analysis: toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'COMPLETED',
    contextAssessment: 'INCONSISTENT', reasonCodes: [], captureSource: null,
  }) });
  assert.match(html, /Tres dimensiones/);
  assert.match(html, /Inconsistente/);
  assert.match(html, /No medido/);
});
