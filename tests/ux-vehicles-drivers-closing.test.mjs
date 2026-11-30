import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MIGRATED_FILES, checkFiles } from '../scripts/check-copy.mjs';

const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|divide)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;
const pathOf = (file) => new URL(`../${file}`, import.meta.url);

function checkScreen(files) {
  for (const file of files) {
    assert.ok(MIGRATED_FILES.includes(file), file);
    const source = readFileSync(pathOf(file), 'utf8');
    assert.deepEqual(source.split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
    assert.doesNotMatch(source, /\bMetricCard\b|<Badge\b/, file);
  }
  assert.deepEqual(checkFiles(files), []);
}

test('Vehículos usa tokens, copy revisado y primitivas compartidas', () => {
  checkScreen([
    'src/components/ui/url-search-input.tsx',
    'src/lib/domain/entities.ts',
    'src/components/ui/entity-link.tsx',
    ...[
      'pages/VehiclesPage.tsx', 'model/vehicleList.ts', 'components/CreateVehicleDialog.tsx',
      'components/UpdateVehicleStatusDialog.tsx', 'components/VehicleDrawer.tsx',
      'services/vehicleMapper.ts', 'validations/index.ts',
    ].map((file) => `src/features/vehicles/${file}`),
  ]);
  for (const file of ['VehicleDetailsPanel.tsx', 'VehicleStatusBadge.tsx']) {
    assert.ok(!existsSync(pathOf(`src/features/vehicles/components/${file}`)), file);
  }
  assert.ok(!existsSync(pathOf('src/modules/vehicles')));
});

test('Conductores usa tokens, copy revisado y primitivas compartidas', () => {
  checkScreen([
    'src/lib/domain/useEntityName.ts',
    'src/features/drivers/pages/DriversPage.tsx',
    'src/features/drivers/components/DriverDrawer.tsx',
    'src/features/routes/components/AssignDriverToRouteDialog.tsx',
  ]);
  for (const file of ['DriverDetailsPanel.tsx', 'DriverCard.tsx']) {
    assert.ok(!existsSync(pathOf(`src/features/drivers/components/${file}`)), file);
  }
  assert.ok(!existsSync(pathOf('src/modules/drivers')));
});
