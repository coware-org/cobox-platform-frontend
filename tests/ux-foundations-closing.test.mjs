import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';

// ux-foundations PR 13 (tarea 55): los greps globales de cierre sobre todo `src/`. Cada PR de
// pantalla los pasaba sobre sus archivos; aquí valen para el código que venga después.

const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const TOKEN_SOURCES = (file) => file.startsWith('src/styles/') || file === 'src/lib/tokens.ts';

const SOURCES = MIGRATED_FILES.map((file) => ({ file, source: readFileSync(new URL(`../${file}`, import.meta.url), 'utf8') }));
const linesMatching = (pattern, skip = () => false) =>
  SOURCES.filter(({ file }) => !skip(file)).flatMap(({ file, source }) =>
    source.split('\n').flatMap((line, index) => (pattern.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : [])),
  );

test('todo src/ está en la revisión de copy y no tiene palabras sin tilde (R3.5)', () => {
  assert.ok(SOURCES.length > 300, `${SOURCES.length} archivos`);
  assert.deepEqual(checkFiles(MIGRATED_FILES), []);
});

test('ni hex ni paleta cruda fuera de styles/ y lib/tokens.ts (R1.5)', () => {
  assert.deepEqual(linesMatching(RAW_PALETTE, TOKEN_SOURCES), []);
});

test('ningún toLocale*String fuera de lib/format.ts (R4.5)', () => {
  assert.deepEqual(linesMatching(/\.toLocale(?:Date|Time)?String\(/, (file) => file === 'src/lib/format.ts'), []);
});

/** Componentes exportados cuyo nombre cumple `pattern`, como `archivo:Nombre`. */
function exportedComponents(pattern) {
  return SOURCES.flatMap(({ file, source }) =>
    [...source.matchAll(/export\s+(?:function|const|class)\s+([A-Z]\w*)/g)]
      .map((match) => match[1])
      .filter((name) => pattern.test(name))
      .map((name) => `${file}:${name}`),
  );
}

test('un solo componente de badge de estado: StatusBadge (R2.5)', () => {
  assert.deepEqual(exportedComponents(/Badge/), ['src/components/ui/status-badge.tsx:StatusBadge']);
});

test('un solo componente de KPI: KpiCard, con su rejilla (R6.4)', () => {
  assert.deepEqual(exportedComponents(/(?:Kpi|Stat|Stats|Statistic|Metric)Card|Card(?:Kpi|Stat)/), ['src/components/ui/kpi-card.tsx:KpiCard']);
  // Reportes envuelve KpiCard con la variación del periodo; no pinta su propia tarjeta.
  const reports = SOURCES.find(({ file }) => file === 'src/features/reports/components/KpiGrid.tsx').source;
  assert.match(reports, /<KpiCard\b/);
});

test('los módulos temporales de la migración ya no existen ni se importan (R13.5)', () => {
  for (const path of ['src/components/common', 'src/components/shared', 'src/utils/apiError.ts', 'src/components/ui/badge.tsx']) {
    assert.ok(!existsSync(new URL(`../${path}`, import.meta.url)), path);
  }
  assert.deepEqual(linesMatching(/components\/(?:common|shared)\b|utils\/apiError\b/), []);
  assert.deepEqual(linesMatching(/se reexporta|reexporta(?:ndo)? (?:mientras|temporal)/i), []);
});
