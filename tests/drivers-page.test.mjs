import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

const { DriversPage } = await vite.ssrLoadModule('/src/features/drivers/pages/DriversPage.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

test('la gestión de conductores conserva la lista sin formulario de alta manual', () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['drivers'], []);
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ['/drivers'] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: () => {} } },
          createElement(DriversPage),
        ),
      ),
    ),
  );
  client.clear();

  assert.match(html, />Conductores</);
  assert.match(html, /Buscar por nombre, correo o licencia/);
  assert.doesNotMatch(html, /Agregar/);
  assert.doesNotMatch(html, /placeholder="Email"/);
  assert.doesNotMatch(html, /placeholder="Licencia"/);
});
