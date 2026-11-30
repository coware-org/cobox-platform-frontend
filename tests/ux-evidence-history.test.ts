import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  alertsSummary,
  compareAnalysisStatus,
  compareCreatedAt,
  evidenceTitle,
  personLabel,
  seenLabels,
  toApiFilters,
} from '../src/features/evidence-analyses/model/history.ts';

test('el estado ordena por gravedad: en descendente, el fraude primero y lo completado al final', () => {
  const statuses = ['COMPLETED', 'PENDING', 'FRAUD_SUSPECTED', 'DEGRADED', 'REVIEW_REQUIRED'];
  const descending = [...statuses].sort((a, b) => -compareAnalysisStatus(a, b));
  assert.deepEqual(descending, ['FRAUD_SUSPECTED', 'REVIEW_REQUIRED', 'DEGRADED', 'PENDING', 'COMPLETED']);
});

test('la fecha ordena ascendente y una ilegible va al final', () => {
  const dates = ['2026-11-30T10:00:00Z', null, '2026-11-29T14:55:00Z'];
  assert.deepEqual([...dates].sort(compareCreatedAt), ['2026-11-29T14:55:00Z', '2026-11-30T10:00:00Z', null]);
});

test('el título de una evidencia es su tipo y su fecha en Lima, nunca el UUID', () => {
  assert.equal(evidenceTitle({ evidenceType: 'DELIVERY_PHOTO', createdAt: '2026-11-29T14:55:00Z' }), 'Foto de entrega · 29 nov 2026, 09:55');
  assert.equal(evidenceTitle({ evidenceType: 'INCIDENT_PHOTO', createdAt: null }), 'Foto de incidente');
  assert.equal(evidenceTitle({ evidenceType: null, createdAt: null }), 'Evidencia');
  assert.equal(evidenceTitle(null), 'Evidencia');
});

test('lo que vio la IA se traduce y se acota', () => {
  assert.equal(seenLabels(['Box', 'Package', 'Door', 'Road']), 'Caja, Paquete, Puerta');
  assert.equal(seenLabels(null), '');
});

test('un correo o un subject no son un nombre: se resuelven con el directorio (U14)', () => {
  assert.equal(personLabel('ana.rojas@example.test'), null);
  assert.equal(personLabel('auth0|6650c0f1'), null);
  assert.equal(personLabel('  '), null);
  assert.equal(personLabel('Ana Rojas'), 'Ana Rojas');
});

test('los filtros de la URL llegan al BFF sin los valores por defecto', () => {
  assert.deepEqual(toApiFilters({ status: 'all', driverId: 0, routeId: 0, orderId: 0 }), {
    status: undefined, driverId: undefined, routeId: undefined, orderId: undefined,
  });
  assert.deepEqual(toApiFilters({ status: 'FRAUD_SUSPECTED', driverId: 7, routeId: 11, orderId: 19 }), {
    status: 'FRAUD_SUSPECTED', driverId: 7, routeId: 11, orderId: 19,
  });
});

test('las alertas de una evidencia se resumen sin confundir "ninguna" con "no se pudo leer" (U02)', () => {
  const alert = (status: string) => ({ status }) as never;
  assert.equal(alertsSummary([]), 'Ninguna');
  assert.equal(alertsSummary([], true), 'No disponible');
  assert.equal(alertsSummary([alert('OPEN'), alert('RESOLVED'), alert('ACKNOWLEDGED')]), '2 sin resolver');
  assert.equal(alertsSummary([alert('RESOLVED')]), '1 resuelta');
  assert.equal(alertsSummary([alert('RESOLVED'), alert('RESOLVED')]), '2 resueltas');
});
