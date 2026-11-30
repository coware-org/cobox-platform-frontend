import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDismissableLayer } from '../src/hooks/useDismissableLayer.ts';

type Listener = (event: { key: string; defaultPrevented: boolean; preventDefault: () => void }) => void;

function fakeDocument() {
  const listeners = new Set<Listener>();
  const doc = {
    activeElement: null as unknown,
    addEventListener: (_type: 'keydown', listener: Listener) => listeners.add(listener),
    removeEventListener: (_type: 'keydown', listener: Listener) => listeners.delete(listener),
    press(key: string) {
      const event = { key, defaultPrevented: false, preventDefault() { event.defaultPrevented = true; } };
      for (const listener of [...listeners]) listener(event);
      return event;
    },
    listeners,
  };
  return doc;
}

function element(doc: ReturnType<typeof fakeDocument>, name: string, children: unknown[] = []) {
  const node = {
    name,
    isConnected: true,
    focused: 0,
    focus() { node.focused += 1; doc.activeElement = node; },
    contains: (other: unknown) => other === node || children.includes(other),
  };
  return node;
}

test('Escape cierra la capa abierta y otras teclas no', () => {
  const doc = fakeDocument();
  let closed = 0;
  const release = openDismissableLayer(doc, () => { closed += 1; });
  doc.press('Enter');
  assert.equal(closed, 0);
  const event = doc.press('Escape');
  assert.equal(closed, 1);
  assert.equal(event.defaultPrevented, true);
  release();
  doc.press('Escape');
  assert.equal(closed, 1, 'al cerrarse deja de escuchar');
  assert.equal(doc.listeners.size, 0);
});

test('al abrirse lleva el foco a la capa y al cerrarse lo devuelve al disparador', () => {
  const doc = fakeDocument();
  const trigger = element(doc, 'trigger');
  trigger.focus();
  const panel = element(doc, 'panel');
  const release = openDismissableLayer(doc, () => {}, panel);
  assert.equal(doc.activeElement, panel);
  release();
  assert.equal(doc.activeElement, trigger);
  assert.equal(trigger.focused, 2);
});

test('no roba el foco a un campo con autoFocus dentro de la capa', () => {
  const doc = fakeDocument();
  const input = element(doc, 'input');
  const panel = element(doc, 'panel', [input]);
  input.focus();
  openDismissableLayer(doc, () => {}, panel)();
  assert.equal(panel.focused, 0);
});

test('con capas anidadas Escape cierra solo la de arriba', () => {
  const doc = fakeDocument();
  const closed: string[] = [];
  const drawerTrigger = element(doc, 'row');
  drawerTrigger.focus();
  const releaseDrawer = openDismissableLayer(doc, () => closed.push('drawer'));
  const dialogTrigger = element(doc, 'resolve');
  dialogTrigger.focus();
  const releaseDialog = openDismissableLayer(doc, () => closed.push('dialog'));

  doc.press('Escape');
  assert.deepEqual(closed, ['dialog']);
  releaseDialog();
  assert.equal(doc.activeElement, dialogTrigger);

  doc.press('Escape');
  assert.deepEqual(closed, ['dialog', 'drawer']);
  releaseDrawer();
  assert.equal(doc.activeElement, drawerTrigger);
});

test('un Escape ya atendido (por ejemplo por un select) no cierra la capa', () => {
  const doc = fakeDocument();
  let closed = 0;
  const release = openDismissableLayer(doc, () => { closed += 1; });
  doc.listeners.forEach((listener) => listener({ key: 'Escape', defaultPrevented: true, preventDefault() {} }));
  assert.equal(closed, 0);
  release();
});

test('no devuelve el foco a un disparador que ya no está en la página', () => {
  const doc = fakeDocument();
  const trigger = element(doc, 'trigger');
  trigger.focus();
  const release = openDismissableLayer(doc, () => {});
  trigger.isConnected = false;
  release();
  assert.equal(trigger.focused, 1);
});
