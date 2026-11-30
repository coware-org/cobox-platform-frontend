import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AxiosError } from 'axios';
import fixtures from './fixtures/smartvision.json' with { type: 'json' };
import { mapAlerts, toAlertDetail } from '../src/features/alerts/services/alertMappers.ts';
import { createIncidentAction, mergeAlertDetail } from '../src/features/alerts/services/alertDetailState.ts';
import { formatProviderSignal, fraudScoreDisplay } from '../src/features/evidence-analyses/services/scores.ts';
import { incidentSourceLabel } from '../src/features/incidents/labels.ts';
import {
  alertTypeLabel,
  analysisStatusLabel,
  evidenceTypeLabel,
  incidentTypeLabel,
  locationSourceLabel,
  ocrStatusLabel,
} from '../src/utils/smartvisionLabels.ts';
import { apiErrorMessage } from '../src/utils/apiError.ts';

const alertId = fixtures.alerts[0].alert.alertId;

function axiosError(status: number | null, data?: unknown) {
  return new AxiosError(
    status ? `Request failed with status code ${status}` : 'Network Error',
    status ? 'ERR_BAD_REQUEST' : 'ERR_NETWORK',
    undefined,
    undefined,
    status ? ({ status, data, statusText: '', headers: {}, config: {} } as never) : undefined,
  );
}

// F0.1 — fusion fila (BFF) + detalle (ai-validation)

test('el detalle fresco actualiza estado y fechas sin borrar el contexto operativo de la fila', () => {
  const row = mapAlerts({ alerts: fixtures.alerts }).alerts[0];
  const detail = toAlertDetail({
    ...fixtures.alerts[0].alert,
    status: 'RESOLVED',
    resolvedAt: '2026-10-05T16:00:00Z',
    resolutionNotes: 'Revisado con el conductor',
  });
  assert.equal(detail.driverName, null, 'precondicion: el detalle no trae contexto');

  const merged = mergeAlertDetail(row, detail);
  assert.equal(merged.status, 'RESOLVED');
  assert.equal(merged.resolvedAt, '2026-10-05T16:00:00Z');
  assert.equal(merged.resolutionNotes, 'Revisado con el conductor');
  assert.equal(merged.driverName, 'driver@example.test');
  assert.equal(merged.vehiclePlate, 'ABC-123');
  assert.equal(merged.routeTitle, 'Ruta Lima');
  assert.equal(merged.orderId, 19);
  assert.equal(merged.analysisSummary, 'AI result is ambiguous');
  assert.equal(merged.createdAt, row.createdAt);
});

test('la fusion tolera la ausencia de fila o de detalle', () => {
  const row = mapAlerts({ alerts: fixtures.alerts }).alerts[0];
  const detail = toAlertDetail(fixtures.alerts[0].alert);
  assert.equal(mergeAlertDetail(null, detail), detail);
  assert.equal(mergeAlertDetail(row, undefined), row);
  assert.equal(mergeAlertDetail(null, undefined), null);
  const other = toAlertDetail({ ...fixtures.alerts[0].alert, alertId: '00000000-0000-4000-8000-000000000000' });
  assert.equal(mergeAlertDetail(row, other).driverName, null, 'no mezcla contexto de otra alerta');
});

// F0.3 — crear incidente desde una alerta resuelta

test('crear incidente se deshabilita con motivo visible si la alerta esta resuelta', () => {
  const resolved = createIncidentAction('RESOLVED', false);
  assert.equal(resolved.disabled, true);
  assert.equal(resolved.label, 'Crear incidente');
  assert.match(resolved.reason ?? '', /resuelta/);

  assert.deepEqual(createIncidentAction('OPEN', false), { label: 'Crear incidente', disabled: false, reason: null });
  assert.deepEqual(createIncidentAction('RESOLVED', true), { label: 'Ir al incidente', disabled: false, reason: null });
});

// F0.2a — diccionario de codigos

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

test('los errores conocidos del backend se traducen', () => {
  assert.equal(
    apiErrorMessage(axiosError(400, { status: 400, message: 'Resolved alerts cannot be linked to new incidents' })),
    'La alerta ya está resuelta: no se pueden crear incidentes desde ella.',
  );
  assert.match(apiErrorMessage(axiosError(400, { message: 'Resolved alerts cannot be acknowledged' })), /ya está resuelta/);
  assert.match(apiErrorMessage(axiosError(404, { message: `AI alert not found: ${alertId}` })), /La alerta no existe/);
  assert.match(apiErrorMessage(axiosError(404, { message: `Evidence analysis not found for clientEvidenceId ${alertId}` })), /análisis/);
  assert.match(apiErrorMessage(axiosError(404, { message: `Incident not found with identifier: ${alertId}` })), /El incidente no existe/);
  assert.equal(
    apiErrorMessage(axiosError(409, { message: 'Cannot transition incident status from OPEN to RESOLVED' })),
    'No se puede cambiar el incidente de "Abierto" a "Resuelto".',
  );
  assert.match(apiErrorMessage(axiosError(400, { message: 'Invalid incident request' })), /no son válidos/);
});

test('sin traduccion usa el mensaje del backend y si no hay, un generico por estado', () => {
  assert.equal(apiErrorMessage(axiosError(400, { message: 'El tipo es obligatorio' })), 'El tipo es obligatorio');
  for (const status of [400, 403, 404, 409, 500, 503]) {
    const message = apiErrorMessage(axiosError(status));
    assert.doesNotMatch(message, /Request failed|status code/);
    assert.ok(message.length > 10);
  }
  assert.match(apiErrorMessage(axiosError(409)), /estado actual/);
  assert.match(apiErrorMessage(axiosError(404)), /no existe/);
  // Un 5xx nunca muestra el detalle tecnico (excepciones Feign, stack, etc.).
  assert.doesNotMatch(apiErrorMessage(axiosError(500, { message: '[503] during [POST] to [http://incident-service/api/v1/incidents]' })), /incident-service/);
  assert.match(apiErrorMessage(axiosError(null)), /conectar con el servidor/);
  assert.equal(apiErrorMessage(new Error('No se pudo leer la incidencia actualizada')), 'No se pudo leer la incidencia actualizada');
  assert.equal(apiErrorMessage(undefined, 'Error al resolver la alerta'), 'Error al resolver la alerta');
});

// F0.4 — dos confianzas, fraude no evaluado y nulos

test('la senal del proveedor esta en 0-100 y un nulo nunca se pinta como 0', () => {
  assert.equal(formatProviderSignal(93.5), '94%');
  assert.equal(formatProviderSignal(1), '1%');
  assert.equal(formatProviderSignal(null), 'No disponible');
  assert.equal(formatProviderSignal(Number.NaN), 'No disponible');
});

test('el fraude de un analisis degradado es no evaluado, no 0%', () => {
  const degraded = fraudScoreDisplay('DEGRADED', 0);
  assert.equal(degraded.value, 'No evaluado');
  assert.match(degraded.note ?? '', /Contexto insuficiente/);
  assert.deepEqual(fraudScoreDisplay('COMPLETED', null), { value: 'No disponible', note: null });
  assert.deepEqual(fraudScoreDisplay('FRAUD_SUSPECTED', 0.95), { value: '95%', note: null });
  assert.deepEqual(fraudScoreDisplay('COMPLETED', 0), { value: '0%', note: null });
});
