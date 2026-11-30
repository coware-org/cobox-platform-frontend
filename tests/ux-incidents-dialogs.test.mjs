import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 6, tarea 33 (U13): el responsable se elige por su nombre, no tecleando su ID.

const { AssignResponsibleDialog } = await vite.ssrLoadModule('/src/features/incidents/components/AssignResponsibleDialog.tsx');
const { CreateIncidentDialog } = await vite.ssrLoadModule('/src/features/incidents/components/CreateIncidentDialog.tsx');
const { UpdateIncidentStatusDialog } = await vite.ssrLoadModule('/src/features/incidents/components/UpdateIncidentStatusDialog.tsx');
const { responsibleUserId } = await vite.ssrLoadModule('/src/features/incidents/components/responsible.ts');

const USERS = [
  { id: '5', auth0Subject: 'auth0|lucia', email: 'lucia.paredes@cobox.test', firstName: 'Lucía', lastName: 'Paredes' },
  { id: '6', auth0Subject: 'auth0|marco', email: 'marco.diaz@cobox.test', firstName: 'Marco', lastName: 'Díaz' },
];

function render(element) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(['users', 'directory'], USERS);
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(QueryClientProvider, { client }, element)));
  client.clear();
  return html;
}

const noop = () => {};

test('asignar responsable: combobox de usuarios con su etiqueta, sin pedir un ID numérico', () => {
  const html = render(createElement(AssignResponsibleDialog, { open: true, isSubmitting: false, currentResponsibleId: 5, onClose: noop, onSubmit: noop }));
  assert.match(html, /role="combobox"/);
  const id = html.match(/<label for="([^"]+)"[^>]*>Nuevo responsable/)?.[1];
  assert.ok(id, 'la etiqueta apunta a un control');
  assert.match(html, new RegExp(`<input[^>]*id="${id}"[^>]*role="combobox"`));
  assert.match(html, /Responsable actual: <span class="font-semibold"><span[^>]*>Lucía Paredes<\/span>/);
  assert.match(html, /Busca a la persona por su nombre o su correo/);
  assert.doesNotMatch(html, /type="number"|ID del Usuario|ID numérico|ID \d/);
});

test('asignar responsable sin responsable previo dice "Sin responsable"', () => {
  const html = render(createElement(AssignResponsibleDialog, { open: true, isSubmitting: false, onClose: noop, onSubmit: noop }));
  assert.match(html, /Responsable actual: <span class="text-text-muted">Sin responsable<\/span>/);
});

test('reportar incidente: el responsable también se elige por su nombre, y el texto dice "incidente"', () => {
  const html = render(createElement(CreateIncidentDialog, { open: true, isSubmitting: false, onClose: noop, onSubmit: noop }));
  assert.match(html, /Reportar incidente/);
  assert.match(html, /role="combobox"/);
  assert.doesNotMatch(html, /type="number"|\(ID\)|[Ii]ncidencia|Equipment Failure/);
  for (const label of ['Crítica', 'Alta', 'Media', 'Baja']) assert.match(html, new RegExp(`>${label}</option>`));
});

test('el responsable elegido se envía como el número que espera incident-service', () => {
  assert.deepEqual(responsibleUserId('5'), { ok: true, id: 5 });
  assert.equal(responsibleUserId(null).ok, false);
  assert.equal(responsibleUserId('  ').ok, false);
  assert.equal(responsibleUserId('auth0|x').ok, false, 'un id que no es numérico no se envía');
  assert.equal(responsibleUserId('0').ok, false);
});

test('cambiar estado: el estado actual con su badge y solo las transiciones válidas, en el glosario', () => {
  const html = render(createElement(UpdateIncidentStatusDialog, { open: true, isSubmitting: false, currentStatus: 'OPEN', onClose: noop, onSubmit: noop }));
  assert.match(html, /Cambiar estado del incidente/);
  assert.match(html, /data-status="OPEN"/);
  assert.deepEqual([...html.matchAll(/<option value="([A-Z_]+)">([^<]+)</g)].map((match) => `${match[1]}:${match[2]}`), [
    'IN_PROGRESS:En curso', 'ESCALATED:Escalado', 'CLOSED:Cerrado',
  ]);
  assert.doesNotMatch(html, /[Ii]ncidencia|En Progreso|Actualizar Estado|bg-blue/);
});

test('cambiar estado de un incidente cerrado: lo dice y no ofrece transiciones', () => {
  const html = render(createElement(UpdateIncidentStatusDialog, { open: true, isSubmitting: false, currentStatus: 'CLOSED', onClose: noop, onSubmit: noop }));
  assert.match(html, /su estado ya no puede cambiar/);
  assert.doesNotMatch(html, /<select/);
});
