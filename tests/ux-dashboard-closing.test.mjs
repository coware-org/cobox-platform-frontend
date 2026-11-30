import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';

// ux-foundations PR 11 (tareas 48–50): el dashboard sobre las primitivas, sin tocar el layout de
// atención (paso 4).

const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const pathOf = (file) => new URL(`../${file}`, import.meta.url);
const DASHBOARD = 'src/features/dashboard';
const FILES = [
  'pages/DashboardPage.tsx',
  'components/DashboardStatusChart.tsx',
  'components/RouteOverviewPanel.tsx',
  'components/VehicleHealthPanel.tsx',
  'utils/dashboardKpis.ts',
  'utils/statusChart.ts',
  'utils/summaryLabels.ts',
].map((file) => `${DASHBOARD}/${file}`);

test('el dashboard usa tokens, copy revisado y las primitivas compartidas', () => {
  for (const file of FILES) {
    assert.ok(MIGRATED_FILES.includes(file), file);
    const source = readFileSync(pathOf(file), 'utf8');
    assert.deepEqual(source.split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
    assert.doesNotMatch(source, /<Badge\b|toLocaleString\(|@\/components\/common|@\/components\/shared|\btruncate\b|xl:grid-cols-7/, file);
  }
  assert.deepEqual(checkFiles(FILES), []);
});

test('lo sustituido por las primitivas no vuelve', () => {
  for (const file of ['DashboardKpiCard', 'DashboardStatusBadge', 'DashboardWidgetState', 'DashboardDegradedNotice', 'DashboardDetailsPanel']) {
    assert.ok(!existsSync(pathOf(`${DASHBOARD}/components/${file}.tsx`)), file);
  }
  assert.ok(!existsSync(pathOf('src/components/common/SeverityBadge.tsx')));
  const sources = readdirSync(pathOf(`${DASHBOARD}/components`)).map((file) => readFileSync(pathOf(`${DASHBOARD}/components/${file}`), 'utf8'));
  for (const source of [readFileSync(pathOf(`${DASHBOARD}/pages/DashboardPage.tsx`), 'utf8'), ...sources]) {
    assert.doesNotMatch(source, /Dashboard(?:KpiCard|StatusBadge|UnavailableState|EmptyState|DegradedNotice|DetailsPanel)\b|SeverityBadge/);
  }
});

test('el dashboard no pide más de lo que pedía (los endpoints de atención son del paso 4)', () => {
  const service = readFileSync(pathOf(`${DASHBOARD}/services/dashboardService.ts`), 'utf8');
  assert.deepEqual([...service.matchAll(/apiClient\.get<[^>]+>\(`?'?([^'`)]+)/g)].map(([, url]) => url), [
    '/api/v1/desktop/dashboard/operations',
    '/api/v1/desktop/routes/${routeId}/overview',
    '/api/v1/desktop/vehicles/${vehicleId}/health',
  ]);
  assert.doesNotMatch(service, /attention/);
});
