import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 12 (tarea 51): Reportes sobre las primitivas, sin cambiar su comportamiento
// (specs report-snapshots-web, report-pdf-web y report-ai-web).

const { ReportRunsTable } = await vite.ssrLoadModule('/src/features/reports/components/ReportRunsTable.tsx');
const { ReportHeader } = await vite.ssrLoadModule('/src/features/reports/components/ReportHeader.tsx');

const run = (id, status, extra = {}) => ({
  id: String(id), template: 'WEEKLY_OPERATIONS', title: 'Operación semanal', periodStart: '2026-11-16',
  periodEnd: '2026-11-23', trigger: 'ON_DEMAND', status, requestedAt: '2026-11-30T12:00:00Z',
  completedAt: status === 'PENDING' ? null : '2026-11-30T12:00:02Z', dataBuiltAt: null, dataStaleWarning: false,
  valueCount: null, supersedesRunId: null, failureReason: null, ...extra,
});

const routed = (element) => renderToStaticMarkup(createElement(MemoryRouter, null, element));

test('un estado de run desconocido no rompe la lista ni la cabecera', () => {
  const runs = [run(1, 'COMPLETED'), run(2, 'PENDING'), run(3, 'FAILED'), run(4, 'ARCHIVED')];
  const html = routed(createElement(ReportRunsTable, { runs }));
  assert.match(html, /data-status="COMPLETED"[^>]*>.*?Listo/);
  assert.match(html, /data-status="PENDING"[^>]*>.*?En preparación/);
  assert.match(html, /data-status="FAILED"[^>]*>.*?Fallido/);
  assert.match(html, /Desconocido \(ARCHIVED\)/);

  const header = routed(createElement(ReportHeader, { run: run(4, 'ARCHIVED'), version: { isCurrent: true, newerRunId: null } }));
  assert.match(header, /Desconocido \(ARCHIVED\)/);
});
