import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toAiEvidenceAnalysisView } from '../src/features/evidence-analyses/services/evidenceMappers.ts';
import { sharedNotApplicableReason, toAiAnalysisView } from '../src/features/evidence-analyses/services/aiAnalysis.ts';
import { measuredText } from '../src/lib/measured.ts';

const evidenceId = '3f9c1d84-2b7a-4c5e-9a10-6d2f8b41c0e7';
const view = (resource: Record<string, unknown>) => toAiAnalysisView(toAiEvidenceAnalysisView({ clientEvidenceId: evidenceId, ...resource }));

// R10.2 — Measured<T>: valor, no medido o no aplica, siempre con motivo. Un null nunca es 0.

test('un analisis completo da valores en cada metrica', () => {
  const card = view({
    status: 'COMPLETED', evidenceType: 'INCIDENT_PHOTO', confidenceScore: 93.5, fraudRisk: 'LOW',
    visualAssessment: 'COMPATIBLE', visualConfidence: 0.8275, geographicAssessment: 'MATCH', contextAssessment: 'COMPATIBLE',
    verdict: 'COMPATIBLE', recommendation: 'AUTO_APPROVE', reasonCodes: [],
    visionServices: ['REKOGNITION_DETECT_LABELS'], ocrStatus: 'NOT_APPLICABLE', attemptCount: 1,
    captureSource: 'CAMERA', locationSource: 'DEVICE_AT_CAPTURE', labels: [{ name: 'Car', confidence: 95 }],
  });
  assert.deepEqual(card.dimensions.visualConfidence, { kind: 'value', value: 0.8275 });
  assert.deepEqual(card.technical.providerSignal, { kind: 'value', value: 93.5 });
  assert.equal(card.fraudRisk.kind, 'value');
  assert.equal(card.fraudRisk.kind === 'value' && card.fraudRisk.value.label, 'Bajo');
  assert.deepEqual(card.technical.visionServices, { kind: 'value', value: ['Amazon Rekognition: detección de etiquetas'] });
  assert.equal(card.technical.ocrStatus.kind, 'not_applicable');
  assert.deepEqual(card.technical.attemptCount, { kind: 'value', value: 1 });
  assert.deepEqual(card.capture.captureSource, { kind: 'value', value: 'Cámara de la app' });
  assert.equal(card.conclusion.verdictLabel, 'Aprobación sugerida');
  assert.equal(card.conclusion.action, 'Proceder con cierre automático');
  assert.equal(card.conclusion.tone, 'ok');
});

test('las confianzas nulas son no medidas con su motivo, nunca 0', () => {
  const card = view({
    status: 'DEGRADED', confidenceScore: null, visualAssessment: 'UNDETERMINED', visualConfidence: null,
    degradationReasons: ['VISION_NO_LABELS', 'TELEMETRY_UNAVAILABLE'], labels: [], fraudRisk: 'NOT_EVALUATED', fraudScore: null,
  });
  assert.equal(card.dimensions.visualConfidence.kind, 'not_measured');
  assert.match(card.dimensions.visualConfidence.kind === 'not_measured' ? card.dimensions.visualConfidence.reason : '', /no devolvió etiquetas/);
  assert.equal(card.technical.providerSignal.kind, 'not_measured');
  assert.equal(measuredText(card.technical.providerSignal, (value) => `${value}%`), 'No medido');
  assert.equal(card.technical.labels.kind, 'not_measured');
  assert.deepEqual(card.degradations.map((item) => item.code), ['VISION_NO_LABELS', 'TELEMETRY_UNAVAILABLE']);
});

