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
const { KpiGrid } = await vite.ssrLoadModule('/src/features/reports/components/KpiGrid.tsx');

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

test('los KPI del reporte usan KpiCard: un dato nulo es "No disponible", nunca 0', () => {
  const kpis = [
    { key: 'orders_created', label: 'Pedidos creados', unit: 'count', value: 12, direction: 'neutral',
      delta: { absolute: 3, relative: 33.33, points: false } },
    { key: 'delivery_on_time_rate_pct', label: 'Entregas a tiempo', unit: 'pct', value: 80, direction: 'higher',
      delta: { absolute: -5, relative: null, points: true } },
    { key: 'open_incidents_at_cutoff', label: 'Incidentes abiertos al corte', unit: 'count', value: 2, direction: 'lower',
      delta: null, hint: 'Incidentes abiertos al cierre del domingo.' },
    { key: 'orders_cancelled', label: 'Pedidos cancelados', unit: 'count', value: null, direction: 'lower', delta: null },
  ];
  const html = renderToStaticMarkup(createElement(KpiGrid, { kpis, previousLabel: 'semana anterior' }));
  assert.equal([...html.matchAll(/data-kpi="/g)].length, 4);
  assert.match(html, /data-kpi="orders_created" data-state="value" data-value="12"/);
  assert.match(html, /\+3 \(\+33\.33 %\) vs semana anterior/);
  assert.match(html, /-5\.00 pp vs semana anterior/);
  assert.match(html, /data-kpi="orders_cancelled" data-state="not_measured"/);
  assert.match(html, /No disponible/);
  assert.match(html, /El reporte no tiene este dato\./);
  assert.match(html, /Sin dato de semana anterior/);
  // La ayuda se lee también en el PDF, donde no hay `title` que pasar con el ratón.
  assert.match(html, /Incidentes abiertos al cierre del domingo\./);
  assert.doesNotMatch(html, />0</);
  assert.match(html, /auto-fit/);
});

test('un run fallido explica el motivo sin la jerga de report-service', () => {
  const failureReason = 'gold se construyo antes del cierre del periodo; el reporte se podra generar tras la siguiente corrida diaria de analytics.';
  const html = routed(createElement(ReportRunsTable, { runs: [run(11, 'FAILED', { failureReason })] }));
  assert.match(html, /todavía no están consolidados/);
  assert.doesNotMatch(html, /gold|analytics/i);
});
