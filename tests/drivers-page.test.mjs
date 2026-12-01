import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axeBlockingViolations } from './helpers/axe.mjs';
import { vite } from './helpers/vite.mjs';

const { DriversPage } = await vite.ssrLoadModule('/src/features/drivers/pages/DriversPage.tsx');
const { CreateDriverInvitationDialog } = await vite.ssrLoadModule('/src/features/drivers/components/CreateDriverInvitationDialog.tsx');
const { DriverInvitationActions } = await vite.ssrLoadModule('/src/features/drivers/components/DriverInvitationActions.tsx');
const { ToastContext } = await vite.ssrLoadModule('/src/components/ui/toast-context.ts');

const noop = () => {};

function render(element, drivers = []) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['drivers'], drivers);
  const html = renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ['/drivers'] },
      createElement(QueryClientProvider, { client },
        createElement(ToastContext.Provider, { value: { toast: noop } },
          element,
        ),
      ),
    ),
  );
  client.clear();
  return html;
}

test('la gestión de conductores ofrece invitar y muestra las cuentas pendientes', () => {
  const html = render(createElement(DriversPage), [{
    id: '9', email: 'ana@example.test', fullName: 'Ana Pérez', licenceNumber: 'Q12345678',
    status: 'AVAILABLE', accountStatus: 'PENDING_ACTIVATION',
  }]);

  assert.match(html, />Conductores</);
  assert.match(html, /Buscar por nombre, correo o licencia/);
  assert.match(html, />Invitar conductor</);
  assert.match(html, /Ana Pérez/);
  assert.match(html, /Pendiente de activación/);
  assert.doesNotMatch(html, /Agregar/);
});

test('el diálogo de invitación pide datos de contacto y licencia, con controles accesibles', async () => {
  const html = render(createElement(CreateDriverInvitationDialog, { onClose: noop, onInvited: noop }));
  assert.match(html, /role="dialog"/);
  assert.match(html, /name="email"/);
  assert.match(html, /name="licenceExpiresOn"/);
  assert.match(html, /Enviar invitación/);
  assert.doesNotMatch(html, /type="password"/);
  assert.deepEqual(await axeBlockingViolations(html), []);
});

test('la invitación pendiente avisa si el correo falta y respeta la espera para reenviar', () => {
  const html = render(createElement(DriverInvitationActions, {
    driverId: '9',
    invitation: {
      givenName: 'Ana', familyName: 'Pérez', status: 'EMAIL_PENDING',
      resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
    },
    onCancelled: noop,
  }));
  assert.match(html, /Invitación sin enviar/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>Reenviar invitación/);
  assert.match(html, />Cancelar invitación</);
});
