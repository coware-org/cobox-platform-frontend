import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import rows from './fixtures/evidence-analyses.json' with { type: 'json' };
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';
import { vite } from './helpers/vite.mjs';

// ux-foundations PR 7, tarea 37 (R13.4): cierre de la pantalla de Evidencias. Grep de hex y paleta
// cruda (R1.5), grep de copy (R3.5), lo que se borró no vuelve, y el ancho de la tabla a 1024,
// 1280, 1440 y 1920 px (R7.3, U08). axe-core no es dependencia ([D1], PR 13): medido en Chrome con
// la página montada sobre este fixture (30 filas) dentro de `DashboardShell`:
// - `main` y el documento sin scroll horizontal a 1024, 1280, 1440 y 1920 px (el script de Design
//   devuelve []); columnas visibles como las que calcula el test de abajo;
// - Lighthouse Accesibilidad 100 (motor axe de Lighthouse) con y sin el panel abierto;
// - teclado: Enter en la fila abre el panel con el foco en él; Escape lo cierra y vuelve a la lista.

const { EvidenceAnalysesPage } = await vite.ssrLoadModule('/src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const { mapEvidenceAnalyses } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/evidenceMappers.ts');
const { evidenceAnalysesKeys } = await vite.ssrLoadModule('/src/features/evidence-analyses/hooks/useEvidenceAnalyses.ts');
const { PRIORITY_HIDDEN_BELOW_REM } = await vite.ssrLoadModule('/src/components/ui/data-table-layout.ts');

/** Lo que pinta la pantalla: la página, su modelo, el panel de detalle y lo que este monta. */
const SCREEN_FILES = [
  'src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx',
  'src/features/evidence-analyses/model/history.ts',
  'src/features/evidence-analyses/components/EvidenceRelations.tsx',
  'src/features/evidence-analyses/components/AnalysisInsightsPanel.tsx',
  'src/features/evidence-analyses/components/AiAnalysisCard.tsx',
  'src/features/evidence-analyses/components/EvidenceAnalysisDetail.tsx',
  'src/features/evidence-analyses/components/EvidencePhoto.tsx',
  'src/features/alerts/components/ActedBy.tsx',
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

test('lo que se borra no vuelve: ni EvidenceAnalysisStatusBadge, ni la tabla a mano, ni los filtros por ID', () => {
  const components = readdirSync(new URL('../src/features/evidence-analyses/components', import.meta.url));
  assert.ok(!components.includes('EvidenceAnalysisStatusBadge.tsx'));
  const page = read('src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx');
  assert.doesNotMatch(page, /EvidenceAnalysisStatusBadge|useReactTable|@\/components\/common|@\/components\/shared|useState|type="number"|Conductor ID|formatApiDateTime/);
  const card = read('src/features/evidence-analyses/components/AiAnalysisCard.tsx');
  assert.doesNotMatch(card, /Conductor #|Ruta #|Vehículo #|Orden #/, 'el contexto con "#n" salió de la tarjeta');
  const panel = read('src/features/evidence-analyses/components/AnalysisInsightsPanel.tsx');
  assert.doesNotMatch(panel, /<Card\b|<Badge\b|formatApiDateTime/);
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
  client.setQueryData(evidenceAnalysesKeys.list({}), mapEvidenceAnalyses(rows));
  const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/evidence-analyses'] },
    createElement(ToastContext.Provider, { value: { toast: () => {} } },
      createElement(QueryClientProvider, { client }, createElement(EvidenceAnalysesPage)))));
  client.clear();
  return html;
}

function columnsOf(html) {
  return [...html.matchAll(/<th[^>]*data-column="([^"]+)"[^>]*data-priority="(\d)"[^>]*>(?:<div aria-hidden="true" style="min-width:([\d.]+)rem"><\/div>)?/g)]
    .map(([, id, priority, minWidth]) => ({ id, priority: Number(priority), minWidth: minWidth ? Number(minWidth) * REM : 0 }));
}

const tableContainer = (viewport) => viewport - SIDEBAR - SIDEBAR_BORDER - MAIN_PADDING - SCROLLBAR - TABLE_BORDER;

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
  // Lo que ve el gestor a cada ancho (igual que en Chrome); lo oculto sigue en el panel de detalle.
  assert.deepEqual(visibleAt[1024], ['status', 'evidence', 'createdAt']);
  assert.deepEqual(visibleAt[1280], ['status', 'evidence', 'createdAt', 'alerts', 'driver', 'vehicle']);
  assert.deepEqual(visibleAt[1440], ['status', 'evidence', 'createdAt', 'alerts', 'driver', 'vehicle']);
  assert.deepEqual(visibleAt[1920], columns.map((column) => column.id));
});

test('cada texto de columna se recorta a su ancho mínimo y nada empuja la página (U08)', () => {
  const html = renderWithData();
  for (const [column, width] of [['alerts', '7rem'], ['vehicle', '5.5rem'], ['route', '9rem'], ['order', '10rem']]) {
    const escaped = width.replace('.', '\\.');
    assert.match(html, new RegExp(`<th[^>]*data-column="${column}"[^>]*><div aria-hidden="true" style="min-width:${escaped}"`), column);
    assert.match(html, new RegExp(`<span class="block truncate max-w-\\[${escaped}\\]" title=`), column);
  }
  assert.match(html, /<span class="block max-w-\[9rem\] truncate">/, 'el conductor también recorta');
  assert.match(html, /<td class="[^"]*w-full max-w-0[^"]*"><span class="block truncate/, 'la evidencia crece y recorta con su texto en title');
  assert.match(html, /@container min-w-0/);
  assert.match(html, /grid grid-cols-\[repeat\(2,minmax\(0,1fr\)\)\]/, 'los filtros no ensanchan la página');
});
