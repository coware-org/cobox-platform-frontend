import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

// R4.1: la zona del navegador no cuenta. El test corre en Tokio (UTC+9) para demostrarlo.
const previousTz = process.env.TZ;
process.env.TZ = 'Asia/Tokyo';
after(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

const {
  formatDate,
  formatDateTime,
  formatDistance,
  formatHours,
  formatQuantity,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRelative,
  formatTime,
  formatWeight,
} = await import('../src/lib/format.ts');

const NARROW_NBSP = ' ';
// Intl separa con espacios distintos según la versión de ICU: se comparan normalizados.
const plain = (value: string) => value.replace(/\s/g, ' ');

test('el proceso corre de verdad en Asia/Tokyo', () => {
  assert.equal(new Date(Date.UTC(2026, 10, 30)).getTimezoneOffset(), -540);
});

test('fecha y hora en Lima, 24 h, sin segundos y sin punto en el mes (R4.1)', () => {
  assert.equal(plain(formatDateTime('2026-11-30T20:12:59Z')), '30 nov 2026, 15:12');
  assert.equal(plain(formatDateTime('2026-11-30T15:12:00-05:00')), '30 nov 2026, 15:12');
  // 04:08 UTC del 30 todavía es el 29 en Lima.
  assert.equal(plain(formatDateTime('2026-11-30T04:08:31Z')), '29 nov 2026, 23:08');
  assert.equal(plain(formatDateTime('2026-09-05T17:00:00Z')), '5 set 2026, 12:00');
  assert.equal(formatTime('2026-11-30T20:12:59Z'), '15:12');
});

test('las fechas entran por el parser del fix: una marca sin zona es UTC (R4.2, U01)', () => {
  assert.equal(formatDateTime('2026-11-30T20:12:00'), formatDateTime('2026-11-30T20:12:00Z'));
  assert.equal(formatDateTime('no es fecha'), '—');
  const source = readFileSync(new URL('../src/lib/format.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /new Date\(/);
  assert.doesNotMatch(source, /toLocale(?:Date|Time)?String\(/);
});

test('un día de calendario no se corre al día anterior', () => {
  assert.equal(plain(formatDate('2026-11-30')), '30 nov 2026');
  assert.equal(plain(formatDate('2026-12-01T03:00:00Z')), '30 nov 2026');
});

test('un valor ausente sale "—", nunca "0", "-" ni "Invalid Date" (R4.3)', () => {
  for (const value of [null, undefined, '']) {
    assert.equal(formatDateTime(value), '—');
    assert.equal(formatDate(value), '—');
    assert.equal(formatTime(value), '—');
    assert.equal(formatRelative(value).text, '—');
  }
  for (const value of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(formatNumber(value), '—');
    assert.equal(formatWeight(value), '—');
    assert.equal(formatDistance(value), '—');
    assert.equal(formatPercent(value), '—');
    assert.equal(formatMoney(value, 'PEN'), '—');
  }
  assert.equal(formatNumber(0), '0');
});

test('fecha relativa con la absoluta en title (R4.1)', () => {
  const now = Date.UTC(2026, 10, 30, 20, 12);
  const at = (ms: number) => new Date(now - ms).toISOString();
  const twoHours = formatRelative(at(2 * 3600_000), now);
  assert.equal(plain(twoHours.text), 'hace 2 h');
  assert.equal(twoHours.title, formatDateTime(at(2 * 3600_000)));
  assert.equal(formatRelative(at(20_000), now).text, 'ahora');
  assert.equal(plain(formatRelative(at(5 * 60_000), now).text), 'hace 5 min');
  assert.equal(plain(formatRelative(at(59.7 * 60_000), now).text), 'hace 1 h');
  assert.equal(plain(formatRelative(at(3 * 86_400_000), now).text), 'hace 3 días');
  assert.equal(plain(formatRelative(at(61 * 86_400_000), now).text), 'hace 2 meses');
  assert.equal(plain(formatRelative(at(-2 * 3600_000), now).text), 'dentro de 2 h');
});

test('números con Intl es-PE ([D3]): "1,450" y la moneda con su símbolo (R4.4)', () => {
  assert.equal(formatNumber(1450), '1,450');
  assert.equal(formatNumber(1450.256, { maximumFractionDigits: 1 }), '1,450.3');
  assert.equal(plain(formatMoney(1450, 'PEN')), 'S/ 1,450.00');
  assert.equal(plain(formatMoney('1450.5', 'PEN')), 'S/ 1,450.50');
  assert.doesNotMatch(formatMoney(1450, 'PEN'), /PEN/);
  assert.equal(formatMoney(1450, null), '—');
  assert.equal(formatMoney('', 'PEN'), '—');
  assert.equal(formatMoney('abc', 'PEN'), '—');
});

test('las unidades van con espacio fino sin salto (U+202F)', () => {
  assert.equal(formatWeight(1000), `1,000${NARROW_NBSP}kg`);
  assert.equal(formatDistance(14000), `14,000${NARROW_NBSP}km`);
  assert.equal(formatPercent(0.83), `83${NARROW_NBSP}%`);
  assert.equal(formatPercent(0.8349, 1), `83.5${NARROW_NBSP}%`);
});

test('las cantidades y horas de taller usan es-PE y conservan sus fracciones', () => {
  assert.equal(formatQuantity(1.125, 'GAL'), '1.125' + NARROW_NBSP + 'gal');
  assert.equal(formatQuantity(2, 'EA'), '2' + NARROW_NBSP + 'unid.');
  assert.equal(formatQuantity(null, 'EA'), '—');
  assert.equal(formatHours(2.75), '2.75' + NARROW_NBSP + 'h');
});
