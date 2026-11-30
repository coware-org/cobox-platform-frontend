import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AxiosError } from 'axios';
import {
  CODE_MESSAGES,
  ERROR_CODES,
  apiErrorMessage,
  looksEnglish,
  loadErrorReason,
  toastError,
} from '../src/lib/errors/index.ts';
import * as legacy from '../src/utils/apiError.ts';
import * as moved from '../src/lib/errors/apiError.ts';

// R9.2–R9.4 — catálogo de errores por servicio, filtro de inglés y toast de error.

function axiosError(status: number | null, data?: unknown) {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    status === null ? undefined : ({ status, data, statusText: '', headers: {}, config: {} } as never),
  );
}

test('utils/apiError reexporta las mismas funciones de lib/errors', () => {
  assert.equal(legacy.apiErrorMessage, moved.apiErrorMessage);
  assert.equal(legacy.apiErrorCode, moved.apiErrorCode);
  assert.equal(legacy.conflictIncidentId, moved.conflictIncidentId);
  assert.equal(legacy.translateBackendMessage, moved.translateBackendMessage);
});

test('el catálogo tiene un bloque por servicio con los códigos que hoy da el backend', () => {
  assert.deepEqual(Object.keys(ERROR_CODES['ai-validation']).sort(), ['ALERT_ALREADY_LINKED', 'ALERT_INVALID_TRANSITION', 'VALIDATION_ERROR']);
  assert.deepEqual(Object.keys(ERROR_CODES.incident), ['INCIDENT_SOURCE_ALERT_EXISTS']);
  assert.deepEqual(Object.keys(ERROR_CODES.maintenance).sort(), ['FLEET_UNAVAILABLE', 'VEHICLE_NOT_FOUND']);
  const all = Object.values(ERROR_CODES).flatMap((codes) => Object.keys(codes));
  assert.equal(new Set(all).size, all.length, 'un código no se repite entre servicios');
  assert.deepEqual(Object.keys(CODE_MESSAGES).sort(), [...all].sort());
});

test('cada texto del catálogo está en español y dice qué hacer', () => {
  for (const [code, message] of Object.entries(CODE_MESSAGES)) {
    const text = message('', null);
    assert.equal(looksEnglish(text), false, code);
    assert.match(text, /\.$/, code);
    assert.doesNotMatch(text, /backend|service|null|undefined/i, code);
  }
});

test('los códigos de maintenance se traducen aunque el mensaje cambie', () => {
  assert.match(
    apiErrorMessage(axiosError(404, { code: 'VEHICLE_NOT_FOUND', message: 'El vehículo 10 no existe en la flota' })),
    /El vehículo ya no existe en la flota\. Elige otro vehículo/,
  );
  assert.match(
    apiErrorMessage(axiosError(503, { code: 'FLEET_UNAVAILABLE', message: 'whatever' })),
    /la flota no responde\. Inténtalo de nuevo en unos minutos/,
  );
});

test('un 4xx en inglés y sin código cae en el genérico por estado (R9.4, U16)', () => {
  const english = 'Cannot transition route status from PLANNED to COMPLETED';
  assert.equal(looksEnglish(english), true);
  const message = apiErrorMessage(axiosError(409, { message: english }));
  assert.doesNotMatch(message, /Cannot|transition|COMPLETED/);
  assert.match(message, /estado actual/);
  assert.match(apiErrorMessage(axiosError(400, { message: 'Odometer reading must be greater than last' })), /no es válida/);
  assert.match(apiErrorMessage(axiosError(404, { message: 'Route not found' })), /no existe/);
});

test('completar una OT rechazada dice qué revisar, no culpa a la transición (U16)', () => {
  const complete = apiErrorMessage(
    axiosError(409, { message: 'Cannot transition maintenance order status from IN_PROGRESS to COMPLETED' }),
  );
  assert.match(complete, /^No se pudo completar la OT/);
  assert.match(complete, /trabajos pendientes/);
  assert.match(complete, /repuestos sin recibir/);
  assert.match(complete, /odómetro final/);
  assert.equal(
    apiErrorMessage(axiosError(409, { message: 'Cannot transition maintenance order status from COMPLETED to CANCELLED' })),
    'La OT ya no admite este cambio: pasar de "Completada" a "Cancelada". Actualiza la vista e inténtalo de nuevo.',
  );
  assert.equal(
    apiErrorMessage(axiosError(409, { message: 'Cannot register maintenance cost in currency USD because current currency is PEN' })),
    'Esta OT ya tiene costos en PEN: registra el costo en esa moneda.',
  );
});

test('un 4xx en español sin código pasa tal cual', () => {
  for (const spanish of ['El tipo es obligatorio', 'Texto del backend', 'La nota debe tener entre 5 y 2000 caracteres', 'Fecha inválida']) {
    assert.equal(looksEnglish(spanish), false, spanish);
    assert.equal(apiErrorMessage(axiosError(400, { message: spanish })), spanish);
  }
});

test('el estado del incidente sale con la etiqueta del glosario', () => {
  assert.equal(
    apiErrorMessage(axiosError(409, { message: 'Cannot transition incident status from IN_PROGRESS to OPEN' })),
    'No se puede cambiar el incidente de "En curso" a "Abierto".',
  );
});

test('loadErrorReason: mensaje de la API para errores HTTP, genérico para errores internos', () => {
  assert.match(loadErrorReason(axiosError(null)), /Revisa tu conexión/);
  assert.match(loadErrorReason(axiosError(503)), /no está disponible/);
  assert.equal(loadErrorReason(new Error('Cannot read properties of undefined')), 'Revisa tu conexión o inténtalo en unos minutos.');
  assert.equal(loadErrorReason(new Error('x'), 'Otro texto.'), 'Otro texto.');
});

test('toastError muestra el mensaje de apiErrorMessage como toast de error (R9.2)', () => {
  const calls: unknown[] = [];
  toastError((message) => calls.push(message), axiosError(409, { code: 'ALERT_ALREADY_LINKED' }));
  toastError((message) => calls.push(message), 'no es un error', 'No se pudo guardar.');
  assert.deepEqual(calls, [
    { type: 'error', title: CODE_MESSAGES.ALERT_ALREADY_LINKED('', null) },
    { type: 'error', title: 'No se pudo guardar.' },
  ]);
});
