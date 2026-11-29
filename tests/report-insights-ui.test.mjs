import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

const { InsightsPanel } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/InsightsPanel.tsx');
const { reportApiClient, reportsService } = await vite.ssrLoadModule('/src/features/reports/services/reportsService.ts');
const { setAuthTokenGetter } = await vite.ssrLoadModule('/src/lib/auth0Token.ts');

const result = {
  summary: 'Hay análisis pendientes de revisión.',
  findings: [{ title: 'Revisiones elevadas', detail: 'Hay 4 casos para revisar.', severity: 'WARNING' }],
  recommendations: ['Priorizar las evidencias pendientes.'],
  metrics: {
    analysesCount: 12,
    byStatus: { REVIEW_REQUIRED: 4 },
    attentionRate: 0.5,
    incidents: { total: 2 },
  },
  source: 'RULES',
  model: null,
  generatedAt: '2026-11-29T10:00:00Z',
  scope: { analyses: 12, incidents: 2 },
};

test('el panel representa la respuesta, fuente RULES, severidad, métricas y alcance', () => {
  const html = renderToStaticMarkup(createElement(InsightsPanel, { result }));
  assert.match(html, /Conclusiones del historial/);
  assert.match(html, /Fuente: Reglas/);
  assert.match(html, /Revisiones elevadas/);
  assert.match(html, /Advertencia/);
  assert.match(html, /Priorizar las evidencias pendientes/);
  assert.match(html, /attention rate/);
  assert.match(html, /50%/);
  assert.match(html, /12 análisis · 2 incidencias/);
});

test('el panel informa la carga y el error sin respuesta previa', () => {
  const loading = renderToStaticMarkup(createElement(InsightsPanel, { isLoading: true }));
  const error = renderToStaticMarkup(createElement(InsightsPanel, { error: 'No se pudo generar.' }));
  assert.match(loading, /Generando conclusiones/);
  assert.match(error, /role="alert"/);
  assert.match(error, /No se pudo generar/);
});

test('reportsService solicita insights con el endpoint y JWT configurados', async () => {
  const originalAdapter = reportApiClient.defaults.adapter;
  setAuthTokenGetter(async () => 'manager-token');
  let request;
  reportApiClient.defaults.adapter = async (config) => {
    request = config;
    return {
      config,
      status: 200,
      statusText: 'OK',
      headers: {},
      data: result,
    };
  };

  try {
    const response = await reportsService.generateInsights({ analyses: [], filters: { status: 'REVIEW_REQUIRED' } });
    assert.equal(request.url, '/reports/insights');
    assert.match(request.baseURL, /\/api\/v1$/);
    assert.equal(request.headers.Authorization, 'Bearer manager-token');
    assert.deepEqual(JSON.parse(request.data), {
      analyses: [],
      filters: { status: 'REVIEW_REQUIRED' },
    });
    assert.equal(response.data, result);
  } finally {
    reportApiClient.defaults.adapter = originalAdapter;
    setAuthTokenGetter(null);
  }
});
