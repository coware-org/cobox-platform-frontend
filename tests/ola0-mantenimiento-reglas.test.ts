import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  emptyRuleDraft,
  parseRuleDrafts,
  parseVehicleId,
  toRuleDraft,
} from '../src/features/maintenance/services/ruleDrafts.ts';

test('un umbral vacio se envia como null y no como 0', () => {
  const result = parseRuleDrafts([{ name: 'Aceite', thresholdKm: '5000', thresholdDays: '' }]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.ok && result.rules, [{ name: 'Aceite', thresholdKm: 5000, thresholdDays: null }]);
});

test('solo dias tambien es una regla valida ("lo que ocurra primero" con un solo criterio)', () => {
  const result = parseRuleDrafts([{ name: 'Revision', thresholdKm: ' ', thresholdDays: '90' }]);
  assert.deepEqual(result.ok && result.rules, [{ name: 'Revision', thresholdKm: null, thresholdDays: 90 }]);
});

test('una regla sin ningun umbral se rechaza con un mensaje en espanol', () => {
  const result = parseRuleDrafts([{ name: 'Frenos', thresholdKm: '', thresholdDays: '' }]);
  assert.equal(result.ok, false);
  assert.match(!result.ok ? result.errors[0] ?? '' : '', /al menos un umbral/i);
});

test('cero, negativos y decimales no son umbrales validos', () => {
  for (const value of ['0', '-10', '12.5', 'abc']) {
    const result = parseRuleDrafts([{ name: 'Llantas', thresholdKm: value, thresholdDays: '' }]);
    assert.equal(result.ok, false, `debio rechazar ${value}`);
  }
});

test('las filas totalmente vacias se ignoran, pero una fila con umbral y sin nombre es un error', () => {
  const ignored = parseRuleDrafts([emptyRuleDraft(), { name: 'Aceite', thresholdKm: '', thresholdDays: '180' }]);
  assert.deepEqual(ignored.ok && ignored.rules, [{ name: 'Aceite', thresholdKm: null, thresholdDays: 180 }]);

  const unnamed = parseRuleDrafts([{ name: '  ', thresholdKm: '5000', thresholdDays: '' }]);
  assert.equal(unnamed.ok, false);
  assert.match(!unnamed.ok ? unnamed.errors[0] ?? '' : '', /nombre/i);
});

test('hace falta al menos una regla', () => {
  const result = parseRuleDrafts([emptyRuleDraft()]);
  assert.equal(result.ok, false);
  assert.match(!result.ok ? result.errors[0] ?? '' : '', /al menos una regla/i);
});

test('el borrador conserva null como campo vacio', () => {
  assert.deepEqual(toRuleDraft({ name: 'Aceite', thresholdKm: null, thresholdDays: 30 }), {
    name: 'Aceite',
    thresholdKm: '',
    thresholdDays: '30',
  });
});

test('el vehiculo vacio no se convierte en 0', () => {
  assert.equal(parseVehicleId(''), null);
  assert.equal(parseVehicleId('0'), null);
  assert.equal(parseVehicleId('12'), 12);
});
