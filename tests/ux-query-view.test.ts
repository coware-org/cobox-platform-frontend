import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUERY_REASONS, mapView, measuredFrom, queryView, type QueryLike, type QueryView } from '../src/lib/queryView.ts';

// R5.1, R5.3 — tabla de verdad de queryView y regla null ≠ 0 de measuredFrom.

const NOW = Date.UTC(2026, 10, 30, 15, 0, 0);
const FRESH = NOW - 5_000;
const OLD = NOW - 5 * 60_000;

type Data = { items: number[]; total: number | null; degradedSections?: { section: string; reason: string }[] };
const full: Data = { items: [1, 2], total: 2 };
const none: Data = { items: [], total: 0 };

function query(overrides: Partial<QueryLike<Data>>): QueryLike<Data> {
  return { status: 'pending', fetchStatus: 'idle', data: undefined, error: null, dataUpdatedAt: 0, ...overrides };
}

const opts = {
  isEmpty: (data: Data) => data.items.length === 0,
  degraded: (data: Data) => data.degradedSections ?? [],
  now: NOW,
};

test('tabla de verdad: status × fetchStatus × datos × vacío → estado de la vista', () => {
  const error = new Error('503');
  const rows: [string, Partial<QueryLike<Data>>, QueryView<Data>['status'], Record<string, unknown>][] = [
    ['pendiente y buscando', { status: 'pending', fetchStatus: 'fetching' }, 'loading', {}],
    ['pendiente y desactivada', { status: 'pending', fetchStatus: 'idle' }, 'loading', {}],
    ['pendiente y en pausa (sin red)', { status: 'pending', fetchStatus: 'paused' }, 'offline', { data: undefined }],
    ['error sin datos', { status: 'error', fetchStatus: 'idle', error }, 'error', { data: undefined, error }],
    ['error con datos previos', { status: 'error', fetchStatus: 'idle', error, data: full, dataUpdatedAt: OLD }, 'error',
      { data: full, updatedAt: OLD }],
    ['éxito con datos', { status: 'success', data: full, dataUpdatedAt: FRESH }, 'ok',
      { stale: false, refreshing: false, degraded: [], updatedAt: FRESH }],
    ['éxito vacío', { status: 'success', data: none, dataUpdatedAt: FRESH }, 'empty', { stale: false }],
    ['éxito refrescando', { status: 'success', fetchStatus: 'fetching', data: full, dataUpdatedAt: OLD }, 'ok',
      { stale: false, refreshing: true }],
    ['éxito en pausa con datos viejos', { status: 'success', fetchStatus: 'paused', data: full, dataUpdatedAt: OLD }, 'ok',
      { stale: true }],
    ['éxito en pausa con datos recientes', { status: 'success', fetchStatus: 'paused', data: full, dataUpdatedAt: FRESH }, 'ok',
      { stale: false }],
    ['éxito vacío en pausa con datos viejos', { status: 'success', fetchStatus: 'paused', data: none, dataUpdatedAt: OLD },
      'empty', { stale: true }],
  ];
  for (const [name, input, status, fields] of rows) {
    const view = queryView(query(input), opts) as Record<string, unknown>;
    assert.equal(view.status, status, name);
    for (const [key, expected] of Object.entries(fields)) assert.deepEqual(view[key], expected, `${name}: ${key}`);
  }
});

test('las secciones degradadas viajan con los datos', () => {
  const degradedSections = [{ section: 'maintenance', reason: 'maintenance-service no responde (HTTP 503)' }];
  const view = queryView(query({ status: 'success', data: { ...full, degradedSections }, dataUpdatedAt: FRESH }), opts);
  assert.equal(view.status, 'ok');
  assert.deepEqual(view.status === 'ok' ? view.degraded : null, degradedSections);
});

test('sin isEmpty, una lista vacía es empty y un objeto es ok', () => {
  const list = queryView({ ...query({}), status: 'success', data: [] as number[], dataUpdatedAt: FRESH }, { now: NOW });
  assert.equal(list.status, 'empty');
  const detail = queryView({ ...query({}), status: 'success', data: { id: 1 }, dataUpdatedAt: FRESH }, { now: NOW });
  assert.equal(detail.status, 'ok');
});

