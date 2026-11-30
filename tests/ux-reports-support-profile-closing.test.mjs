import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';

// ux-foundations PR 12 (tarea 54): Reportes, Soporte, Perfil y Configuración sobre las primitivas.
// axe-core 4.10.2 y el ancho a 1024, 1280, 1440 y 1920 px se midieron en Chromium sobre fixtures.

const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const pathOf = (file) => new URL(`../${file}`, import.meta.url);
const read = (file) => readFileSync(pathOf(file), 'utf8');

const REPORTS = [
  'pages/ReportsPage.tsx', 'pages/ReportRunPage.tsx', 'components/ReportHeader.tsx', 'components/ReportRunsTable.tsx',
  'components/KpiGrid.tsx', 'components/TemplateViews.tsx', 'model/failure.ts', 'model/templates.ts',
].map((file) => `src/features/reports/${file}`);
const SUPPORT = [
  'pages/SupportPage.tsx', 'pages/TicketDetailPage.tsx', 'components/TicketRow.tsx', 'components/TicketTable.tsx',
  'components/TicketTimeline.tsx', 'components/SearchBar.tsx', 'components/FilterDropdown.tsx', 'constants.ts', 'utils.ts',
].map((file) => `src/modules/support/${file}`);
const ACCOUNT = [
  'src/features/profile/pages/ProfilePage.tsx',
  'src/features/profile/components/ProfileForm.tsx',
  'src/features/profile/components/ProfileAvatar.tsx',
  'src/features/settings/pages/SettingsPage.tsx',
];
const FILES = [...REPORTS, ...SUPPORT, ...ACCOUNT];

test('las pantallas migradas usan tokens, copy revisado y las primitivas compartidas', () => {
  for (const file of FILES) {
    assert.ok(MIGRATED_FILES.includes(file), file);
    const source = read(file);
    assert.deepEqual(source.split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
    assert.doesNotMatch(source, /<Badge\b|toLocaleString\(|@\/components\/common|@\/components\/shared|VITE_|microservicio/, file);
  }
  assert.deepEqual(checkFiles(FILES), []);
});

test('lo sustituido por las primitivas no vuelve', () => {
  for (const file of [
    'src/features/reports/components/RunStatusBadge.tsx',
    'src/modules/support/components/StatisticCard.tsx',
    'src/modules/support/components/LoadingSkeleton.tsx',
    'src/modules/support/components/StatusBadge.tsx',
    'src/modules/support/components/PriorityBadge.tsx',
    'src/modules/support/components/CategoryBadge.tsx',
  ]) {
    assert.ok(!existsSync(pathOf(file)), file);
  }
  for (const file of FILES) {
    assert.doesNotMatch(read(file), /RunStatusBadge|StatisticCard|PriorityBadge|CategoryBadge|BadgeClasses/, file);
  }
  assert.doesNotMatch(read('src/modules/support/pages/SupportPage.tsx'), /16A34A|15803D/i);
});

test('Reportes no pinta la jerga de la capa de datos: solo el traductor de motivos la conoce', () => {
  for (const file of REPORTS.filter((file) => !file.endsWith('model/failure.ts'))) {
    assert.doesNotMatch(read(file), /failureReason\}|\bgold\b/, file);
  }
});

test('Perfil y Configuración usan PageHeader, FormField y DataBoundary sin padding propio', () => {
  for (const file of ['src/features/profile/pages/ProfilePage.tsx', 'src/features/settings/pages/SettingsPage.tsx']) {
    const source = read(file);
    assert.match(source, /<PageHeader\b/, file);
    assert.match(source, /<DataBoundary\b/, file);
    assert.doesNotMatch(source, /px-4 md:px-8/, file);
  }
  assert.match(read('src/features/profile/components/ProfileForm.tsx'), /<FormField\b/);
  assert.doesNotMatch(read('src/features/profile/components/ProfileForm.tsx'), /htmlFor=|id="profile-/);
});
