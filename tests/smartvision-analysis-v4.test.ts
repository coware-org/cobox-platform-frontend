import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toAiEvidenceAnalysisView } from '../src/features/evidence-analyses/services/evidenceMappers.ts';

const evidenceId = '3f9c1d84-2b7a-4c5e-9a10-6d2f8b41c0e7';

// Campos de V4 de EvidenceAnalysisResource / SmartVisionAnalysisResource.
const v4 = {
  clientEvidenceId: evidenceId, status: 'DEGRADED', evidenceType: 'INCIDENT_PHOTO', provider: 'AWS',
  confidenceScore: 87.4, fraudScore: null, fraudRisk: 'NOT_EVALUATED',
  visionServices: ['REKOGNITION_DETECT_LABELS'], degradationReasons: ['TELEMETRY_UNAVAILABLE'],
  failureCode: null, ocrStatus: 'NOT_APPLICABLE', attemptCount: 2,
  captureSource: 'CAMERA', locationSource: 'DEVICE_AT_CAPTURE',
  labels: [{ name: 'Car', confidence: 95 }, { name: 'Road', confidence: null }, { name: '', confidence: 3 }],
};

test('el analisis lee riesgo de fraude, servicios, degradaciones, fallo, OCR e intentos', () => {
  const view = toAiEvidenceAnalysisView(v4);
  assert.equal(view.fraudRisk, 'NOT_EVALUATED');
  assert.equal(view.fraudScore, null);
  assert.deepEqual(view.visionServices, ['REKOGNITION_DETECT_LABELS']);
  assert.deepEqual(view.degradationReasons, ['TELEMETRY_UNAVAILABLE']);
  assert.equal(view.failureCode, null);
  assert.equal(view.ocrStatus, 'NOT_APPLICABLE');
  assert.equal(view.attemptCount, 2);
  assert.equal(view.captureSource, 'CAMERA');
  assert.equal(view.locationSource, 'DEVICE_AT_CAPTURE');
});

test('las etiquetas conservan su confianza y una confianza nula no pasa a 0', () => {
  const view = toAiEvidenceAnalysisView(v4);
  assert.deepEqual(view.labels, [{ name: 'Car', confidence: 95 }, { name: 'Road', confidence: null }]);
  assert.deepEqual(view.detectedLabels, ['Car', 'Road']);
});

test('un analisis anterior a V4 deja los campos nuevos vacios, no inventados', () => {
  const view = toAiEvidenceAnalysisView({ clientEvidenceId: evidenceId, status: 'COMPLETED', detectedLabels: ['Box'] });
  assert.equal(view.fraudRisk, null);
  assert.deepEqual(view.visionServices, []);
  assert.deepEqual(view.degradationReasons, []);
  assert.equal(view.failureCode, null);
  assert.equal(view.attemptCount, null);
  assert.equal(view.labels, null);
  assert.deepEqual(view.detectedLabels, ['Box']);
});

test('el veredicto NOT_APPLICABLE de una entrega ya no se descarta', () => {
  const view = toAiEvidenceAnalysisView({
    clientEvidenceId: evidenceId, status: 'COMPLETED', evidenceType: 'DELIVERY_PHOTO',
    verdict: 'NOT_APPLICABLE', recommendation: null, reasonCodes: [],
  });
  assert.equal(view.dimensional?.verdict, 'NOT_APPLICABLE');
  assert.equal(view.dimensional?.recommendation, null);
});
