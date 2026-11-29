import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveApiBaseUrl, resolveReportsBaseUrl } from '../src/config/apiConfig.ts';

test('sin VITE_REPORTS_API_URL los informes usan la misma API, nunca localhost:8080', () => {
  assert.equal(resolveReportsBaseUrl({ VITE_API_URL: 'https://ddachyjbxmjfe.cloudfront.net/' }),
    'https://ddachyjbxmjfe.cloudfront.net/api/v1');
  assert.equal(resolveReportsBaseUrl({ VITE_API_URL: 'https://api.example.test', VITE_REPORTS_API_URL: '  ' }),
    'https://api.example.test/api/v1');
});

test('VITE_REPORTS_API_URL explícita tiene prioridad', () => {
  assert.equal(resolveReportsBaseUrl({ VITE_API_URL: 'https://a.test', VITE_REPORTS_API_URL: 'https://r.test/api/v1/' }),
    'https://r.test/api/v1');
});

test('la base de la API conserva el valor por defecto local', () => {
  assert.equal(resolveApiBaseUrl({}), 'http://localhost');
});
