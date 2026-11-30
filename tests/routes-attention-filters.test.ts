import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeUrlState } from '../src/lib/urlState.ts';
import {
  hasAttentionFilters,
  matchesAttention,
  matchesRouteStatus,
  NO_ATTENTION_FILTERS,
  ROUTE_ATTENTION_URL,
  ROUTE_STATUS_PARAM,
  sortRoutes,
  type RouteAttentionFilters,
} from '../src/features/routes/model/attentionFilters.ts';
import type { Route } from '../src/features/routes/types/index.ts';
import fixture from './fixtures/attention-routes.json' with { type: 'json' };

// attention-dashboard W2, tarea 29: los filtros de /routes con la definición de fleet. El fixture es
// el de AttentionSummaryQueryTests de fleet, y los valores esperados, los que fleet devuelve.

const routes: Route[] = fixture.routes.map((route) => ({
  id: String(route.id),
  title: route.title,
  vehicleId: route.vehicleId === null ? null : String(route.vehicleId),
  driverId: route.driverId === null ? null : String(route.driverId),
  orderIds: [],
  finishedOrderIds: [],
  status: route.routeStatus as Route['status'],
  scheduledStart: route.scheduledStart,
  estimatedEnd: route.estimatedEnd,
  startedAt: route.startedAt,
  completedAt: route.completedAt,
  notes: null,
  cancelledAt: route.cancelledAt,
  cancelReason: null,
}));
const vehicleStatus = (vehicleId: string) => fixture.vehicles.find((vehicle) => String(vehicle.id) === vehicleId)?.vehicleStatus;

/** Lo que pinta /routes con esta búsqueda: estado, filtros de atención y orden. */
function apply(search: string, asOf: string): number[] {
  const state = decodeUrlState({ status: ROUTE_STATUS_PARAM, ...ROUTE_ATTENTION_URL }, new URLSearchParams(search));
  const context = { now: Date.parse(asOf), vehicleStatus };
  const filtered = routes.filter((route) => matchesRouteStatus(route.status, state.status) && matchesAttention(route, state, context));
  return sortRoutes(filtered, state.sort).map((route) => Number(route.id));
}

const K1 = 'status=PLANNED,IN_PROGRESS&assignment=missing&departure=next2h&sort=scheduledStart:asc';
const K8 = 'status=IN_PROGRESS&late=true&sort=estimatedEnd:asc';
const K9 = 'status=PLANNED,IN_PROGRESS&conflict=vehicleUnavailable&sort=scheduledStart:asc';

for (const [asOf, expected] of Object.entries(fixture.expected)) {
  test(`a las ${asOf}: K1, K8 y K9 dan las rutas de fleet, en el orden de sus listas`, () => {
    assert.deepEqual(apply(K1, asOf), expected.K1, 'K1');
    assert.deepEqual(apply(K8, asOf), expected.K8, 'K8');
    assert.deepEqual(apply(K9, asOf), expected.K9, 'K9');
  });
}

test('los bordes de fleet: sale justo en t+2h no cuenta; sin hora nunca; en curso sin vehículo, siempre', () => {
  const at = '2026-11-30T16:00:00Z';
  const k1 = apply(K1, at);
  assert.ok(!k1.includes(3), 'sale en t+2h: fuera del horizonte');
  assert.ok(!k1.includes(4), 'sin hora: aparte');
  assert.ok(k1.includes(5), 'en curso sin vehículo');
  assert.ok(!apply('assignment=missing', at).includes(13), 'una cancelada sin recursos no está "sin asignar"');
  assert.ok(!apply('conflict=vehicleUnavailable', at).includes(12), 'una completada con el vehículo en taller, tampoco');
  assert.ok(!apply('late=true', at).includes(8), 'en curso sin fin estimado: no medible, no cuenta');
});

test('sin parámetros de atención, la lista es la de la API, sin filtrar ni reordenar', () => {
  assert.deepEqual(apply('', '2026-11-30T16:00:00Z'), routes.map((route) => Number(route.id)));
  const state = decodeUrlState(ROUTE_ATTENTION_URL, new URLSearchParams());
  assert.equal(hasAttentionFilters(state), false);
  assert.deepEqual(state.sort, []);
});

test('?status=PLANNED,IN_PROGRESS es "activas" en cualquier orden y se escribe igual', () => {
  assert.equal(ROUTE_STATUS_PARAM.parse('IN_PROGRESS,PLANNED'), 'active');
  assert.equal(ROUTE_STATUS_PARAM.serialize('active'), 'PLANNED,IN_PROGRESS');
  assert.equal(ROUTE_STATUS_PARAM.parse('PLANNED'), 'PLANNED');
  assert.equal(ROUTE_STATUS_PARAM.defaultValue, 'all');
});

test('valores desconocidos se ignoran: late solo con "true"', () => {
  const state = decodeUrlState(ROUTE_ATTENTION_URL, new URLSearchParams('late=yes&assignment=x&conflict=y&departure=z'));
  const expected: RouteAttentionFilters = NO_ATTENTION_FILTERS;
  assert.deepEqual({ assignment: state.assignment, departure: state.departure, late: state.late, conflict: state.conflict }, expected);
  assert.equal(ROUTE_ATTENTION_URL.late.serialize(false), '');
  assert.equal(ROUTE_ATTENTION_URL.late.serialize(true), 'true');
});

test('el orden pone las rutas sin hora al final y desempata por número de ruta', () => {
  const at = '2026-11-30T16:00:00Z';
  assert.deepEqual(apply('assignment=missing&sort=scheduledStart:asc', at), [5, 6, 1, 2, 3, 4]);
  assert.deepEqual(apply('assignment=missing&sort=scheduledStart:desc', at), [3, 2, 1, 6, 5, 4]);
});