test('NOT_EVALUATED no es riesgo bajo y fraudScore no se usa para deducir nada', () => {
  const notEvaluated = view({ status: 'DEGRADED', fraudRisk: 'NOT_EVALUATED', fraudScore: 0 });
  assert.equal(notEvaluated.fraudRisk.kind, 'not_measured');
  assert.match(notEvaluated.fraudRisk.kind === 'not_measured' ? notEvaluated.fraudRisk.reason : '', /No significa que el riesgo sea bajo/);

  const legacy = view({ status: 'COMPLETED', fraudScore: 0.2 });
  assert.equal(legacy.fraudRisk.kind, 'not_measured', 'un analisis sin fraudRisk no se traduce desde fraudScore');
  assert.match(legacy.fraudRisk.kind === 'not_measured' ? legacy.fraudRisk.reason : '', /anterior/);

  const high = view({ status: 'FRAUD_SUSPECTED', fraudRisk: 'HIGH', fraudScore: 0.95 });
  assert.equal(high.fraudRisk.kind === 'value' && high.fraudRisk.value.label, 'Alto');
});

test('una entrega con veredicto NOT_APPLICABLE marca las dimensiones como no aplica', () => {
  const card = view({ status: 'COMPLETED', evidenceType: 'DELIVERY_PHOTO', verdict: 'NOT_APPLICABLE', reasonCodes: [] });
  assert.equal(card.dimensions.visual.kind, 'not_applicable');
  assert.equal(card.dimensions.geographic.kind, 'not_applicable');
  assert.equal(card.dimensions.context.kind, 'not_applicable');
  assert.equal(card.dimensions.visualConfidence.kind, 'not_applicable');
  assert.equal(card.conclusion.verdictLabel, 'No aplica (foto de entrega)');
  assert.match(card.conclusion.headline, /Foto de entrega/);
  assert.match(sharedNotApplicableReason(card.dimensions) ?? '', /fotos de entrega no pasan por la validación dimensional/);
});

test('el "No aplica" solo se agrupa si las cuatro medidas lo comparten', () => {
  const measured = view({ status: 'COMPLETED', visualAssessment: 'COMPATIBLE', visualConfidence: 0.8 });
  assert.equal(sharedNotApplicableReason(measured.dimensions), null);
  const legacy = view({ status: 'COMPLETED' });
  assert.equal(sharedNotApplicableReason(legacy.dimensions), null, 'no medido no es no aplica');
});

test('los registros anteriores a V4 dicen que no consta, sin inventar intentos ni servicios', () => {
  const card = view({ status: 'COMPLETED', attemptCount: 0, visionServices: [], provider: 'AWS_TEXTRACT_REKOGNITION' });
  assert.equal(card.technical.attemptCount.kind, 'not_measured', '0 intentos en un registro anterior a V4 es "sin dato"');
  assert.equal(card.technical.visionServices.kind, 'not_measured');
  assert.equal(card.technical.ocrStatus.kind, 'not_measured');
  assert.equal(card.dimensions.visual.kind, 'not_measured');
  assert.equal(card.capture.captureSource.kind, 'not_measured');
  assert.equal(card.capture.locationSource.kind, 'not_measured');
});

test('el porque reune motivos, degradaciones y el codigo de fallo', () => {
  const card = view({
    status: 'FAILED', failureCode: 'VISION_PROVIDER_ERROR', failureReason: 'Rekognition throttled',
    reasonCodes: ['GEO_UNVERIFIABLE', 'NEW_CODE'], degradationReasons: ['OCR_DISABLED'],
  });
  assert.deepEqual(card.reasons.map((reason) => [reason.code, reason.known]), [['GEO_UNVERIFIABLE', true], ['NEW_CODE', false]]);
  assert.equal(card.reasons[0].label, 'Ubicación no verificable');
  assert.equal(card.failure?.code, 'VISION_PROVIDER_ERROR');
  assert.match(card.failure?.label ?? '', /proveedor de visión/);
  assert.match(card.conclusion.headline, /El análisis falló: fallo del proveedor de visión/);
  assert.equal(card.technical.failureDetail, 'Rekognition throttled');
  assert.equal(card.fraudRisk.kind, 'not_measured');
});

test('la conclusion sale de los codigos, no del resumen en ingles del backend', () => {
  const card = view({ status: 'REVIEW_REQUIRED', verdict: 'REVIEW_REQUIRED', validationSummary: 'AI result is ambiguous' });
  assert.doesNotMatch(card.conclusion.headline, /ambiguous/);
  assert.equal(card.technical.backendSummary, 'AI result is ambiguous');
});
