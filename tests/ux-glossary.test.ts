import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  INCIDENT_TYPE_LABELS,
  TERMS,
  VISION_LABELS,
  incidentTypeLabel,
  maintenanceTypeLabel,
  visionLabel,
} from '../src/lib/domain/glossary.ts';
import * as smartvision from '../src/utils/smartvisionLabels.ts';

test('un término por concepto: incidente, orden, OT y plan de mantenimiento (R3.1, 05 §5.1)', () => {
  assert.equal(TERMS.incident.one, 'Incidente');
  assert.equal(TERMS.incident.many, 'Incidentes');
  assert.equal(TERMS.order.one, 'Orden');
  assert.equal(TERMS.order.many, 'Órdenes');
  assert.equal(TERMS.workOrder.one, 'Orden de trabajo');
  assert.equal(TERMS.workOrder.short, 'OT');
  assert.equal(TERMS.maintenancePlan.one, 'Plan de mantenimiento');
  assert.equal(TERMS.responsible.none, 'Sin responsable');
  const all = JSON.stringify(TERMS);
  assert.doesNotMatch(all, /Incidencia|Pedido|Programaci/);
});

test('los tipos de incidente de la app se traducen, en mayúsculas o en minúsculas (R3.2)', () => {
  const expected = {
    ACCIDENT: 'Accidente',
    DELAY: 'Retraso',
    DAMAGE: 'Daño',
    LOSS: 'Pérdida',
    THEFT: 'Robo',
    TRAFFIC: 'Tráfico',
    WEATHER: 'Clima',
    MECHANICAL: 'Falla mecánica',
    OTHER: 'Otro',
  };
  for (const [code, label] of Object.entries(expected)) {
    assert.equal(incidentTypeLabel(code), label);
    assert.equal(INCIDENT_TYPE_LABELS[code], label);
  }
  // La app (incident_type.dart) envía también los valores en minúsculas.
  assert.equal(incidentTypeLabel('mechanical_failure'), 'Falla mecánica');
  assert.equal(incidentTypeLabel('weather'), 'Clima');
});

test('los tipos de SmartVision llevan su prefijo y el texto libre se respeta', () => {
  assert.equal(
    incidentTypeLabel('SMARTVISION_EVIDENCE_RECAPTURE_REQUIRED'),
    'SmartVision: La foto es borrosa, oscura o ilegible',
  );
  assert.equal(incidentTypeLabel('SMARTVISION_NEW_RULE'), 'SmartVision: New Rule');
  assert.equal(incidentTypeLabel('Choque leve en la avenida'), 'Choque leve en la avenida');
  assert.equal(incidentTypeLabel(null), '—');
  assert.equal(incidentTypeLabel('  '), '—');
});

test('incidentTypeLabel de smartvisionLabels delega en el glosario (R3.2)', () => {
  for (const value of ['ACCIDENT', 'theft', 'SMARTVISION_TELEMETRY_MISSING', 'Texto libre', null]) {
    assert.equal(smartvision.incidentTypeLabel(value), incidentTypeLabel(value));
  }
  assert.equal(smartvision.alertTypeLabel('TELEMETRY_MISSING'), 'Sin datos de recorrido de la ruta: validación incompleta');
  assert.equal(smartvision.humanizeCode('NEW_BACKEND_RULE'), 'New Backend Rule');
});

test('los tipos de OT se traducen en masculino (el mantenimiento)', () => {
  assert.equal(maintenanceTypeLabel('PREVENTIVE'), 'Preventivo');
  assert.equal(maintenanceTypeLabel('CORRECTIVE'), 'Correctivo');
  assert.equal(maintenanceTypeLabel('PREDICTIVE'), 'Predictivo');
  assert.equal(maintenanceTypeLabel('SOMETHING'), 'Desconocido (SOMETHING)');
});

test('las etiquetas de Rekognition: lista cerrada y, fuera de ella, "Etiqueta: X" (R3.2)', () => {
  assert.ok(Object.keys(VISION_LABELS).length >= 40);
  // Las del seed de dev (scripts/seed/dev/seed.sql del backend) están todas.
  for (const name of [
    'Box', 'Door', 'Package', 'Person', 'Document', 'Cardboard', 'Sack', 'Floor', 'Bag', 'Appliance',
    'Warehouse', 'Wall', 'Refrigerator', 'Plant', 'Pallet', 'Hand', 'Garden', 'Flower', 'Cooler',
    'Container', 'Bottle', 'Blur', 'Beverage', 'Animal', 'Car', 'Road', 'Flood',
  ]) {
    assert.ok(VISION_LABELS[name], name);
  }
  assert.equal(visionLabel('Package'), 'Paquete');
  assert.equal(visionLabel('Box'), 'Caja');
  assert.equal(visionLabel('Car'), 'Auto');
  assert.equal(visionLabel('Road'), 'Pista');
  assert.equal(visionLabel('Flood'), 'Inundación');
  assert.equal(visionLabel('Spaceship'), 'Etiqueta: Spaceship');
  assert.equal(visionLabel(''), '—');
});
