import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { vite } from './helpers/vite.mjs';

// R12.1–R12.3 y [D4] — menú agrupado por los trabajos del gestor, entrada activa sin depender del color.

const { navGroups, navFooter, isNavItemActive } = await vite.ssrLoadModule('/src/config/navigation.ts');
const { Sidebar } = await vite.ssrLoadModule('/src/components/layouts/Sidebar.tsx');
const { DashboardShell } = await vite.ssrLoadModule('/src/components/layouts/DashboardLayout.tsx');
const { MemoryRouter } = await import('react-router-dom');
const { MIGRATED_FILES, checkFiles } = await import('../scripts/check-copy.mjs');

const NAV_FILES = ['src/config/navigation.ts', 'src/components/layouts/Sidebar.tsx'];
const RAW_PALETTE = /#[0-9a-f]{3,8}\b|\b(?:bg|text|border|ring|outline|fill|stroke)(?:-[lrtbxy])?-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/i;

const sidebarAt = (path) =>
  renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(Sidebar)));
const count = (html, pattern) => html.match(new RegExp(pattern, 'g'))?.length ?? 0;

test('los grupos y los nombres son los de [D4], en el orden de los trabajos del gestor', () => {
  assert.deepEqual(
    navGroups.map((group) => [group.label, group.items.map((item) => `${item.label} ${item.path}`)]),
    [
      ['Hoy', ['Dashboard /dashboard']],
      ['Atender', ['Alertas IA /smartvision', 'Evidencias /evidence-analyses', 'Incidentes /incidents']],
      ['Planificar y despachar', ['Despacho /dispatch', 'Rutas /routes', 'Órdenes /orders']],
      ['Flota', ['Vehículos /vehicles', 'Conductores /drivers', 'Mantenimiento /maintenance']],
      ['Analizar', ['Reportes /reports']],
    ],
  );
  assert.deepEqual(navFooter.map((item) => `${item.label} ${item.path}`), [
    'Soporte /support',
    'Perfil /profile',
    'Configuración /settings',
  ]);
});

test('ninguna entrada apunta a una pantalla que todavía no existe (R12.2)', () => {
  const routes = readFileSync(new URL('../src/routes/index.tsx', import.meta.url), 'utf8');
  const items = [...navGroups.flatMap((group) => group.items), ...navFooter];
  for (const item of items) assert.match(routes, new RegExp(`path="${item.path}"`), item.path);
  assert.ok(items.some((item) => item.path === '/dispatch'));
  const labels = items.map((item) => item.label);
  assert.ok(!labels.includes('SmartVision IA') && !labels.includes('Historial de Análisis'));
});

test('la pantalla de destino se llama como su entrada: "Evidencias" ya no abre "Historial de Análisis"', () => {
  const page = readFileSync(new URL('../src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /title="Evidencias"/);
  assert.doesNotMatch(page, /title="Historial de Análisis"/);
});

test('la entrada activa casa con la ruta y sus subrutas, no con un prefijo suelto', () => {
  const find = (label) => [...navGroups.flatMap((group) => group.items), ...navFooter].find((item) => item.label === label);
  assert.equal(isNavItemActive(find('Reportes'), '/reports'), true);
  assert.equal(isNavItemActive(find('Reportes'), '/reports/42'), true);
  assert.equal(isNavItemActive(find('Soporte'), '/support/7'), true);
  assert.equal(isNavItemActive(find('Alertas IA'), '/alerts'), true, '/alerts es el alias antiguo de la bandeja');
  assert.equal(isNavItemActive(find('Alertas IA'), '/smartvisionx'), false);
  assert.equal(isNavItemActive(find('Rutas'), '/routes-archive'), false);
});

test('el menú pinta un h2 por grupo dentro de la navegación principal', () => {
  const html = sidebarAt('/dashboard');
  assert.match(html, /<nav aria-label="Principal"/);
  assert.equal(count(html, '<h2'), navGroups.length);
  for (const group of navGroups) assert.match(html, new RegExp(`<h2[^>]*>${group.label}</h2>`));
  assert.match(html, /<nav aria-label="Cuenta y ayuda"/);
  assert.match(html, />Cerrar sesión</);
});

test('la entrada activa lleva aria-current, peso y barra lateral además del color (R12.3)', () => {
  const html = sidebarAt('/evidence-analyses?evidenceId=ev-1');
  assert.equal(count(html, 'aria-current="page"'), 1);
  const active = html.match(/<a[^>]*aria-current="page"[^>]*>.*?<\/a>/)?.[0] ?? '';
  assert.match(active, /href="\/evidence-analyses"/);
  assert.match(active, />Evidencias</);
  assert.match(active, /font-semibold/);
  assert.match(active, /before:bg-/, 'barra lateral');
  const inactive = html.match(/<a[^>]*href="\/incidents"[^>]*>/)?.[0] ?? '';
  assert.doesNotMatch(inactive, /aria-current|font-semibold|before:bg-/);

  const alias = sidebarAt('/alerts?alertId=a-1');
  assert.match(alias.match(/<a[^>]*aria-current="page"[^>]*>.*?<\/a>/)?.[0] ?? '', />Alertas IA</);
});

test('menú solo con tokens y sin palabras sin tilde (R1.5, R3.5)', () => {
  for (const file of NAV_FILES) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.deepEqual(source.split('\n').filter((line) => RAW_PALETTE.test(line)), [], file);
    assert.ok(MIGRATED_FILES.includes(file), file);
  }
  assert.deepEqual(checkFiles(NAV_FILES), []);
});

// R12.4 — de 1024 a 1920 px sin scroll horizontal de página.

test('el layout usa una columna compacta y main puede encogerse (R12.4)', () => {
  const html = renderToStaticMarkup(
    createElement(DashboardShell, { sidebar: createElement('aside', null, 'menú'), header: createElement('header', null, 'barra') },
      createElement('p', null, 'contenido')),
  );
  const root = html.match(/^<div class="([^"]+)"/)?.[1] ?? '';
  assert.match(root, /\bgrid\b/);
  assert.match(root, /md:grid-cols-\[12rem_minmax\(0,1fr\)\]/);
  assert.match(root, /xl:grid-cols-\[16rem_minmax\(0,1fr\)\]/);
  assert.match(root, /\bbg-canvas\b/);
  assert.match(html, /^<div[^>]*><aside>menú<\/aside><div class="[^"]*\bmin-w-0\b[^"]*"><header>barra<\/header><main class="[^"]*\bmin-w-0\b[^"]*"><p>contenido<\/p><\/main>/);
});

test('el menú ocupa la columna entera y desplaza su lista si no cabe en alto', () => {
  const html = sidebarAt('/dashboard');
  const aside = html.match(/^<aside class="([^"]+)"/)?.[1] ?? '';
  assert.match(aside, /\bh-full\b/);
  assert.match(aside, /\bmin-h-0\b/);
  assert.doesNotMatch(aside, /\bw-64\b|min-h-screen/, 'el ancho lo fija la columna del layout');
  assert.match(html, /<nav aria-label="Principal" class="[^"]*\bmin-h-0\b[^"]*\boverflow-y-auto\b/);
});

test('el layout solo usa tokens', () => {
  const source = readFileSync(new URL('../src/components/layouts/DashboardLayout.tsx', import.meta.url), 'utf8');
  assert.deepEqual(source.split('\n').filter((line) => RAW_PALETTE.test(line)), []);
  assert.ok(MIGRATED_FILES.includes('src/components/layouts/DashboardLayout.tsx'));
  assert.deepEqual(checkFiles(['src/components/layouts/DashboardLayout.tsx']), []);
});
