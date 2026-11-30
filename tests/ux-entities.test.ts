import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDriverNameIndex } from '../src/lib/domain/entities.ts';
import * as driverNames from '../src/features/reports/model/driverNames.ts';

// R11.2, R11.5 — nombres humanos con los datos que ya expone el backend.

test('reports/model/driverNames reexporta el índice de conductores de lib/domain', () => {
  assert.equal(driverNames.buildDriverNameIndex, buildDriverNameIndex);
  const index = buildDriverNameIndex(
    [{ id: '7', email: 'Ana@CoBox.pe' }, { id: '8', email: 'luis@cobox.pe' }, { id: '9', email: null }],
    [{ email: 'ana@cobox.pe', firstName: 'Ana', lastName: 'Rojas' }],
  );
  assert.deepEqual([...index], [['7', 'Ana Rojas'], ['8', 'luis@cobox.pe']]);
});
