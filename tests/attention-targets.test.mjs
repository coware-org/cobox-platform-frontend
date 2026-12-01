import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import incidentsFixture from './fixtures/incidents.json' with { type: 'json' };
import maintenanceFixture from './fixtures/maintenance.json' with { type: 'json' };
import planFixture from './fixtures/vehicle-plans.json' with { type: 'json' };
import routesFixture from './fixtures/attention-routes.json' with { type: 'json' };
import inbox from './fixtures/smartvision-inbox.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

// attention-dashboard W2, tarea 30 (R9): la URL exacta de cada KPI, sin enlace si su pantalla no
// está lista, y cada destino, abierto con su fixture, muestra tantas filas como cuenta el KPI.

const { ATTENTION_KPI_IDS, ATTENTION_TARGETS, ATTENTION_TARGETS_READY, attentionHref } = await vite.ssrLoadModule(
  '/src/features/dashboard/model/targets.ts',
);
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { IncidentsPage } = await vite.ssrLoadModule('/src/features/incidents/pages/IncidentsPage.tsx');
const { MaintenancePage } = await vite.ssrLoadModule('/src/features/maintenance/pages/MaintenancePage.tsx');
const { RoutesPage } = await vite.ssrLoadModule('/src/features/routes/pages/RoutesPage.tsx');
const { SmartVisionPage } = await vite.ssrLoadModule('/src/features/smartvision/pages/SmartVisionPage.tsx');
const { toIncident } = await vite.ssrLoadModule('/src/features/incidents/services/incidentMappers.ts');
const { toRoute } = await vite.ssrLoadModule('/src/features/routes/services/routesService.ts');
const { toVehicle } = await vite.ssrLoadModule('/src/features/vehicles/services/vehicleMapper.ts');
const { fleetApi } = await vite.ssrLoadModule('/src/services/api.ts');
const { alertsService } = await vite.ssrLoadModule('/src/features/alerts/services/alertsService.ts');
const { alertsKeys } = await vite.ssrLoadModule('/src/features/alerts/hooks/useAlerts.ts');

const URLS = {
  K1: '/routes?status=PLANNED,IN_PROGRESS&assignment=missing&departure=next2h&sort=scheduledStart:asc',
  K2: '/incidents?status=OPEN,IN_PROGRESS,ESCALATED&severity=CRITICAL,HIGH&sort=reportedAt:asc',
  K9: '/routes?status=PLANNED,IN_PROGRESS&conflict=vehicleUnavailable&sort=scheduledStart:asc',
  K8: '/routes?status=IN_PROGRESS&late=true&sort=estimatedEnd:asc',
  K4: '/maintenance?tab=plans&planStatus=due',
  K3: '/incidents?status=OPEN,IN_PROGRESS,ESCALATED&responsible=none&sort=severity:desc,reportedAt:asc',
  K5: '/maintenance?status=OPEN,SCHEDULED,IN_PROGRESS&priority=CRITICAL,HIGH&sort=priority:desc,createdAt:asc',
  K6: '/smartvision?status=OPEN&sort=severity:desc,createdAt:asc',
};

test('la URL de cada KPI es la de la tabla de destinos del Design, en el orden fijo', () => {
  assert.deepEqual([...ATTENTION_KPI_IDS], ['K1', 'K2', 'K9', 'K8', 'K4', 'K3', 'K5', 'K6']);
  for (const id of ATTENTION_KPI_IDS) {
    assert.equal(ATTENTION_TARGETS[id]?.href ?? null, URLS[id], id);
    assert.equal(attentionHref(id), URLS[id] ?? undefined, id);
  }
});

test('un destino que aún no lee sus filtros se pinta sin href, nunca a la lista sin filtrar', () => {
  const ready = new Set(['incidents', 'smartvision']);
  for (const id of ['K1', 'K8', 'K9', 'K4', 'K5']) assert.equal(attentionHref(id, ready), undefined, id);
  assert.equal(attentionHref('K2', ready), URLS.K2);
  assert.equal(attentionHref('K6', ready), URLS.K6);
  assert.equal(attentionHref('K2', new Set()), undefined);
});

