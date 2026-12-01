import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axeBlockingViolations } from './helpers/axe.mjs';
import { renderPage as dashboard } from './helpers/pages/dashboard.mjs';
import { renderPage as drivers } from './helpers/pages/drivers.mjs';
import { renderPage as evidence } from './helpers/pages/evidence.mjs';
import { renderPage as incidents } from './helpers/pages/incidents.mjs';
import { renderPage as maintenance } from './helpers/pages/maintenance.mjs';
import { renderPage as orders } from './helpers/pages/orders.mjs';
import { renderPage as routes } from './helpers/pages/routes.mjs';
import { renderPage as smartvision } from './helpers/pages/smartvision.mjs';
import { renderPage as vehicles } from './helpers/pages/vehicles.mjs';

// ux-foundations PR 13 (tarea 58, R14.1, [D1]): axe sobre el HTML de SSR de todos los fixtures de
// pantalla, con datos, con el detalle abierto, sin red y con un 503. Falla con una infracción
// `critical` o `serious`. En Chrome se repite al cierre, con estilos y sobre el preview.

const ALERT = 'a0000000-0000-4000-8000-000000000001';
const INCIDENT = '10000000-0000-4000-8000-000000000001';
const EVIDENCE = 'e0000000-0000-4000-8000-000000000001';

/** Pantalla → estado → cómo se pinta. */
const SCREENS = {
  'Alertas IA': {
    datos: () => smartvision('/smartvision', 200),
    detalle: () => smartvision(`/smartvision?alertId=${ALERT}`, 200),
    'sin red': () => smartvision('/smartvision', 'offline'),
    'con 503': () => smartvision('/smartvision', 503),
  },
  Evidencias: {
    datos: () => evidence('/evidence-analyses', 200),
    detalle: () => evidence(`/evidence-analyses?evidenceId=${EVIDENCE}`, 200),
    'sin red': () => evidence('/evidence-analyses', 'offline'),
    'con 503': () => evidence('/evidence-analyses', 503),
  },
  Incidentes: {
    datos: () => incidents('/incidents', 200),
    detalle: () => incidents(`/incidents?incidentId=${INCIDENT}`, 200),
    'sin red': () => incidents('/incidents', 'offline'),
    'con 503': () => incidents('/incidents', 503),
  },
  Mantenimiento: {
    datos: () => maintenance('/maintenance', 200),
    detalle: () => maintenance('/maintenance?maintenanceOrderId=1', 200),
    planes: () => maintenance('/maintenance?tab=plans&planStatus=due', 200),
    'sin red': () => maintenance('/maintenance', 'offline'),
    'con 503': () => maintenance('/maintenance', 503),
  },
  Vehículos: {
    datos: () => vehicles(),
    detalle: () => vehicles('?vehicleId=10'),
    'sin red': () => vehicles('', 'offline'),
    'con 503': () => vehicles('', 503),
  },
  Conductores: {
    datos: () => drivers(),
    detalle: () => drivers('?driverId=9'),
    'sin red': () => drivers('', 'offline'),
    'con 503': () => drivers('', 503),
  },
  Órdenes: {
    datos: () => orders(),
    detalle: () => orders('?orderId=61'),
    'sin red': () => orders('', 'offline'),
    'con 503': () => orders('', 503),
  },
  Rutas: {
    datos: () => routes(),
    detalle: () => routes('?routeId=4'),
    'sin red': () => routes('', 'offline'),
    'con 503': () => routes('', 503),
  },
  Dashboard: {
    datos: () => dashboard(),
    detalle: () => dashboard('?routeId=4&vehicleId=10'),
    'sin red': () => dashboard('', 'offline'),
    'con 503': () => dashboard('', 503),
  },
};

for (const [screen, states] of Object.entries(SCREENS)) {
  test(`axe: ${screen} sin infracciones critical ni serious`, async () => {
    for (const [state, render] of Object.entries(states)) {
      const html = await render();
      assert.ok(html.length > 200, `${screen} (${state}) no pintó nada`);
      assert.deepEqual(await axeBlockingViolations(html), [], `${screen} (${state})`);
    }
  });
}

test('axe: el arnés detecta lo que la auditoría encontró (select-name, dl inválido)', async () => {
  const broken = '<select><option>Todos</option></select><dl><p>Origen</p><dd>Alerta</dd></dl>';
  const rules = new Set((await axeBlockingViolations(broken)).map((line) => line.split(' ')[0]));
  assert.ok(rules.has('select-name'), [...rules].join(', '));
  assert.ok(rules.has('definition-list'), [...rules].join(', '));
});
