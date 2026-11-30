import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  closeDetailNavigation,
  date,
  decodeUrlState,
  encodeUrlState,
  enumGroup,
  enumList,
  enumValue,
  int,
  openDetailNavigation,
  sort,
  text,
  useUrlDetail,
  useUrlState,
} from '../src/lib/urlState.ts';

// R10.1–R10.3 — códecs, escritura sin valores por defecto y detalle con push/back.

const schema = {
  status: enumValue(['all', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'], { default: 'OPEN' }),
  severity: enumList(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  q: text(),
  sort: sort(['severity', 'createdAt'], { default: 'severity:desc,createdAt:asc' }),
  page: int({ default: 1, min: 1 }),
  from: date(),
};

const decode = (search: string) => decodeUrlState(schema, new URLSearchParams(search));
const encode = (search: string, patch: Parameters<typeof encodeUrlState<typeof schema>>[2]) =>
  encodeUrlState(schema, new URLSearchParams(search), patch).toString();

test('sin parámetros, cada uno toma su valor por defecto', () => {
  assert.deepEqual(decode(''), {
    status: 'OPEN',
    severity: [],
    q: '',
    sort: [{ id: 'severity', desc: true }, { id: 'createdAt', desc: false }],
    page: 1,
    from: null,
  });
});

test('ida y vuelta: lo que se escribe se lee igual', () => {
  const patch = {
    status: 'RESOLVED' as const,
    severity: ['HIGH' as const, 'CRITICAL' as const],
    q: 'borrosa',
    sort: [{ id: 'createdAt', desc: true }],
    page: 3,
    from: '2026-11-30',
  };
  const search = encode('', patch);
  assert.equal(search, 'status=RESOLVED&severity=CRITICAL%2CHIGH&q=borrosa&sort=createdAt%3Adesc&page=3&from=2026-11-30');
  assert.deepEqual(decode(search), { ...patch, severity: ['CRITICAL', 'HIGH'] }, 'la lista sale en el orden canónico');
});

test('un valor desconocido se ignora y se lee el valor por defecto', () => {
  const state = decode('status=PERDIDA&severity=URGENT&sort=driver:desc&page=0&from=2026-02-30&q=%20%20');
  assert.equal(state.status, 'OPEN');
  assert.deepEqual(state.severity, []);
  assert.deepEqual(state.sort, decode('').sort);
  assert.equal(state.page, 1, 'fuera de rango');
  assert.equal(state.from, null, 'fecha imposible');
  assert.equal(state.q, '');
  assert.equal(decode('page=2.5').page, 1, 'sin decimales');
  assert.deepEqual(decode('severity=HIGH,URGENT,HIGH').severity, ['HIGH'], 'descarta el desconocido y el repetido');
  assert.deepEqual(decode('sort=createdAt:up,severity:asc').sort, [{ id: 'severity', desc: false }]);
});

test('el valor por defecto no se escribe en la URL', () => {
  assert.equal(encode('status=RESOLVED', { status: 'OPEN' }), '');
  assert.equal(encode('', { sort: decode('').sort, severity: [], q: '  ' }), '');
  assert.equal(encode('page=4', { page: 1 }), '');
});

test('cambiar un filtro conserva los parámetros ajenos y vuelve a la página 1', () => {
  assert.equal(encode('alertId=a-1&page=3&status=all', { status: 'RESOLVED' }), 'alertId=a-1&status=RESOLVED');
  assert.equal(encode('page=3', { page: 4 }), 'page=4', 'cambiar de página no la reinicia');
});

function Probe() {
  const [state] = useUrlState(schema);
  const detail = useUrlDetail('alertId');
  return createElement('output', { 'data-state': JSON.stringify({ ...state, alertId: detail.id }) });
}

function readHook(path: string) {
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Probe)));
  const json = /data-state="([^"]*)"/.exec(html)?.[1].replaceAll('&quot;', '"') ?? '{}';
  return JSON.parse(json);
}

test('recargar la URL reproduce la misma vista: filtros, orden, página y detalle abierto (R10.3)', () => {
  const state = readHook('/smartvision?status=all&severity=HIGH&sort=createdAt:asc&page=2&alertId=a-9');
  assert.equal(state.status, 'all');
  assert.deepEqual(state.severity, ['HIGH']);
  assert.deepEqual(state.sort, [{ id: 'createdAt', desc: false }]);
  assert.equal(state.page, 2);
  assert.equal(state.alertId, 'a-9');
  assert.equal(readHook('/smartvision?alertId=%20').alertId, null);
});

test('abrir un detalle hace push con la marca de la lista; abrir otro desde él, replace', () => {
  const list = new URLSearchParams('status=all');
  const opened = openDetailNavigation(list, 'alertId', 'a-1', null);
  assert.equal(opened.kind, 'push');
  assert.ok(opened.kind !== 'back');
  assert.equal(opened.params.toString(), 'status=all&alertId=a-1');
  assert.deepEqual(opened.state, { fromList: true });

  const swapped = openDetailNavigation(opened.params, 'alertId', 'a-2', { fromList: true });
  assert.equal(swapped.kind, 'replace', '"Atrás" sigue llevando a la lista, no al detalle anterior');
  assert.ok(swapped.kind !== 'back');
  assert.equal(swapped.params.get('alertId'), 'a-2');
});

test('cerrar vuelve atrás si se abrió desde la lista; si llegó por un enlace, quita el parámetro', () => {
  const params = new URLSearchParams('status=all&alertId=a-1');
  assert.deepEqual(closeDetailNavigation(params, 'alertId', { fromList: true }), { kind: 'back' });

  for (const state of [null, undefined, {}, { fromList: 'yes' }]) {
    const closed = closeDetailNavigation(params, 'alertId', state);
    assert.equal(closed.kind, 'replace');
    assert.ok(closed.kind !== 'back');
    assert.equal(closed.params.toString(), 'status=all', 'conserva el filtro');
  }
});

test('enumGroup: un valor o un grupo con nombre, que en la URL es la lista de sus miembros', () => {
  const codec = enumGroup(['all', 'OPEN', 'SCHEDULED', 'IN_PROGRESS', 'pending'], {
    default: 'all',
    group: 'pending',
    members: ['OPEN', 'SCHEDULED', 'IN_PROGRESS'],
  });
  assert.equal(codec.parse('OPEN'), 'OPEN');
  assert.equal(codec.parse('IN_PROGRESS, OPEN,SCHEDULED'), 'pending', 'en cualquier orden');
  assert.equal(codec.parse('pending'), 'pending');
  assert.equal(codec.parse('OPEN,SCHEDULED'), undefined, 'un subconjunto no es el grupo');
  assert.equal(codec.parse('OPEN,SCHEDULED,IN_PROGRESS,CLOSED'), undefined);
  assert.equal(codec.parse('ARCHIVED'), undefined);
  assert.equal(codec.serialize('pending'), 'OPEN,SCHEDULED,IN_PROGRESS');
  assert.equal(codec.serialize('OPEN'), 'OPEN');
  const next = encodeUrlState({ status: codec }, new URLSearchParams(), { status: 'pending' });
  assert.equal(next.toString(), 'status=OPEN%2CSCHEDULED%2CIN_PROGRESS');
});