test('las cuatro pantallas de destino ya leen sus filtros', () => {
  assert.deepEqual([...ATTENTION_TARGETS_READY].sort(), ['incidents', 'maintenance', 'routes', 'smartvision']);
  for (const id of ATTENTION_KPI_IDS) {
    const target = ATTENTION_TARGETS[id];
    if (target) assert.equal(target.href.split('?')[0], `/${target.screen}`, id);
  }
});

// --- Filtro aplicado al fixture = total ---

const AS_OF = '2026-11-30T16:00:00Z';
const ACTIVE_INCIDENT = ['OPEN', 'IN_PROGRESS', 'ESCALATED'];

/** Los totales con la fórmula SQL del Design (o, en rutas, lo que fleet devuelve para su fixture). */
const TOTALS = {
  K1: routesFixture.expected[AS_OF].K1.length,
  K8: routesFixture.expected[AS_OF].K8.length,
  K9: routesFixture.expected[AS_OF].K9.length,
  K2: incidentsFixture.incidents.filter((i) => ACTIVE_INCIDENT.includes(i.status) && ['CRITICAL', 'HIGH'].includes(i.severity)).length,
  K3: incidentsFixture.incidents.filter((i) => ACTIVE_INCIDENT.includes(i.status) && i.responsibleUserId == null).length,
  K4: 3,
  K5: maintenanceFixture.orders.filter((o) => ['OPEN', 'SCHEDULED', 'IN_PROGRESS'].includes(o.status) && ['CRITICAL', 'HIGH'].includes(o.priority)).length,
  K6: inbox.alerts.filter((item) => item.alert.status === 'OPEN').length,
};

const PAGES = { routes: RoutesPage, incidents: IncidentsPage, maintenance: MaintenancePage, smartvision: SmartVisionPage };

async function seed(client, screen) {
  const updatedAt = Date.parse(AS_OF);
  if (screen === 'routes') {
    client.setQueryData(['routes', 'fleet'], routesFixture.routes.map(toRoute), { updatedAt });
    client.setQueryData(['vehicles', 'fleet'], routesFixture.vehicles.map(toVehicle), { updatedAt });
    for (const key of [['orders'], ['drivers'], ['users', 'directory']]) client.setQueryData(key, [], { updatedAt });
  } else if (screen === 'incidents') {
    client.setQueryData(['incidents'], incidentsFixture.incidents.map(toIncident));
  } else if (screen === 'maintenance') {
    client.setQueryData(['maintenance-orders'], maintenanceFixture.orders);
    for (const status of ['OVERDUE', 'DUE_SOON']) {
      client.setQueryData(['maintenance-vehicle-plans', status], {
        pages: [{ items: planFixture.filter((plan) => plan.dueStatus === status), nextCursor: null }],
        pageParams: [undefined],
      });
    }
  } else {
    // El BFF filtra por `?status=`, como `GET /api/v1/desktop/smartvision/alerts`.
    const previous = fleetApi.defaults.adapter;
    fleetApi.defaults.adapter = async (config) => {
      const wanted = config.params?.status;
      const alerts = inbox.alerts.filter((item) => !wanted || item.alert.status === wanted);
      return { config, status: 200, statusText: 'OK', headers: {}, data: { ...inbox, alerts } };
    };
    try {
      for (const status of [undefined, 'OPEN', 'ACKNOWLEDGED', 'RESOLVED']) {
        await client.prefetchQuery({ queryKey: alertsKeys.list(status), queryFn: () => alertsService.getAlerts(status) });
      }
    } finally {
      fleetApi.defaults.adapter = previous;
    }
  }
}

async function rowsAt(id) {
  const { screen, href } = ATTENTION_TARGETS[id];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  await seed(client, screen);
  try {
    const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [href] },
      createElement(ToastContext.Provider, { value: { toast: () => {} } },
        createElement(QueryClientProvider, { client }, createElement(PAGES[screen])))));
    return [...html.matchAll(screen === 'routes' ? /data-route-id="/g : /<tr[^>]*data-row-id="/g)].length;
  } finally {
    client.clear();
  }
}

for (const id of Object.keys(TOTALS)) {
  test(`${id}: su destino con el fixture muestra ${TOTALS[id]} filas, lo que cuenta el KPI`, async () => {
    assert.ok(TOTALS[id] > 0, 'el fixture tiene casos');
    assert.equal(await rowsAt(id), TOTALS[id]);
  });
}
