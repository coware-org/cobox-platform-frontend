import assert from 'node:assert/strict';
import { test } from 'node:test';
import { depsChanged } from '../src/hooks/useResetWhen.ts';

test('detecta cambios de dependencias por identidad, como React', () => {
  const vehicle = { id: 1 };
  assert.equal(depsChanged([vehicle, 'a'], [vehicle, 'a']), false);
  assert.equal(depsChanged([{ id: 1 }], [{ id: 1 }]), true);
  assert.equal(depsChanged(['a'], ['b']), true);
  assert.equal(depsChanged([], ['a']), true);
  assert.equal(depsChanged([Number.NaN], [Number.NaN]), false);
});
