import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EvidenceAnalysis } from '../src/features/evidence-analyses/types/index.ts';
import type { EvidenceAnalysisFilters } from '../src/features/evidence-analyses/types/index.ts';
import { buildInsightsRequest } from '../src/features/evidence-analyses/services/insightsRequest.ts';

function analysis(id: string, createdAt: string | null): EvidenceAnalysis {
  return {
    clientEvidenceId: id,
    analysisId: null,
    evidenceId: id,
    evidenceUrl: null,
    thumbnailUrl: null,
    objectKey: null,
    evidenceType: 'PHOTO',
    status: 'REVIEW_REQUIRED',
    provider: null,
    driverId: 17,
    driverName: 'Ana Pérez',
    routeId: 552,
    routeTitle: 'Ruta norte',
    vehicleId: null,
    vehiclePlate: 'ABC123',
    orderId: null,
    orderLabel: null,
    confidence: 0.82,
    fraudScore: 0.15,
    summary: null,
    failureReason: null,
    detectedLabels: ['document'],
    analysisData: null,
    dimensional: {
      visualAssessment: null,
      visualConfidence: null,
      geographicAssessment: null,
      contextAssessment: null,
      verdict: 'REVIEW_REQUIRED',
      reasonCodes: { known: ['VISUAL_UNDETERMINED'], unknown: ['CUSTOM_REASON'] },
      recommendation: 'MANUAL_REVIEW',
      captureSource: null,
    },
    createdAt,
    processedAt: null,
  };
}

test('prepara el contrato de insights con filtros y campos dimensionales', () => {
  const filters: EvidenceAnalysisFilters = {
    status: 'REVIEW_REQUIRED',
    driverId: 17,
    routeId: 552,
  };

  const request = buildInsightsRequest([analysis('evidence-1', '2026-11-29T10:00:00Z')], filters);

  assert.deepEqual(request.filters, {
    status: 'REVIEW_REQUIRED',
    driverId: '17',
    routeId: '552',
  });
  assert.deepEqual(request.analyses[0], {
    status: 'REVIEW_REQUIRED',
    evidenceType: 'PHOTO',
    driverId: 17,
    driverName: 'Ana Pérez',
    routeId: 552,
    routeTitle: 'Ruta norte',
    vehiclePlate: 'ABC123',
    confidence: 0.82,
    fraudScore: 0.15,
    verdict: 'REVIEW_REQUIRED',
    recommendation: 'MANUAL_REVIEW',
    reasonCodes: ['VISUAL_UNDETERMINED', 'CUSTOM_REASON'],
    labels: ['document'],
    createdAt: '2026-11-29T10:00:00Z',
  });
});

test('elige las 300 filas más recientes sin mutar la lista y manda fechas inválidas al final', () => {
  const rows = [
    analysis('old', '2026-01-01T00:00:00Z'),
    analysis('missing-date', null),
    ...Array.from({ length: 300 }, (_, index) =>
      analysis(`new-${index}`, `2026-10-${String((index % 28) + 1).padStart(2, '0')}T00:00:00Z`)),
    analysis('newest', '2026-11-29T00:00:00Z'),
    analysis('invalid-date', 'not-a-date'),
  ];
  const originalOrder = rows.map((row) => row.clientEvidenceId);

  const request = buildInsightsRequest(rows, {});

  assert.equal(request.analyses.length, 300);
  assert.equal(request.analyses[0].createdAt, '2026-11-29T00:00:00Z');
  assert.ok(request.analyses.every((row) => row.createdAt !== 'not-a-date'));
  assert.deepEqual(rows.map((row) => row.clientEvidenceId), originalOrder);
});

test('preserva el orden de filas en empates y convierte fechas ausentes o inválidas en null', () => {
  const request = buildInsightsRequest([
    analysis('first', '2026-11-29T00:00:00Z'),
    analysis('second', '2026-11-29T00:00:00Z'),
    analysis('invalid', 'invalid'),
    analysis('missing', null),
  ], {});

  assert.deepEqual(request.analyses.map((row) => row.status), [
    'REVIEW_REQUIRED', 'REVIEW_REQUIRED', 'REVIEW_REQUIRED', 'REVIEW_REQUIRED',
  ]);
  assert.deepEqual(request.analyses.map((row) => row.createdAt), [
    '2026-11-29T00:00:00Z',
    '2026-11-29T00:00:00Z',
    null,
    null,
  ]);
});
