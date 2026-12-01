import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STATUS_DOMAINS, statusOrder, statusSpec, type StatusDomain } from '../src/lib/domain/statuses.ts';
import { TONES } from '../src/lib/tokens.ts';
import { evidenceAnalysisStatuses } from '../src/features/evidence-analyses/types/index.ts';

// Los valores de los tipos de cada dominio (src/features/*/types). Añadir un valor al tipo sin
// etiqueta no compila (`satisfies` en statuses.ts); quitarlo del mapa rompe este test.
const EXPECTED: Record<StatusDomain, string[]> = {
  'incident.status': ['OPEN', 'ESCALATED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  'incident.severity': ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  'incident.source': ['AI_ALERT', 'DRIVER', 'MANUAL'],
  'alert.status': ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'],
  'alert.severity': ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  'analysis.status': [
    'FRAUD_SUSPECTED', 'REVIEW_REQUIRED', 'RECAPTURE_REQUIRED', 'DEGRADED', 'FAILED', 'PROCESSING', 'PENDING', 'COMPLETED',
  ],
  'route.status': ['IN_PROGRESS', 'PLANNED', 'COMPLETED', 'CANCELLED'],
  'order.status': ['RECEIVED', 'PROCESSING', 'READY_FOR_DISPATCH', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
  'vehicle.status': ['OUT_OF_SERVICE', 'IN_MAINTENANCE', 'ON_ROUTE', 'OPERATIONAL'],
  'driver.status': ['UNAVAILABLE', 'ON_BREAK', 'ON_ROUTE', 'AVAILABLE'],
  'driver.account': ['PENDING_ACTIVATION', 'ACTIVE'],
  'maintenance.status': ['OPEN', 'SCHEDULED', 'IN_PROGRESS', 'AWAITING_PARTS', 'COMPLETED', 'CLOSED', 'CANCELLED'],
  'maintenance.priority': ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  'maintenance.type': ['PREVENTIVE', 'CORRECTIVE', 'PREDICTIVE'],
  'maintenance.part': ['REQUESTED', 'RECEIVED'],
  'maintenance.partLine': ['PLANNED', 'PENDING_STOCK', 'ISSUED', 'RETURNED', 'CANCELLED'],
  'maintenance.planDue': ['OVERDUE', 'DUE_SOON', 'OK', 'NO_BASELINE', 'NO_READING', 'IN_WORK_ORDER'],
  'maintenance.priceStatus': ['SIMULADO', 'PENDIENTE', 'VERIFICADO'],
  'maintenance.plan': ['ACTIVE', 'INACTIVE'],
  'report.run': ['PENDING', 'COMPLETED', 'FAILED'],
  'ticket.status': ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  'ticket.priority': ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
  'ticket.category': ['LOGIN', 'GPS', 'CAMERA', 'SYNCHRONIZATION', 'APPLICATION_ERROR', 'OTHER'],
};

test('cada dominio tiene exactamente los valores de su tipo, en su orden semántico (R2.1, R2.6)', () => {
  assert.deepEqual([...STATUS_DOMAINS].sort(), Object.keys(EXPECTED).sort());
  for (const domain of STATUS_DOMAINS) {
    assert.deepEqual(statusOrder(domain), EXPECTED[domain], domain);
    statusOrder(domain).forEach((value, index) => {
      const spec = statusSpec(domain, value);
      assert.equal(spec.order, index, `${domain}.${value}`);
      assert.ok(TONES.includes(spec.tone), `${domain}.${value}`);
      assert.ok(spec.label && !spec.label.startsWith('Desconocido'), `${domain}.${value}`);
      assert.notEqual(spec.label, value, `${domain}.${value} sale crudo`);
    });
  }
});

test('todos los estados de análisis del tipo en tiempo de ejecución tienen etiqueta (R2.1)', () => {
  for (const status of evidenceAnalysisStatuses) {
    assert.doesNotMatch(statusSpec('analysis.status', status).label, /^Desconocido/);
  }
});

test('la severidad tiene la misma etiqueta y el mismo tono en todos los dominios ([D2], R2.2, R3.7)', () => {
  const expected = {
    CRITICAL: ['Crítica', 'critical'],
    HIGH: ['Alta', 'warning'],
    MEDIUM: ['Media', 'info'],
    LOW: ['Baja', 'neutral'],
  };
  for (const domain of ['incident.severity', 'alert.severity', 'maintenance.priority', 'ticket.priority'] as const) {
    for (const [value, [label, tone]] of Object.entries(expected)) {
      const spec = statusSpec(domain, value);
      assert.deepEqual([spec.label, spec.tone], [label, tone], `${domain}.${value}`);
    }
  }
});

test('los estados terminales: cancelado y cerrado en neutral, nunca alarma; completado, entregado y resuelto en ok (R2.3)', () => {
  for (const domain of STATUS_DOMAINS) {
    for (const value of statusOrder(domain)) {
      const { tone } = statusSpec(domain, value);
      if (value === 'CANCELLED' || value === 'CLOSED') assert.equal(tone, 'neutral', `${domain}.${value}`);
      if (['COMPLETED', 'DELIVERED', 'RESOLVED'].includes(value)) assert.equal(tone, 'ok', `${domain}.${value}`);
    }
  }
  assert.equal(statusSpec('route.status', 'CANCELLED').label, 'Cancelada');
});

test('un valor desconocido sale "Desconocido (CÓDIGO)" en neutral y nunca revienta (R2.4)', () => {
  for (const domain of STATUS_DOMAINS) {
    const spec = statusSpec(domain, 'NEW_BACKEND_VALUE');
    assert.equal(spec.label, 'Desconocido (NEW_BACKEND_VALUE)');
    assert.equal(spec.tone, 'neutral');
    assert.ok(spec.order > statusOrder(domain).length);
  }
  // Valores legacy del tipo del frontend que fleet no emite.
  assert.equal(statusSpec('driver.status', 'ASSIGNED').label, 'Desconocido (ASSIGNED)');
  assert.equal(statusSpec('driver.status', 'OFFLINE').label, 'Desconocido (OFFLINE)');
  // Un nombre heredado de Object.prototype tampoco es un estado.
  assert.equal(statusSpec('report.run', 'toString').label, 'Desconocido (toString)');
});

test('null, undefined o vacío salen "Sin dato" en unavailable, al final del orden (R2.4)', () => {
  for (const value of [null, undefined, '', '   ']) {
    const spec = statusSpec('incident.status', value);
    assert.equal(spec.label, 'Sin dato');
    assert.equal(spec.tone, 'unavailable');
    assert.ok(spec.order > statusSpec('incident.status', 'UNKNOWN_X').order);
  }
});

test('textos del glosario: "En curso", "En preparación", género con el objeto y "En ruta" sin "Asignado" (R3.1, R3.8)', () => {
  assert.equal(statusSpec('incident.status', 'IN_PROGRESS').label, 'En curso');
  assert.equal(statusSpec('route.status', 'IN_PROGRESS').label, 'En curso');
  assert.equal(statusSpec('maintenance.status', 'IN_PROGRESS').label, 'En curso');
  assert.equal(statusSpec('ticket.status', 'IN_PROGRESS').label, 'En curso');
  assert.equal(statusSpec('order.status', 'PROCESSING').label, 'En preparación');
  assert.equal(statusSpec('incident.status', 'OPEN').label, 'Abierto');
  assert.equal(statusSpec('alert.status', 'OPEN').label, 'Abierta');
  assert.equal(statusSpec('maintenance.status', 'OPEN').label, 'Abierta');
  assert.equal(statusSpec('analysis.status', 'COMPLETED').label, 'Completado');
  assert.equal(statusSpec('analysis.status', 'FAILED').label, 'Fallido');
  assert.equal(statusSpec('incident.source', 'MANUAL').label, 'Gestor');
  assert.equal(statusSpec('vehicle.status', 'ON_ROUTE').label, 'En ruta');
  assert.equal(statusSpec('driver.status', 'ON_ROUTE').label, 'En ruta');
  for (const domain of STATUS_DOMAINS) {
    for (const value of statusOrder(domain)) {
      assert.notEqual(statusSpec(domain, value).label, 'Asignado');
    }
  }
});
