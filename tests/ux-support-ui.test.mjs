import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 12 (tarea 52): Soporte sobre las primitivas, sin cambiar sus flujos
// (crear, editar, cerrar y eliminar tickets).

const { TicketTable } = await vite.ssrLoadModule('/src/modules/support/components/TicketTable.tsx');
const { TicketTimeline } = await vite.ssrLoadModule('/src/modules/support/components/TicketTimeline.tsx');
const { SupportPage } = await vite.ssrLoadModule('/src/modules/support/pages/SupportPage.tsx');
const { TicketDetailPage } = await vite.ssrLoadModule('/src/modules/support/pages/TicketDetailPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { statusOptions, priorityOptions, categoryOptions } = await vite.ssrLoadModule('/src/modules/support/constants.ts');

const ticket = (id, extra = {}) => ({
  id: String(id), title: `Ticket ${id}`, description: 'No sincroniza', category: 'CAMERA', priority: 'CRITICAL',
  status: 'IN_PROGRESS', userId: 'u1', assignedTo: null, createdAt: '2026-11-28T09:33:00Z',
  updatedAt: '2026-11-28T09:33:00Z', ...extra,
});
const noop = () => {};

test('los badges de ticket salen del mapa único de estados', () => {
  const html = renderToStaticMarkup(createElement(TicketTable, {
    tickets: [ticket(1), ticket(2, { status: 'ARCHIVED', priority: 'URGENT', category: 'PRINTER' })],
    users: [], onView: noop, onEdit: noop, onDelete: noop,
  }));
  assert.match(html, /data-status="IN_PROGRESS" data-tone="info"[^>]*>.*?En curso/);
  assert.match(html, /data-status="CRITICAL" data-tone="critical"[^>]*>.*?Crítica/);
  assert.match(html, /data-status="CAMERA" data-tone="neutral"[^>]*>.*?Cámara/);
  for (const code of ['ARCHIVED', 'URGENT', 'PRINTER']) assert.match(html, new RegExp(`Desconocido \\(${code}\\)`));
  assert.doesNotMatch(html, /En Proceso/);
  // La tabla mide ~56 rem: con el menú, solo cabe desde 1280 px; antes, las tarjetas.
  assert.match(html, /hidden overflow-x-auto[^"]* xl:block/);
  assert.match(html, /grid gap-3 xl:hidden/);
});

test('las opciones de los formularios usan las mismas etiquetas', () => {
  assert.deepEqual(statusOptions.map((option) => option.label), ['Abierto', 'En curso', 'Resuelto', 'Cerrado']);
  assert.deepEqual(priorityOptions.map((option) => option.value), ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
  assert.ok(categoryOptions.every((option) => option.label !== option.value));
});

test('el avance del ticket no muestra el código crudo del estado', () => {
  const html = renderToStaticMarkup(createElement(TicketTimeline, { status: 'RESOLVED' }));
  assert.match(html, /aria-current="step"[^>]*>[\s\S]*?Resuelto/);
  assert.doesNotMatch(html, />(OPEN|IN_PROGRESS|RESOLVED|CLOSED)</);
});

async function render(page, state, path = '/support') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  client.setQueryData(['support-users'], []);
  const key = path === '/support' ? ['tickets'] : ['tickets', path.split('/').pop()];
  if (state === 'offline') onlineManager.setOnline(false);
  if (state === 503) {
    const error = Object.assign(new Error('Service Unavailable'), { isAxiosError: true, response: { status: 503, data: {} } });
    await client.prefetchQuery({ queryKey: key, queryFn: () => Promise.reject(error) });
  }
  if (state && typeof state === 'object') client.setQueryData(key, state);
  try {
    return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } },
          createElement(Routes, null,
            createElement(Route, { path: '/support', element: createElement(SupportPage) }),
            createElement(Route, { path: '/support/:id', element: createElement(TicketDetailPage) }))))));
  } finally {
    onlineManager.setOnline(true);
    client.clear();
  }
}

for (const state of ['offline', 503]) {
  test(`Soporte (${state}): los KPI no muestran ceros ni la lista dice que no hay tickets`, async () => {
    const html = await render(SupportPage, state);
    assert.equal([...html.matchAll(/data-state="not_measured"/g)].length, 4);
    assert.doesNotMatch(html, />0<|No existen tickets|Todav[ií]a no hay tickets|tickets encontrados/);
    assert.doesNotMatch(html, /VITE_|microservicio/);
    assert.match(html, /Reintentar/);
  });
}

test('Soporte con datos: KPI medidos, fechas de lib/format y el botón con el primario de marca', async () => {
  const html = await render(SupportPage, [ticket(1), ticket(2, { status: 'OPEN', priority: 'LOW' })]);
  assert.match(html, /<h1[^>]*>Soporte técnico<\/h1>/);
  assert.match(html, /data-kpi="total" data-state="value" data-value="2"/);
  assert.match(html, /data-kpi="open" data-state="value" data-value="1"/);
  assert.match(html, /data-kpi="critical" data-state="value" data-value="1"/);
  assert.match(html, /28 nov 2026, 04:33/);
  assert.match(html, />2<\/span> tickets encontrados/);
  assert.doesNotMatch(html, /#16A34A|#15803D/i);
  assert.match(await render(SupportPage, []), /Todavía no hay tickets/);
});

test('Detalle de ticket: sin red no inventa un error del servicio; con datos usa las primitivas', async () => {
  const offline = await render(TicketDetailPage, 'offline', '/support/1');
  assert.match(offline, /Sin conexión/);
  assert.doesNotMatch(offline, /microservicio/);
  const html = await render(TicketDetailPage, ticket(1), '/support/1');
  assert.match(html, /<h1[^>]*>Ticket 1<\/h1>/);
  assert.match(html, /<dt[^>]*>Fecha de creación<\/dt><dd[^>]*>28 nov 2026, 04:33<\/dd>/);
  assert.match(html, /Cerrar ticket/);
});
