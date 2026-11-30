import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from './fixtures/maintenance.json' with { type: 'json' };
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';
import { vite } from './helpers/vite.mjs';

const { MaintenancePage } = await vite.ssrLoadModule('/src/features/maintenance/pages/MaintenancePage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { visibleAtWidth } = await vite.ssrLoadModule('/src/components/ui/data-table-layout.ts');

const FEATURE = 'src/features/maintenance';
const PAGE = `${FEATURE}/pages/MaintenancePage.tsx`;
const SCREEN_FILES = [
  PAGE,
  `${FEATURE}/model/workOrders.ts`,
  `${FEATURE}/components/MaintenancePlansView.tsx`,
  `${FEATURE}/components/MaintenancePlanDialog.tsx`,
  `${FEATURE}/components/WorkOrderDialog.tsx`,
  `${FEATURE}/components/WorkOrderDrawer.tsx`,
  `${FEATURE}/services/orderDialogPayloads.ts`,
  `${FEATURE}/services/ruleDrafts.ts`,
  `${FEATURE}/validations/maintenanceSchema.ts`,
  'src/lib/domain/statuses.ts',
];
const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const pathOf = (file) => new URL(`../${file}`, import.meta.url);
const read = (file) => readFileSync(pathOf(file), 'utf8');

function renderOrders() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(['maintenance-orders'], fixture.orders);
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/maintenance'] },
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(MaintenancePage)))));
  client.clear();
  return html;
}

test('Mantenimiento usa tokens y sus textos están en el grep de copy (R1.5, R3.5)', () => {
  for (const file of SCREEN_FILES) {
    assert.ok(MIGRATED_FILES.includes(file), file);
    assert.deepEqual(read(file).split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
  }
  assert.deepEqual(checkFiles(SCREEN_FILES), []);
});

test('Mantenimiento usa los KPI, badges y formato de moneda compartidos (R13.5)', () => {
  assert.ok(!existsSync(pathOf(`${FEATURE}/components/ChangeStatusDialog.tsx`)));
  assert.doesNotMatch(read(`${FEATURE}/components/index.ts`), /ChangeStatusDialog/);
  for (const file of SCREEN_FILES) {
    assert.doesNotMatch(read(file), /\bMetricCard\b|<Badge\b|(?:function|const) formatMoney\b/, file);
  }
});

test('los tres filtros select de OT tienen una etiqueta asociada (U28)', () => {
  const html = renderOrders();
  const filters = [...html.matchAll(/<select[^>]* id="(work-orders-[^"]+)"/g)].map(([, id]) => id);
  assert.deepEqual(filters, ['work-orders-status', 'work-orders-type', 'work-orders-priority']);
  for (const id of filters) assert.match(html, new RegExp(`<label for="${id}"[^>]*>[^<]+</label>`), id);
});

test('las columnas visibles caben a 1024, 1280, 1440 y 1920 px (R7.2, R7.3)', () => {
  const headers = [...renderOrders().matchAll(/<th[^>]*data-column="([^"]+)"[^>]*data-priority="(\d)"[^>]*><div aria-hidden="true" style="min-width:([\d.]+)rem">/g)];
  const columns = headers.map(([, id, priority, minWidth]) => ({ id, priority: Number(priority), minWidth: Number(minWidth) }));
  const essential = ['id', 'vehicle', 'type', 'priority', 'status'];
  const withCost = [...essential, 'cost'];
  const expected = {
    1024: essential,
    1280: withCost,
    1440: withCost,
    1920: [...withCost, 'technician', 'reason', 'odometer'],
  };
  assert.ok(columns.every(({ minWidth }) => minWidth > 0));
  for (const [viewport, ids] of Object.entries(expected)) {
    const rem = 16;
    // Menú de 16rem, padding lg:p-8 a ambos lados, borde lateral, scroll vertical y borde de tabla.
    const container = Number(viewport) - 20 * rem - 1 - 17 - 2;
    const visible = columns.filter(({ priority }) => visibleAtWidth(priority, container / rem));
    assert.deepEqual(visible.map(({ id }) => id), ids, `${viewport} px`);
    const needed = visible.reduce((sum, { minWidth }) => sum + (minWidth + 1.5) * rem, 17);
    assert.ok(needed <= container, `${viewport} px: ${needed} px de columnas en ${container} px`);
  }
});
