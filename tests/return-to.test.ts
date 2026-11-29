import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_RETURN_TO, returnToFromState } from '../src/app/auth/returnTo.ts';

test('vuelve a la ruta interceptada con su query', () => {
  assert.equal(returnToFromState({ from: { pathname: '/evidence-analyses', search: '?evidenceId=e1', hash: '' } }),
    '/evidence-analyses?evidenceId=e1');
});

test('sin estado o con rutas no internas vuelve al dashboard', () => {
  assert.equal(returnToFromState(undefined), DEFAULT_RETURN_TO);
  assert.equal(returnToFromState({ from: { pathname: 'https://evil.test' } }), DEFAULT_RETURN_TO);
  assert.equal(returnToFromState({ from: { pathname: '//evil.test/x' } }), DEFAULT_RETURN_TO);
  assert.equal(returnToFromState({ from: { pathname: '/auth/login' } }), DEFAULT_RETURN_TO);
  assert.equal(returnToFromState({ from: { pathname: 42 } }), DEFAULT_RETURN_TO);
});
