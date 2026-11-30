import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  alertMessageText,
  alertTypeLabel,
  captureSourceLabel,
  degradationReasonExplanation,
  degradationReasonLabel,
  failureCodeLabel,
  fraudRiskExplanation,
  fraudRiskLabel,
  verdictLabel,
  visionServiceLabel,
} from '../src/utils/smartvisionLabels.ts';

// R5.1 — el backend guarda message_code + message_params; la web redacta en espanol.

test('cada message_code de AlertMessageCatalog se redacta en espanol con sus parametros', () => {
  assert.equal(
    alertMessageText('EVIDENCE_CONTEXT_MISMATCH', { mismatchedFields: ['orderId', 'routeId', 'sha256'] }),
    'Los datos de la evidencia no coinciden con los que registró el dispositivo (pedido, ruta, huella del archivo).',
  );
  assert.equal(
    alertMessageText('EVIDENCE_CONTEXT_MISMATCH', {}),
    'Los datos de la evidencia no coinciden con los que registró el dispositivo.',
  );
  assert.match(alertMessageText('EVIDENCE_OCR_FAILED', {}) ?? '', /fallo del sistema, no del conductor/);
  assert.equal(
    alertMessageText('EVIDENCE_CONTENT_UNRELATED', { confidenceScore: 41.6, labelCount: 3 }),
    'La imagen no parece relacionada con una entrega o un incidente (3 etiquetas detectadas, señal del proveedor 42 %); revísala antes de concluir.',
  );
  assert.equal(
    alertMessageText('EVIDENCE_CONTENT_UNRELATED', { confidenceScore: null, labelCount: 0 }),
    'La imagen no parece relacionada con una entrega o un incidente (sin etiquetas detectadas); revísala antes de concluir.',
  );
  assert.equal(
    alertMessageText('EVIDENCE_RECAPTURE_REQUIRED', { lowQuality: true, illegible: false }),
    'La foto es borrosa u oscura; pide al conductor una nueva captura.',
  );
  assert.equal(
    alertMessageText('EVIDENCE_RECAPTURE_REQUIRED', { lowQuality: false, illegible: true }),
    'El documento de la foto es ilegible; pide al conductor una nueva captura.',
  );
  assert.equal(
    alertMessageText('EVIDENCE_RECAPTURE_REQUIRED', { lowQuality: true, illegible: true }),
    'La foto es borrosa u oscura y el documento es ilegible; pide al conductor una nueva captura.',
  );
  assert.equal(
    alertMessageText('EVIDENCE_AMBIGUOUS', { confidenceScore: 61.2 }),
    'La IA no tiene suficiente certeza sobre la evidencia (señal del proveedor 61 %); revísala manualmente.',
  );
  assert.equal(
    alertMessageText('EVIDENCE_AMBIGUOUS', { confidenceScore: null }),
    'La IA no tiene suficiente certeza sobre la evidencia; revísala manualmente.',
  );
  assert.equal(
    alertMessageText('TELEMETRY_MISSING', {}),
    'Sin datos de recorrido de la ruta: la validación quedó incompleta, pero no es un indicio de fraude.',
  );
});

test('un parametro nulo o con tipo raro no se pinta como 0 ni como null', () => {
  const text = alertMessageText('EVIDENCE_CONTENT_UNRELATED', { confidenceScore: 'x', labelCount: null }) ?? '';
  assert.doesNotMatch(text, /\b0 %|null|undefined|NaN/);
  assert.equal(text, 'La imagen no parece relacionada con una entrega o un incidente; revísala antes de concluir.');
});

test('sin message_code (alerta anterior a V4) se usa el mensaje guardado; un codigo nuevo no rompe', () => {
  assert.equal(alertMessageText(null, {}, 'Mensaje anterior'), 'Mensaje anterior');
  assert.equal(alertMessageText(undefined, undefined, null), null);
  assert.equal(alertMessageText('NEW_RULE', {}, 'Texto del backend'), 'Texto del backend');
  assert.equal(alertMessageText('NEW_RULE', {}), 'New Rule');
});

