import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incidentSourceLabel } from '../src/features/incidents/labels.ts';
import {
  alertTypeLabel,
  analysisStatusLabel,
  evidenceTypeLabel,
  incidentTypeLabel,
  locationSourceLabel,
  ocrStatusLabel,
} from '../src/utils/smartvisionLabels.ts';

// F0.1 — fusion fila (BFF) + detalle (ai-validation)

test('los tipos de alerta del backend se traducen y los desconocidos se leen sin romper', () => {
  assert.match(alertTypeLabel('EVIDENCE_CONTEXT_MISMATCH'), /no coinciden con los registrados en el dispositivo/);
  assert.match(alertTypeLabel('EVIDENCE_CONTENT_UNRELATED'), /no parece relacionada/);
  assert.match(alertTypeLabel('EVIDENCE_RECAPTURE_REQUIRED'), /borrosa, oscura o ilegible/);
  assert.match(alertTypeLabel('TELEMETRY_MISSING'), /Sin datos de recorrido/);
  assert.match(alertTypeLabel('EVIDENCE_REVIEW_REQUIRED'), /revis/i);
  assert.match(
    alertTypeLabel('EVIDENCE_REVIEW_REQUIRED', 'Text recognition could not run; evidence needs manual review'),
    /No se pudo leer el texto del documento/,
  );
  assert.equal(alertTypeLabel('NEW_BACKEND_RULE'), 'New Backend Rule');
  assert.equal(alertTypeLabel(null), 'Sin categoría');
  assert.equal(alertTypeLabel(''), 'Sin categoría');
});

test('evidencia, origen de ubicacion, OCR y estados se muestran en espanol', () => {
  assert.equal(evidenceTypeLabel('DELIVERY_PHOTO'), 'Foto de entrega');
  assert.equal(evidenceTypeLabel('INCIDENT_PHOTO'), 'Foto de incidente');
  assert.equal(evidenceTypeLabel('SIGNED_RECEIPT'), 'Signed Receipt');
  assert.equal(evidenceTypeLabel(null), '—');

  assert.equal(locationSourceLabel('DEVICE_AT_CAPTURE'), 'GPS al tomar la foto');
  assert.equal(locationSourceLabel('DEVICE_AT_UPLOAD'), 'GPS al subirla');
  assert.equal(locationSourceLabel('EXIF'), 'Metadatos de la foto');
  assert.equal(locationSourceLabel('NONE'), 'Sin ubicación');

  assert.equal(ocrStatusLabel('NOT_APPLICABLE'), 'No aplica');
  assert.equal(ocrStatusLabel('TEXT_DETECTED'), 'Texto leído');
  assert.equal(ocrStatusLabel('NO_TEXT_DETECTED'), 'Sin texto legible');
  assert.equal(ocrStatusLabel('FAILED'), 'No se pudo leer (fallo del sistema)');

  assert.equal(analysisStatusLabel('DEGRADED'), 'Validación incompleta');
  assert.equal(analysisStatusLabel('COMPLETED'), 'Completada');
  assert.equal(analysisStatusLabel('WAITING_CONTEXT'), 'Waiting Context');

  assert.equal(incidentTypeLabel('SMARTVISION_TELEMETRY_MISSING'), `SmartVision: ${alertTypeLabel('TELEMETRY_MISSING')}`);
  assert.equal(incidentTypeLabel('Choque leve en la avenida'), 'Choque leve en la avenida');
});

// F0.2b — origen del incidente

test('un incidente reportado por el conductor no se etiqueta como manual', () => {
  assert.equal(incidentSourceLabel('DRIVER'), 'Conductor');
  assert.equal(incidentSourceLabel('AI_ALERT'), 'Alerta IA');
  assert.equal(incidentSourceLabel('MANUAL'), 'Manual');
  assert.equal(incidentSourceLabel(null), 'Manual');
});

// F0.2c — mensajes de error para el gestor

