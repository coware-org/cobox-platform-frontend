import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vite } from './helpers/vite.mjs';

const { insightsService } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/insightsService.ts');
const { reportApiClient } = await vite.ssrLoadModule('/src/features/reports/services/reportsService.ts');
const { setAuthTokenGetter } = await vite.ssrLoadModule('/src/lib/auth0Token.ts');

test('insightsService llama a /reports/insights con la base /api/v1 y el JWT', async () => {
  const originalAdapter = reportApiClient.defaults.adapter;
  setAuthTokenGetter(async () => 'manager-token');
  let request;
  reportApiClient.defaults.adapter = async (config) => {
    request = config;
    return { config, status: 200, statusText: 'OK', headers: {}, data: { summary: 'Resumen', source: 'RULES' } };
  };
  try {
    const result = await insightsService.generate([], { status: 'REVIEW_REQUIRED' });
    assert.equal(request.url, '/reports/insights');
    assert.match(request.baseURL, /\/api\/v1$/);
    assert.doesNotMatch(request.baseURL, /localhost:8080/);
    assert.equal(request.headers.Authorization, 'Bearer manager-token');
    assert.deepEqual(JSON.parse(request.data), { analyses: [], filters: { status: 'REVIEW_REQUIRED' } });
    assert.equal(result.summary, 'Resumen');
  } finally {
    reportApiClient.defaults.adapter = originalAdapter;
    setAuthTokenGetter(null);
  }
});
