import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AxiosError } from 'axios';
import { apiErrorCode, apiErrorMessage, conflictIncidentId } from '../src/lib/errors/apiError.ts';

function axiosError(status: number, data?: unknown) {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    { status, data, statusText: '', headers: {}, config: {} } as never,
  );
}

// R8.3 — los 409 llevan un codigo estable y la web traduce por codigo, no por mensaje.

test('ALERT_INVALID_TRANSITION se traduce por codigo aunque el mensaje cambie', () => {
  for (const message of ['Solo se puede reabrir una alerta resuelta', 'cualquier otro texto', '']) {
    const text = apiErrorMessage(axiosError(409, { status: 409, code: 'ALERT_INVALID_TRANSITION', message }));
    assert.match(text, /La alerta ya no admite esta acción/);
    assert.match(text, /actualiz/);
  }
});

test('el codigo gana a un mensaje conocido que diria otra cosa', () => {
  const text = apiErrorMessage(axiosError(409, {
    code: 'ALERT_ALREADY_LINKED', message: 'Resolved alerts cannot be linked to new incidents',
  }));
  assert.match(text, /ya se vinculó a un incidente/);
});

test('INCIDENT_SOURCE_ALERT_EXISTS avisa del incidente existente y expone su id', () => {
  const error = axiosError(409, {
    code: 'INCIDENT_SOURCE_ALERT_EXISTS', message: 'sourceAlertId already has an incident',
    incident: { id: 41, incidentId: '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31', status: 'OPEN' },
  });
  assert.match(apiErrorMessage(error), /ya tiene un incidente/);
  assert.equal(apiErrorCode(error), 'INCIDENT_SOURCE_ALERT_EXISTS');
  assert.equal(conflictIncidentId(error), '9a4e1f72-6c08-4b35-8d19-2f7b6a0c5d31');
  assert.equal(conflictIncidentId(axiosError(409, { code: 'ALERT_ALREADY_LINKED' })), null);
  assert.equal(conflictIncidentId(new Error('x')), null);
});

test('VALIDATION_ERROR muestra la regla sin el nombre tecnico del campo', () => {
  assert.equal(
    apiErrorMessage(axiosError(400, { code: 'VALIDATION_ERROR', message: 'notes: La nota debe tener entre 5 y 2000 caracteres' })),
    'La nota debe tener entre 5 y 2000 caracteres.',
  );
  assert.equal(
    apiErrorMessage(axiosError(400, { code: 'VALIDATION_ERROR', message: 'notes: Las notas son obligatorias; notes: Deben tener entre 5 y 2000 caracteres' })),
    'Las notas son obligatorias. Deben tener entre 5 y 2000 caracteres.',
  );
  assert.match(apiErrorMessage(axiosError(400, { code: 'VALIDATION_ERROR' })), /no es válida/);
});

test('sin codigo se mantiene la traduccion por mensaje y un codigo desconocido no rompe', () => {
  assert.equal(
    apiErrorMessage(axiosError(400, { message: 'Resolved alerts cannot be linked to new incidents' })),
    'La alerta ya está resuelta: no se pueden crear incidentes desde ella.',
  );
  assert.equal(apiErrorMessage(axiosError(409, { code: 'NEW_CODE', message: 'Texto del backend' })), 'Texto del backend');
  assert.equal(apiErrorCode(axiosError(409, { code: 42 })), null);
  assert.equal(apiErrorCode(undefined), null);
});
