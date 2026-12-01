import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

const { BaselineDialog, MeterReadingDialog } = await vite.ssrLoadModule(
  '/src/features/maintenance/components/VehiclePlanDialogs.tsx',
);
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');
const callbacks = { onClose: () => {}, onChange: () => {} };

function render(Dialog, props) {
  const client = new QueryClient();
  client.setQueryData(['maintenance-catalog', 'models'], [{ vehicleIds: [10], engineHoursSource: 'DASH_HOURMETER' }]);
  const reading = { vehicleId: 10, odometerKm: 120000, readAt: '2026-11-20T15:00:00Z' };
  client.setQueryData(['maintenance-readings', 10], [
    { ...reading, id: 1, source: 'MANUAL', note: 'Lectura del taller' },
    { ...reading, id: 2, source: 'MANUAL', voidedAt: '2026-11-21T13:00:00Z', voidReason: 'Dato duplicado' },
    { ...reading, id: 3, source: 'WORK_ORDER_OPEN', maintenanceOrderId: 5 },
  ]);
  try {
    return renderToStaticMarkup(
      createElement(MemoryRouter, null,
        createElement(QueryClientProvider, { client },
          createElement(ToastContext.Provider, { value: { toast: () => {} } },
            createElement(Dialog, { ...callbacks, ...props })))),
    );
  } finally {
    client.clear();
  }
}

test('solo una lectura manual vigente y sin OT ofrece anulación', () => {
  const html = render(MeterReadingDialog, { vehicleId: 10 });
  assert.equal((html.match(/>Anular<\/button>/g) ?? []).length, 1);
  assert.match(html, /Lectura del taller/);
  assert.match(html, /Anulada · Dato duplicado/);
  assert.match(html, /Inicio de OT/);
  assert.match(html, /Registrar lectura/);
});

test('la línea base muestra la fecha en Lima y el horómetro según el modelo', () => {
  const plan = { id: 7, planName: 'Servicio A', vehicleId: 10, lastDoneAt: '2026-12-01T02:30:00Z',
    lastDoneOdometerKm: 120000, lastDoneEngineHours: 520, version: 4 };
  const html = render(BaselineDialog, { plan });
  assert.match(html, /name="date"[^>]*value="2026-11-30T21:30"/);
  assert.match(html, /name="km"[^>]*value="120000"/);
  assert.match(html, /name="hours"[^>]*value="520"/);
  assert.match(html, /<input(?=[^>]*name="note")(?=[^>]*\srequired="")/);
  assert.doesNotMatch(render(BaselineDialog, { plan: { ...plan, vehicleId: 11 } }), /Horas de motor/);
});
