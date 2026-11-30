import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_DATE, formatApiDate, formatApiDateTime, parseApiDate } from '../src/utils/dates.ts';
import { formatDateTime as formatDashboardDateTime } from '../src/features/dashboard/utils/formatters.ts';
import { formatDateTime as formatReportDateTime } from '../src/features/reports/model/format.ts';

// Intl separa la hora del sufijo con espacios finos según la versión de ICU: se comparan normalizados.
const plain = (value: string) => value.replace(/\s/g, ' ');

test('una marca ISO sin zona es UTC, no la hora local del navegador', () => {
  assert.equal(parseApiDate('2026-11-30T09:08:00')?.getTime(), Date.UTC(2026, 10, 30, 9, 8));
  assert.equal(parseApiDate('2026-11-30T09:08:31.123456')?.getTime(), Date.UTC(2026, 10, 30, 9, 8, 31, 123));
  assert.equal(parseApiDate('2026-11-30T09:08')?.getTime(), Date.UTC(2026, 10, 30, 9, 8));
});

test('una marca con Z o con desfase se respeta tal cual', () => {
  assert.equal(parseApiDate('2026-11-30T09:08:00Z')?.getTime(), Date.UTC(2026, 10, 30, 9, 8));
  assert.equal(parseApiDate('2026-11-30T04:08:00-05:00')?.getTime(), Date.UTC(2026, 10, 30, 9, 8));
  assert.equal(parseApiDate('2026-11-30T09:08:00.000+00:00')?.getTime(), Date.UTC(2026, 10, 30, 9, 8));
});

test('las tres formas de la misma marca se pintan igual en hora de Lima (es-PE)', () => {
  const expected = '30 nov. 2026, 4:08 a. m.';
  assert.equal(plain(formatApiDateTime('2026-11-30T09:08:00')), expected);
  assert.equal(plain(formatApiDateTime('2026-11-30T09:08:00Z')), expected);
  assert.equal(plain(formatApiDateTime('2026-11-30T04:08:00-05:00')), expected);
});

test('el incidente resuelto no sale resuelto antes de reportado (U01)', () => {
  // reported_at llega sin zona y resolved_at con zona: ambos son UTC.
  assert.match(plain(formatApiDateTime('2026-11-30T09:08:31')), /4:08 a\. m\./);
  assert.match(plain(formatApiDateTime('2026-11-30T09:50:50Z')), /4:50 a\. m\./);
});

test('null, vacío o ilegible se pinta como raya, nunca "Invalid Date"', () => {
  for (const value of [null, undefined, '', '   ', 'no es fecha', '2026-13-45T99:99:00']) {
    assert.equal(parseApiDate(value), null);
    assert.equal(formatApiDateTime(value), NO_DATE);
    assert.equal(formatApiDate(value), NO_DATE);
  }
  assert.equal(NO_DATE, '—');
});

test('acepta opciones de formato pero siempre fija la zona del negocio', () => {
  const options = { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' } as const;
  // 03:00 UTC del 1 de diciembre todavía es 30 de noviembre en Lima.
  assert.equal(formatApiDateTime('2026-12-01T03:00:00', options), '30/11/2026');
});

test('una fecha de calendario sin hora no se corre al día anterior', () => {
  assert.equal(plain(formatApiDate('2026-11-30')), '30 nov. 2026');
  assert.equal(plain(formatApiDate('2026-12-01T03:00:00Z')), '30 nov. 2026');
});

test('los formatters de dashboard y reportes usan el helper común', () => {
  assert.equal(plain(formatDashboardDateTime('2026-11-30T09:08:00')), '30 nov. 2026, 4:08 a. m.');
  assert.equal(formatDashboardDateTime(null), NO_DATE);
  assert.equal(plain(formatReportDateTime('2026-11-30T09:08:00')), '30 nov. 2026, 4:08 a. m.');
  assert.equal(formatReportDateTime('basura'), NO_DATE);
});