test('el tipo de alerta distingue OCR fallido por message_code y tambien por el mensaje en espanol', () => {
  assert.match(alertTypeLabel('EVIDENCE_REVIEW_REQUIRED', null, 'EVIDENCE_OCR_FAILED'), /No se pudo leer el texto del documento/);
  assert.match(alertTypeLabel('EVIDENCE_REVIEW_REQUIRED', null, 'EVIDENCE_AMBIGUOUS'), /no tiene suficiente certeza/);
  assert.match(
    alertTypeLabel('EVIDENCE_REVIEW_REQUIRED', 'No se pudo leer el texto del documento por un fallo del sistema'),
    /No se pudo leer el texto del documento/,
  );
});

// R3 — riesgo de fraude como categoria

test('el riesgo de fraude es una categoria y NOT_EVALUATED no se confunde con bajo', () => {
  assert.equal(fraudRiskLabel('LOW'), 'Bajo');
  assert.equal(fraudRiskLabel('MEDIUM'), 'Medio');
  assert.equal(fraudRiskLabel('HIGH'), 'Alto');
  assert.equal(fraudRiskLabel('NOT_EVALUATED'), 'No evaluado');
  assert.match(fraudRiskExplanation('NOT_EVALUATED'), /no significa que el riesgo sea bajo/i);
  assert.match(fraudRiskExplanation('HIGH'), /inconsistentes|no relacionado/);
  assert.match(fraudRiskExplanation('LOW'), /contexto completo/);
  assert.match(fraudRiskExplanation('MEDIUM'), /ambiguo/);
  assert.equal(fraudRiskLabel('EXTREME'), 'Extreme');
});

// R4 — degradaciones, fallos y servicios

test('cada motivo de degradacion y codigo de fallo tiene texto para el gestor', () => {
  for (const code of [
    'TELEMETRY_UNAVAILABLE', 'TELEMETRY_EMPTY', 'EDGE_EVIDENCE_UNAVAILABLE', 'OCR_FAILED', 'OCR_DISABLED',
    'VISION_NO_LABELS', 'DIMENSIONAL_ERROR', 'STUCK_PROCESSING_RECOVERED',
  ]) {
    const label = degradationReasonLabel(code);
    assert.ok(label && !label.includes('_'), `${code} -> ${label}`);
    assert.ok(degradationReasonExplanation(code)?.length, code);
  }
  assert.match(degradationReasonLabel('TELEMETRY_UNAVAILABLE'), /telemetría/i);
  assert.equal(degradationReasonLabel('NEW_REASON'), 'New Reason');
  assert.equal(degradationReasonExplanation('NEW_REASON'), null);

  assert.match(failureCodeLabel('VISION_PROVIDER_ERROR'), /proveedor de visión/);
  assert.match(failureCodeLabel('PERSISTENCE_ERROR'), /guardar/);
  assert.match(failureCodeLabel('UNEXPECTED_ERROR'), /inesperado/);
});

test('los servicios de vision se nombran tal como llegan, sin inventar Textract', () => {
  assert.equal(visionServiceLabel('REKOGNITION_DETECT_LABELS'), 'Amazon Rekognition: detección de etiquetas');
  assert.match(visionServiceLabel('TEXTRACT_DETECT_TEXT'), /Textract/);
  assert.match(visionServiceLabel('TEXTRACT_ASYNC'), /PDF/);
  assert.match(visionServiceLabel('SYNTHETIC_PDF_LABEL'), /sin llamar a Rekognition/);
  assert.equal(visionServiceLabel('NEW_SERVICE'), 'New Service');
});

test('el veredicto NOT_APPLICABLE de las entregas tiene etiqueta propia', () => {
  assert.equal(verdictLabel('NOT_APPLICABLE'), 'No aplica (foto de entrega)');
  assert.equal(verdictLabel('COMPATIBLE'), 'Aprobación sugerida');
  assert.equal(verdictLabel('REVIEW_REQUIRED'), 'Revisión requerida');
  assert.equal(verdictLabel('INCONSISTENT'), 'Rechazo sugerido');
  assert.equal(verdictLabel(null), '—');
  assert.equal(captureSourceLabel('CAMERA'), 'Cámara de la app');
  assert.equal(captureSourceLabel('GALLERY'), 'Galería del teléfono');
});
