import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vite } from './helpers/vite.mjs';

// R11.2, R11.5 — useEntityName con la caché de react-query que ya comparten las pantallas.

const { useEntityName, ENTITY_QUERY_KEYS } = await vite.ssrLoadModule('/src/lib/domain/useEntityName.ts');
const { EntityLink, EntityName } = await vite.ssrLoadModule('/src/components/ui/entity-link.tsx');
const { MemoryRouter } = await import('react-router-dom');
const { readFileSync } = await import('node:fs');
const { MIGRATED_FILES, checkFiles } = await import('../scripts/check-copy.mjs');

const SUBJECT = 'google-oauth2|100508715177471048649';

function newClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
}

function seed(client) {
  client.setQueryData(ENTITY_QUERY_KEYS.vehicles, [{ id: '10', plateNumber: 'DMW-219', capacityKg: null, status: null }]);
  client.setQueryData(ENTITY_QUERY_KEYS.drivers, [{ id: '1', email: 'ana@cobox.pe', fullName: null, licenceNumber: 'Q1', status: 'AVAILABLE' }]);
  client.setQueryData(ENTITY_QUERY_KEYS.users, [{ id: '41', auth0Subject: SUBJECT, email: 'ana@cobox.pe', firstName: 'Ana', lastName: 'Rojas' }]);
  client.setQueryData(ENTITY_QUERY_KEYS.routes, [{ id: '5', title: 'Lima Norte', vehicleId: null, driverId: null, orderIds: [], finishedOrderIds: [], status: 'PLANNED' }]);
  client.setQueryData(ENTITY_QUERY_KEYS.orders, [{ id: '9', addressLine: 'Av. Arequipa 1450', city: 'Lima' }]);
  return client;
}

function Probe({ kind, entityRef, name }) {
  return createElement('output', null, JSON.stringify(useEntityName(kind, entityRef, name === undefined ? undefined : { name })));
}

function resolve(client, kind, entityRef, name) {
  const html = renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(Probe, { kind, entityRef, name })));
  return JSON.parse(html.replace(/^<output>|<\/output>$/g, '').replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
}

test('las claves son las que ya usan las pantallas: un solo GET por lista en toda la app', () => {
  assert.deepEqual(ENTITY_QUERY_KEYS.vehicles, ['vehicles', 'fleet']);
  assert.deepEqual(ENTITY_QUERY_KEYS.drivers, ['drivers']);
  assert.deepEqual(ENTITY_QUERY_KEYS.routes, ['routes', 'fleet']);
  assert.deepEqual(ENTITY_QUERY_KEYS.orders, ['orders']);
  assert.deepEqual(ENTITY_QUERY_KEYS.users, ['users', 'directory']);
});

test('resuelve cada tipo con la caché: placa, nombre de iam, subject, título y dirección', () => {
  const client = seed(newClient());
  assert.deepEqual(resolve(client, 'vehicle', '10'), { name: 'DMW-219', known: true, loading: false });
  assert.deepEqual(resolve(client, 'driver', '1'), { name: 'Ana Rojas', secondary: 'ana@cobox.pe', known: true, loading: false });
  assert.deepEqual(resolve(client, 'user', SUBJECT), { name: 'Ana Rojas', secondary: 'ana@cobox.pe', known: true, loading: false });
  assert.equal(resolve(client, 'route', '5').name, 'Lima Norte');
  assert.equal(resolve(client, 'order', '9').name, 'Av. Arequipa 1450');
  client.clear();
});

test('mientras carga, el último recurso con loading; nunca el subject', () => {
  const client = newClient();
  assert.deepEqual(resolve(client, 'user', SUBJECT), { name: 'Usuario sin perfil', title: SUBJECT, known: false, loading: true });
  assert.deepEqual(resolve(client, 'vehicle', '10'), { name: 'Vehículo 10 (sin placa)', known: false, loading: true });
  client.clear();
});

test('si la lista de usuarios falla, cae en el último recurso sin el subject y sin quedarse cargando', () => {
  const client = newClient();
  client.getQueryCache().build(client, { queryKey: ENTITY_QUERY_KEYS.users })
    .setState({ status: 'error', error: new Error('403'), fetchStatus: 'idle' });
  assert.deepEqual(resolve(client, 'user', SUBJECT), { name: 'Usuario sin perfil', title: SUBJECT, known: false, loading: false });
  client.clear();
});

