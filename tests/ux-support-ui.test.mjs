import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 12 (tarea 52): Soporte sobre las primitivas, sin cambiar sus flujos
// (crear, editar, cerrar y eliminar tickets).

const { TicketTable } = await vite.ssrLoadModule('/src/modules/support/components/TicketTable.tsx');
const { TicketTimeline } = await vite.ssrLoadModule('/src/modules/support/components/TicketTimeline.tsx');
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
