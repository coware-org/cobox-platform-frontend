import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GENERIC_FAILURE, UNKNOWN_FAILURE, runFailureMessage } from '../src/features/reports/model/failure.ts';

// ux-foundations PR 12 (tarea 51, U24): los motivos de report-service (ReportGenerator) sin jerga.
const BACKEND_REASONS = [
  'La capa de datos (gold) aun no existe: hay que correr el job de analytics.',
  'gold tiene 30 h sin actualizarse (limite 26 h): el job de analytics no esta corriendo.',
  'gold se construyo antes del cierre del periodo; el reporte se podra generar tras la siguiente corrida diaria de analytics.',
  'La capa de datos aun no tiene el modelo gold.rpt_weekly_operations: hay que correr el job de analytics con la imagen actual.',
  'report-service no tiene permiso de lectura sobre gold.rpt_weekly_operations: revisar DBT_GOLD_READERS del job de analytics y roles.sql (gold_reader).',
  'gold no tiene datos de este periodo (anterior al inicio de los datos).',
  'Error interno al generar el reporte. El detalle esta en los logs de report-service; se puede volver a generar.',
];

test('ningún motivo conocido de report-service llega al gestor con jerga', () => {
  for (const reason of BACKEND_REASONS) {
    const message = runFailureMessage(reason);
    assert.doesNotMatch(message, /gold|analytics|report-service|logs|DBT|roles\.sql|rpt_/i, reason);
    assert.notEqual(message, GENERIC_FAILURE, reason);
  }
});

test('cada motivo dice qué pasó y qué puede hacer el gestor', () => {
  assert.match(runFailureMessage(BACKEND_REASONS[2]), /todavía no están consolidados.*mañana/);
  assert.match(runFailureMessage(BACKEND_REASONS[5]), /anterior al inicio de los registros.*periodo más reciente/);
  assert.match(runFailureMessage(BACKEND_REASONS[1]), /llevan 30 h sin actualizarse/);
  assert.match(runFailureMessage(BACKEND_REASONS[6]), /Puedes volver a generarlo/);
  assert.match(runFailureMessage(BACKEND_REASONS[4]), /ticket en Soporte/);
});

test('un motivo nuevo con jerga sale genérico; uno legible pasa tal cual; sin motivo, se dice', () => {
  assert.equal(runFailureMessage('gold.rpt_x devolvio un error de SQL'), GENERIC_FAILURE);
  assert.equal(runFailureMessage('El periodo pedido todavía no terminó.'), 'El periodo pedido todavía no terminó.');
  assert.equal(runFailureMessage(null), UNKNOWN_FAILURE);
  assert.equal(runFailureMessage('  '), UNKNOWN_FAILURE);
});
