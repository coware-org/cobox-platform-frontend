import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import inbox from './fixtures/smartvision-inbox.json' with { type: 'json' };
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 4, tarea 27 (R13.4): cierre de la pantalla de Alertas IA. Grep de hex y paleta
// cruda (R1.5), grep de copy (R3.5) y el ancho de la tabla a 1024, 1280 y 1440 px (R7.3, U08).
// axe va aparte, en Chrome: jsdom y axe-core no son dependencias ([D1], PR 13). Medido en Chrome con
// la página montada sobre este fixture (20 filas con textos largos): `main` y el documento sin scroll
// horizontal a 1024, 1250, 1280, 1440 y 1920 px, y Lighthouse Accesibilidad 100 con y sin el panel.

const { SmartVisionPage } = await vite.ssrLoadModule('/src/features/smartvision/pages/SmartVisionPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { mapAlerts } = await vite.ssrLoadModule('/src/features/alerts/services/alertMappers.ts');
const { PRIORITY_HIDDEN_BELOW_REM } = await vite.ssrLoadModule('/src/components/ui/data-table-layout.ts');

/** Lo que pinta la pantalla: la página, su modelo, el panel de detalle y lo que este monta. */
const SCREEN_FILES = [
  'src/features/smartvision/pages/SmartVisionPage.tsx',
  'src/features/smartvision/components/CategoryProgress.tsx',
  'src/features/smartvision/model/inbox.ts',
  'src/features/alerts/components/AlertDetailDrawer.tsx',
  'src/features/alerts/components/ActedBy.tsx',
  'src/features/alerts/services/alertDetailState.ts',
  'src/features/evidence-analyses/components/AiAnalysisCard.tsx',
  'src/features/evidence-analyses/components/EvidenceAnalysisDetail.tsx',
  'src/features/evidence-analyses/components/EvidencePhoto.tsx',
];
const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;

test('la pantalla no usa hex ni paleta cruda: solo tokens (R1.5)', () => {
  for (const file of SCREEN_FILES) {
    const lines = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n').filter((line) => RAW_PALETTE.test(line));
    assert.deepEqual(lines, [], file);
  }
});

test('los archivos de la pantalla están en el grep de copy y no les falta ninguna tilde (R3.5)', () => {
  for (const file of SCREEN_FILES) assert.ok(MIGRATED_FILES.includes(file), file);
  assert.deepEqual(checkFiles(SCREEN_FILES), []);
});

test('lo que se borra no vuelve: ni StatsCard, ni los badges de alerta, ni el skeleton de refetch', () => {
  const page = readFileSync(new URL('../src/features/smartvision/pages/SmartVisionPage.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /StatsCard|AlertSeverityBadge|AlertStatusBadge|useReactTable|TablePagination|framer-motion/);
  const drawer = readFileSync(new URL('../src/features/alerts/components/AlertDetailDrawer.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(drawer, /@\/components\/common|\{ DetailDrawer|IncidentStatusBadge|IncidentSeverityBadge/);
});

// --- Responsive: la tabla cabe sin scroll horizontal a 1024, 1280 y 1440 px de ventana ---

const REM = 16;
const SIDEBAR = 16 * REM; // la columna de 16rem de DashboardLayout
const MAIN_PADDING = 2 * 2 * REM; // `lg:p-8` de DashboardLayout
const SCROLLBAR = 17; // el de `main`
const SIDEBAR_BORDER = 1;
const TABLE_BORDER = 2;
const TABLE_SCROLLBAR = 17; // el de la tabla: su cabecera fija desplaza dentro de `max-h-[70vh]`
const CELL_PADDING = 1.5 * REM; // `px-3` de la densidad compacta

function renderWithData() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const all = mapAlerts(inbox);
  client.setQueryData(['alerts', 'all'], all);
  client.setQueryData(['alerts', 'OPEN'], { ...all, alerts: all.alerts.filter((alert) => alert.status === 'OPEN') });
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/smartvision'] },
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(SmartVisionPage)))));
  client.clear();
  return html;
}

function columnsOf(html) {
  return [...html.matchAll(/<th[^>]*data-column="([^"]+)"[^>]*data-priority="(\d)"[^>]*>(?:<div aria-hidden="true" style="min-width:([\d.]+)rem"><\/div>)?/g)]
    .map(([, id, priority, minWidth]) => ({ id, priority: Number(priority), minWidth: minWidth ? Number(minWidth) * REM : 0 }));
}

/** El `@container` de la tabla ocupa todo el ancho de `main`: la distribución por tipo va debajo. */
function tableContainer(viewport) {
  return viewport - SIDEBAR - SIDEBAR_BORDER - MAIN_PADDING - SCROLLBAR - TABLE_BORDER;
}

test('a 1024, 1280, 1440 y 1920 px las columnas visibles caben en su contenedor (R7.2, R7.3)', () => {
  const columns = columnsOf(renderWithData());
  assert.equal(columns.length, 8);
  for (const column of columns) assert.ok(column.minWidth > 0, `${column.id} declara su ancho mínimo`);

  const visibleAt = {};
  for (const viewport of [1024, 1280, 1440, 1920]) {
    const container = tableContainer(viewport);
    const visible = columns.filter(({ priority }) => {
      const below = PRIORITY_HIDDEN_BELOW_REM[priority];
      return below === null || container >= below * REM;
    });
    const needed = visible.reduce((sum, column) => sum + column.minWidth + CELL_PADDING, TABLE_SCROLLBAR);
    assert.ok(needed <= container, `${viewport} px: ${needed} px de columnas en ${container} px`);
    visibleAt[viewport] = visible.map((column) => column.id);
  }
  // Lo que ve el gestor a cada ancho; lo oculto sigue en el panel de detalle.
  assert.deepEqual(visibleAt[1024], ['severity', 'status', 'type', 'createdAt']);
  assert.deepEqual(visibleAt[1280], ['severity', 'status', 'type', 'createdAt', 'vehicle', 'driver']);
  assert.deepEqual(visibleAt[1440], ['severity', 'status', 'type', 'createdAt', 'vehicle', 'driver']);
  assert.deepEqual(visibleAt[1920], columns.map((column) => column.id));
});

test('cada texto de columna se recorta a su ancho mínimo: la tabla mide la suma de los mínimos', () => {
  const html = renderWithData();
  for (const [column, width] of [['vehicle', '5.5rem'], ['driver', '9rem'], ['route', '9rem'], ['order', '10rem']]) {
    assert.match(html, new RegExp(`<th[^>]*data-column="${column}"[^>]*><div aria-hidden="true" style="min-width:${width.replace('.', '\\.')}"`), column);
    assert.match(html, new RegExp(`<span class="block truncate max-w-\\[${width.replace('.', '\\.')}\\]" title=`), column);
  }
});

test('nada empuja la página: la columna que crece recorta y las rejillas usan minmax(0,1fr) (U08)', () => {
  const html = renderWithData();
  assert.match(html, /<td class="[^"]*w-full max-w-0[^"]*"><span class="block truncate/, 'el tipo recorta con su texto completo en title');
  assert.match(html, /grid min-w-0 grid-cols-\[minmax\(0,1fr\)\]/);
  assert.match(html, /grid-cols-\[repeat\(auto-fit,minmax\(min\(var\(--kpi-min\),100%\),1fr\)\)\]/, 'los KPI pasan de fila, no desbordan');
  assert.doesNotMatch(html, /grid-cols-\[1fr_/);
  assert.match(html, /@container min-w-0/);
  assert.match(html, /<li data-category="[^"]+" class="relative/, 'los sr-only de la distribución no alargan la página');
});
