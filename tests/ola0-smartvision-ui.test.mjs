import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

const { EvidenceAnalysisStatusBadge } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/EvidenceAnalysisStatusBadge.tsx');
const { IncidentDetailPanel } = await vite.ssrLoadModule('/src/features/incidents/components/IncidentDetailPanel.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

function render(element, seed = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  seed(client);
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, null,
      createElement(ToastContext.Provider, { value: { toast: () => {} } },
        createElement(QueryClientProvider, { client }, element))),
  );
  client.clear();
  return html;
}

test('el estado degradado se explica en lugar de mostrarse como codigo', () => {
  const html = renderToStaticMarkup(createElement(EvidenceAnalysisStatusBadge, { status: 'DEGRADED' }));
  assert.match(html, /Validación incompleta/);
});

test('un incidente del conductor muestra origen Conductor', () => {
  const html = render(createElement(IncidentDetailPanel, {
    incident: {
      id: 1, incidentId: '123e4567-e89b-42d3-a456-426614174099', type: 'Choque leve', description: 'Golpe en el parachoques',
      reportedAt: '2026-10-05T15:00:00', severity: 'MEDIUM', status: 'OPEN', sourceType: 'DRIVER', sourceAlertId: null, sourceClientEvidenceId: null,
    },
    onClose: () => {}, onChangeStatus: () => {}, onAssignResponsible: () => {},
  }));
  assert.match(html, />Conductor</);
  assert.doesNotMatch(html, />Manual</);
});