test('staleTime configurable (30 s por defecto, como AppProviders)', () => {
  const paused = query({ status: 'success', fetchStatus: 'paused', data: full, dataUpdatedAt: NOW - 40_000 });
  assert.equal((queryView(paused, opts) as { stale: boolean }).stale, true);
  assert.equal((queryView(paused, { ...opts, staleTime: 60_000 }) as { stale: boolean }).stale, false);
});

test('measuredFrom solo da valor con éxito: nunca un 0 si la consulta no terminó bien', () => {
  const pickTotal = (data: Data) => data.total;
  const zero = { items: [], total: 0 };
  const failing: Partial<QueryLike<Data>>[] = [
    { status: 'pending', fetchStatus: 'fetching' },
    { status: 'pending', fetchStatus: 'paused' },
    { status: 'error', fetchStatus: 'idle', error: new Error('x') },
    { status: 'error', fetchStatus: 'idle', error: new Error('x'), data: zero, dataUpdatedAt: OLD },
  ];
  for (const input of failing) {
    const measured = measuredFrom(queryView(query(input), opts), pickTotal);
    assert.equal(measured.kind, 'not_measured', JSON.stringify(input));
    assert.ok(measured.kind === 'not_measured' && measured.reason.length > 0);
  }
  const loading = measuredFrom(queryView(query({ status: 'pending', fetchStatus: 'fetching' }), opts), pickTotal);
  assert.deepEqual(loading, { kind: 'not_measured', reason: QUERY_REASONS.loading });
  const offline = measuredFrom(queryView(query({ status: 'pending', fetchStatus: 'paused' }), opts), pickTotal);
  assert.deepEqual(offline, { kind: 'not_measured', reason: QUERY_REASONS.offline });

  const ok = measuredFrom(queryView(query({ status: 'success', data: zero, dataUpdatedAt: FRESH }), opts), pickTotal);
  assert.deepEqual(ok, { kind: 'value', value: 0 }, 'un 0 medido con éxito es un 0');
});

test('measuredFrom: un null del backend o una sección degradada es "no medido" con el motivo', () => {
  const withNull = queryView(query({ status: 'success', data: { items: [1], total: null }, dataUpdatedAt: FRESH }), opts);
  assert.deepEqual(measuredFrom(withNull, (data) => data.total), { kind: 'not_measured', reason: QUERY_REASONS.missing });

  const reason = 'maintenance-service no responde (HTTP 503)';
  const degraded = queryView(query({
    status: 'success', data: { items: [1], total: 0, degradedSections: [{ section: 'maintenance', reason }] }, dataUpdatedAt: FRESH,
  }), opts);
  assert.deepEqual(measuredFrom(degraded, (data) => data.total, 'maintenance'), { kind: 'not_measured', reason });
  assert.deepEqual(measuredFrom(degraded, (data) => data.total, 'fleet'), { kind: 'value', value: 0 });
});

test('los motivos están en español y sin jerga técnica', () => {
  for (const reason of Object.values(QUERY_REASONS)) {
    assert.doesNotMatch(reason, /backend|query|fetch|undefined|null/i);
  }
});

test('mapView: misma vista con la lista seleccionada; vacío u ok se recalcula sobre ella', () => {
  const items = (data: Data) => data.items;
  const ok = queryView(query({ status: 'success', fetchStatus: 'fetching', data: full, dataUpdatedAt: OLD }), opts);
  assert.deepEqual(mapView(ok, items), { ...ok, data: [1, 2] });

  const filtered = mapView(ok, (data) => data.items.filter((item) => item > 5));
  assert.equal(filtered.status, 'empty', 'un filtro sin resultados es un vacío, con el mismo refetch');
  assert.ok(filtered.status === 'empty' && filtered.refreshing);

  const loading = queryView(query({ status: 'pending', fetchStatus: 'fetching' }), opts);
  assert.deepEqual(mapView(loading, items), { status: 'loading' });

  const offline = queryView(query({ status: 'pending', fetchStatus: 'paused' }), opts);
  assert.deepEqual(mapView(offline, items), { status: 'offline' }, 'sin datos previos no inventa una lista vacía');

  const error = new Error('503');
  const stale = queryView(query({ status: 'error', fetchStatus: 'idle', error, data: full, dataUpdatedAt: OLD }), opts);
  assert.deepEqual(mapView(stale, items), { status: 'error', error, data: [1, 2], updatedAt: OLD });
});
