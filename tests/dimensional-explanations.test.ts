import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explainDimensional, reasonExplanations } from '../src/features/evidence-analyses/services/dimensionalExplanations.ts';

const base = {
  visualAssessment: 'UNDETERMINED', visualConfidence: 0.4, geographicAssessment: 'UNVERIFIABLE',
  contextAssessment: 'PARTIAL', verdict: 'REVIEW_REQUIRED', recommendation: 'MANUAL_REVIEW',
} as const;

test('una foto de galería explica por qué siempre requiere revisión manual', () => {
  const guidance = explainDimensional({
    ...base,
    captureSource: 'GALLERY',
    reasonCodes: { known: ['VISUAL_UNDETERMINED', 'GALLERY_CAPTURE_LOCATION_UNVERIFIED', 'CONTEXT_PARTIAL_DATA'], unknown: [] },
  });
  assert.match(guidance.notice ?? '', /galería/);
  assert.deepEqual(guidance.reasons.map((r) => r.code),
    ['VISUAL_UNDETERMINED', 'GALLERY_CAPTURE_LOCATION_UNVERIFIED', 'CONTEXT_PARTIAL_DATA']);
  assert.ok(guidance.reasons.every((r) => r.explanation.length > 20));
});

test('una foto de cámara no muestra el aviso de galería', () => {
  const guidance = explainDimensional({
    ...base, captureSource: 'CAMERA', reasonCodes: { known: ['GEO_MISMATCH'], unknown: ['NUEVO'] },
  });
  assert.equal(guidance.notice, null);
  assert.deepEqual(guidance.reasons, [{ code: 'GEO_MISMATCH', explanation: reasonExplanations.GEO_MISMATCH }]);
});
