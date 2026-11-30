import axe from 'axe-core';
import { JSDOM } from 'jsdom';

// axe-core 4.10.2 sobre HTML de SSR, en jsdom (ux-foundations R14.1, [D1]). Las mismas reglas que
// en Chrome (`05` §4.3) salvo `color-contrast`: jsdom no calcula estilos, así que el contraste lo
// cubren `ux-tokens.test.ts` y la pasada manual en Chrome.

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const BLOCKING = new Set(['critical', 'serious']);

/**
 * Las infracciones `critical` y `serious` de `html`, como `regla: destino` legibles. La página va
 * dentro de `<main>`, como en `DashboardLayout`, en un documento con idioma y título.
 */
export async function axeBlockingViolations(html) {
  const dom = new JSDOM(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>CoBox</title></head><body><main>${html}</main></body></html>`,
    { runScripts: 'outside-only', pretendToBeVisual: true },
  );
  try {
    dom.window.eval(axe.source);
    const results = await dom.window.axe.run(dom.window.document, {
      runOnly: { type: 'tag', values: AXE_TAGS },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    // Array.from: un array de este realm, no del de jsdom (assert.deepEqual compara prototipos).
    return Array.from(results.violations)
      .filter((violation) => BLOCKING.has(violation.impact))
      .flatMap((violation) => violation.nodes.map((node) => `${violation.id} (${violation.impact}): ${node.target.join(' ')}`));
  } finally {
    dom.window.close();
  }
}
