import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from './fixtures/incidents.json' with { type: 'json' };
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 6, tarea 34 (R13.4): cierre de la pantalla de Incidentes. Grep de hex y paleta
// cruda (R1.5), grep de copy (R3.5), lo que se borra y el ancho de la tabla a 1024, 1280, 1440 y
// 1920 px (R7.3). axe va aparte, en Chrome: jsdom y axe-core no son dependencias ([D1], PR 13).

const { IncidentsPage } = await vite.ssrLoadModule('/src/features/incidents/pages/IncidentsPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { toIncident } = await vite.ssrLoadModule('/src/features/incidents/services/incidentMappers.ts');
const { PRIORITY_HIDDEN_BELOW_REM } = await vite.ssrLoadModule('/src/components/ui/data-table-layout.ts');

/** Lo que pinta la pantalla: la página, su modelo, el panel de detalle y sus diálogos. */
const SCREEN_FILES = [
  'src/features/incidents/pages/IncidentsPage.tsx',
  'src/features/incidents/model/incidentList.ts',
  'src/features/incidents/components/IncidentDetailDrawer.tsx',
  'src/features/incidents/components/AssignResponsibleDialog.tsx',
  'src/features/incidents/components/CreateIncidentDialog.tsx',
  'src/features/incidents/components/UpdateIncidentStatusDialog.tsx',
  'src/features/incidents/components/responsible.ts',
  'src/features/incidents/labels.ts',
  'src/features/incidents/navigation.ts',
];
const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('la pantalla no usa hex ni paleta cruda: solo tokens (R1.5)', () => {
  for (const file of SCREEN_FILES) {
    assert.deepEqual(read(file).split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
  }
});

test('los archivos de la pantalla están en el grep de copy y no les falta ninguna tilde (R3.5)', () => {
  for (const file of SCREEN_FILES) assert.ok(MIGRATED_FILES.includes(file), file);
  assert.deepEqual(checkFiles(SCREEN_FILES), []);
});

test('un solo término: "Incidente", nunca "Incidencia" (U38)', () => {
  for (const file of SCREEN_FILES) assert.doesNotMatch(read(file), /[Ii]ncidencia/, file);
});

test('lo que se borra no vuelve: el bloque KPI en línea, los badges propios y el panel copiado', () => {
  for (const gone of ['IncidentSeverityBadge.tsx', 'IncidentStatusBadge.tsx', 'IncidentDetailPanel.tsx']) {
    assert.equal(existsSync(new URL(`../src/features/incidents/components/${gone}`, import.meta.url)), false, gone);
  }
  const page = read('src/features/incidents/pages/IncidentsPage.tsx');
  assert.doesNotMatch(page, /IncidentSeverityBadge|IncidentStatusBadge|useReactTable|TablePagination|usePagination|<Card|@\/components\/common|@\/components\/shared/);
  assert.doesNotMatch(read('src/features/incidents/components/IncidentDetailDrawer.tsx'), /@\/components\/common|\bDetailDrawer\b|\bDetailField\b/);
  assert.doesNotMatch(read('src/features/incidents/components/AssignResponsibleDialog.tsx'), /type="number"|Number\(responsibleUserId\)/);
});

// --- Responsive: la tabla cabe sin scroll horizontal a 1024, 1280, 1440 y 1920 px de ventana ---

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
  client.setQueryData(['incidents'], fixture.incidents.map(toIncident));
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/incidents?status=all'] },
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(IncidentsPage)))));
  client.clear();
  return html;
}

function columnsOf(html) {
  return [...html.matchAll(/<th[^>]*data-column="([^"]+)"[^>]*data-priority="(\d)"[^>]*>(?:<div aria-hidden="true" style="min-width:([\d.]+)rem"><\/div>)?/g)]
    .map(([, id, priority, minWidth]) => ({ id, priority: Number(priority), minWidth: minWidth ? Number(minWidth) * REM : 0 }));
}

/** El `@container` de la tabla ocupa todo el ancho de `main`. */
function tableContainer(viewport) {
  return viewport - SIDEBAR - SIDEBAR_BORDER - MAIN_PADDING - SCROLLBAR - TABLE_BORDER;
}

test('a 1024, 1280, 1440 y 1920 px las columnas visibles caben en su contenedor (R7.2, R7.3)', () => {
  const columns = columnsOf(renderWithData());
  assert.equal(columns.length, 9);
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
  assert.deepEqual(visibleAt[1024], ['severity', 'status', 'type', 'reportedAt']);
  assert.deepEqual(visibleAt[1280], ['severity', 'status', 'type', 'reportedAt', 'driver', 'responsible']);
  assert.deepEqual(visibleAt[1440], visibleAt[1280]);
  assert.deepEqual(visibleAt[1920], columns.map((column) => column.id));
});

test('nada empuja la página: el tipo recorta, los nombres se cortan a su ancho y los KPI pasan de fila (U08)', () => {
  const html = renderWithData();
  assert.match(html, /<td class="[^"]*w-full max-w-0[^"]*"><span class="block truncate font-medium" title=/, 'el tipo recorta con su texto completo en title');
  assert.match(html, /<span class="block max-w-\[9rem\] truncate">/, 'conductor, responsable y ruta no pasan de su mínimo');
  assert.match(html, /grid-cols-\[repeat\(auto-fit,minmax\(min\(var\(--kpi-min\),100%\),1fr\)\)\]/);
  assert.match(html, /@container min-w-0/);
});