test('el nombre del BFF y los actores de sistema no esperan a ninguna lista (R11.5)', () => {
  const client = newClient();
  assert.deepEqual(resolve(client, 'driver', '1', 'Ana Rojas'), { name: 'Ana Rojas', known: true, loading: false });
  assert.deepEqual(resolve(client, 'user', 'incident:286b6522-0c1d'), {
    name: 'Incidente 286b6522', known: true, link: { kind: 'incident', id: '286b6522-0c1d' }, loading: false,
  });
  assert.deepEqual(resolve(client, 'alert', '907d425d-1111'), { name: 'Alerta 907d425d', known: true, loading: false });
  client.clear();
});

// R11.1, R11.3 — EntityLink y EntityName.

const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke|decoration)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;

function view(client, element) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(QueryClientProvider, { client }, element)));
}

test('EntityLink enlaza al detalle por la URL cuando la pantalla ya lo lee', () => {
  const client = seed(newClient());
  const html = view(client, createElement(EntityLink, { kind: 'alert', id: '907d425d-1111' }));
  assert.match(html, /^<a [^>]*href="\/smartvision\?alertId=907d425d-1111"[^>]*>Alerta 907d425d<\/a>$/);
  assert.match(html, /class="[^"]*\btext-brand\b[^"]*\bunderline\b[^"]*focus-visible:outline-focus/);
  const incident = view(client, createElement(EntityLink, { kind: 'incident', id: 'i-1', label: 'Choque en Av. Javier Prado' }));
  assert.match(incident, /href="\/incidents\?incidentId=i-1"[^>]*>Choque en Av\. Javier Prado<\/a>/);
  client.clear();
});

test('EntityLink pinta el nombre sin enlace si la pantalla de destino todavía no lee su parámetro', () => {
  const client = seed(newClient());
  const html = view(client, createElement(EntityLink, { kind: 'vehicle', id: '10' }));
  assert.doesNotMatch(html, /<a /);
  assert.match(html, />DMW-219</);
  const driver = view(client, createElement(EntityLink, { kind: 'driver', id: '1', showSecondary: true }));
  assert.match(driver, />Ana Rojas</);
  assert.match(driver, /<span class="block text-xs text-text-muted">ana@cobox\.pe<\/span>/);
  client.clear();
});

test('EntityName: el nombre de quien actuó, nunca su subject, ni en el texto ni en title (R11.3)', () => {
  const client = seed(newClient());
  const named = view(client, createElement(EntityName, { kind: 'user', id: SUBJECT }));
  assert.match(named, />Ana Rojas</);
  assert.match(named, /title="ana@cobox\.pe"/);
  const stranger = view(client, createElement(EntityName, { kind: 'user', id: 'auth0|desconocido' }));
  assert.match(stranger, />Usuario sin perfil</);
  assert.match(stranger, /text-text-muted/);
  for (const html of [named, stranger]) assert.doesNotMatch(html, /\|/);
  client.clear();
});

test('EntityName: cargando, un marcador accesible en lugar de un último recurso que aún no es cierto', () => {
  const client = newClient();
  const html = view(client, createElement(EntityName, { kind: 'vehicle', id: '10' }));
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /<span class="sr-only">Cargando…<\/span>/);
  assert.doesNotMatch(html, /sin placa/);
  const user = view(client, createElement(EntityName, { kind: 'user', id: SUBJECT }));
  assert.doesNotMatch(user, /\|/);
  client.clear();
});

test('EntityName: un actor de sistema enlaza a su incidente; sin referencia, "—"', () => {
  const client = newClient();
  const html = view(client, createElement(EntityName, { kind: 'user', id: 'incident:286b6522-0c1d' }));
  assert.match(html, /<a [^>]*href="\/incidents\?incidentId=286b6522-0c1d"[^>]*>Incidente 286b6522<\/a>/);
  assert.match(view(client, createElement(EntityName, { kind: 'driver', id: null })), /^<span[^>]*>—<\/span>$/);
  client.clear();
});

test('EntityLink y EntityName solo usan tokens y están en el grep de copy', () => {
  const file = 'src/components/ui/entity-link.tsx';
  const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  assert.deepEqual(source.split('\n').filter((line) => RAW_PALETTE.test(line)), []);
  assert.ok(MIGRATED_FILES.includes(file));
  assert.deepEqual(checkFiles([file]), []);
});
