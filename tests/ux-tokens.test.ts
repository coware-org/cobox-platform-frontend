import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as lucide from 'lucide-react';
import {
  BACKGROUNDS,
  COLOR_TOKENS,
  STATUS_TONES,
  TONES,
  TONE_ICONS,
  TYPE_SCALE,
  cssColorVariables,
} from '../src/lib/tokens.ts';

// R1.2 — luminancia relativa y contraste de WCAG 2.x, el mismo método que 01 §6.
function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.5;
const NON_TEXT = 3;

function themeVariables(): Record<string, string> {
  const css = readFileSync(new URL('../src/styles/index.css', import.meta.url), 'utf8');
  const block = /@theme\s*\{([\s\S]*?)\}/.exec(css);
  assert.ok(block, 'src/styles/index.css no tiene bloque @theme');
  const variables: Record<string, string> = {};
  for (const [, name, value] of block[1].matchAll(/(--color-[a-z-]+)\s*:\s*([^;]+);/g)) {
    variables[name] = value.trim().toUpperCase();
  }
  return variables;
}

function upper(map: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(map).map(([key, value]) => [key, value.toUpperCase()]));
}

test('el @theme y tokens.ts declaran los mismos colores (R1.1)', () => {
  assert.deepEqual(themeVariables(), upper(cssColorVariables()));
});

test('hay superficies, textos, bordes, marca, foco y los seis tonos con fg, fill, bg y border (R1.1)', () => {
  for (const key of ['canvas', 'surface', 'surface-muted', 'text', 'text-muted', 'border', 'border-control', 'brand', 'brand-hover', 'brand-subtle', 'focus'] as const) {
    assert.match(COLOR_TOKENS[key], /^#[0-9A-F]{6}$/i, key);
  }
  assert.deepEqual([...TONES], ['critical', 'warning', 'info', 'ok', 'neutral', 'unavailable']);
  for (const tone of TONES) {
    for (const part of ['fg', 'fill', 'bg', 'border'] as const) {
      assert.match(STATUS_TONES[tone][part], /^#[0-9A-F]{6}$/i, `${tone}.${part}`);
    }
  }
});

test('el texto principal y el secundario llegan a 4,5:1 sobre tarjeta, página y superficie apagada (R1.2)', () => {
  for (const key of ['text', 'text-muted'] as const) {
    for (const [name, background] of Object.entries(BACKGROUNDS)) {
      const ratio = contrast(COLOR_TOKENS[key], background);
      assert.ok(ratio >= TEXT, `${key} sobre ${name}: ${ratio.toFixed(2)}`);
    }
  }
});

test('el fg de cada tono llega a 4,5:1 sobre tarjeta, página y su propio bg (R1.2)', () => {
  for (const tone of TONES) {
    const { fg, bg } = STATUS_TONES[tone];
    for (const [name, background] of [['tarjeta', BACKGROUNDS.surface], ['página', BACKGROUNDS.canvas], ['su bg', bg]]) {
      const ratio = contrast(fg, background);
      assert.ok(ratio >= TEXT, `${tone}.fg sobre ${name}: ${ratio.toFixed(2)}`);
    }
  }
});

test('las marcas no textuales llegan a 3:1 sobre tarjeta y página: fill, borde de control y foco (R1.2)', () => {
  const marks: Array<[string, string]> = [
    ...TONES.map((tone): [string, string] => [`${tone}.fill`, STATUS_TONES[tone].fill]),
    ['border-control', COLOR_TOKENS['border-control']],
    ['focus', COLOR_TOKENS.focus],
  ];
  for (const [name, color] of marks) {
    for (const [backgroundName, background] of [['tarjeta', BACKGROUNDS.surface], ['página', BACKGROUNDS.canvas]]) {
      const ratio = contrast(color, background);
      assert.ok(ratio >= NON_TEXT, `${name} sobre ${backgroundName}: ${ratio.toFixed(2)}`);
    }
  }
});

test('la marca sirve de fondo con texto blanco y de texto sobre su tono suave (R1.2)', () => {
  const white = BACKGROUNDS.surface;
  assert.ok(contrast(white, COLOR_TOKENS.brand) >= TEXT);
  assert.ok(contrast(white, COLOR_TOKENS['brand-hover']) >= TEXT);
  assert.ok(contrast(COLOR_TOKENS.brand, COLOR_TOKENS['brand-subtle']) >= TEXT);
  assert.ok(contrast(COLOR_TOKENS.brand, BACKGROUNDS.canvas) >= TEXT);
});

test('el rojo del botón danger de hoy no pasa y el token que lo sustituye sí (ui/button.tsx:14)', () => {
  assert.ok(contrast('#EF4444', BACKGROUNDS.surface) < TEXT);
  assert.ok(contrast(STATUS_TONES.critical.fg, BACKGROUNDS.surface) >= TEXT);
});

test('cada tono lleva una forma propia de lucide, además del color (R1.3)', () => {
  const icons = TONES.map((tone) => TONE_ICONS[tone]);
  assert.equal(new Set(icons).size, TONES.length);
  for (const icon of icons) {
    assert.ok(icon in lucide, `lucide-react no exporta ${icon}`);
  }
});

test('la escala tipográfica es única, con la leyenda en 12 px como mínimo y cifras tabulares (R1.4)', () => {
  const classes = Object.values(TYPE_SCALE).join(' ');
  assert.doesNotMatch(classes, /text-\[(?:[0-9]|1[01])px\]/);
  assert.match(TYPE_SCALE.caption, /\btext-xs\b/);
  assert.match(TYPE_SCALE.kpiValue, /\btabular-nums\b/);
  assert.match(TYPE_SCALE.pageTitle, /\btext-2xl\b/);
});

// Informe de daltonismo (Machado 2009, severidad 1, en RGB lineal). Solo informa: no falla.
const SIMULATIONS: Record<string, number[]> = {
  protanopía: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopía: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopía: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function lab(linearRgb: number[]): [number, number, number] {
  const [r, g, b] = linearRgb.map((c) => Math.min(1, Math.max(0, c)));
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function simulated(hex: string, matrix: number[] | null): [number, number, number] {
  const linear = rgb(hex).map((c) => srgbToLinear(c / 255));
  if (!matrix) return lab(linear);
  return lab([0, 1, 2].map((row) => matrix[row * 3] * linear[0] + matrix[row * 3 + 1] * linear[1] + matrix[row * 3 + 2] * linear[2]));
}

test('informe: distancia ΔE76 entre los fill de los tonos con daltonismo (R1.3, solo informa)', (t) => {
  const tones = TONES.filter((tone) => tone !== 'unavailable');
  for (const [name, matrix] of [['visión normal', null], ...Object.entries(SIMULATIONS)] as Array<[string, number[] | null]>) {
    const pairs: string[] = [];
    for (let i = 0; i < tones.length; i += 1) {
      for (let j = i + 1; j < tones.length; j += 1) {
        const a = simulated(STATUS_TONES[tones[i]].fill, matrix);
        const b = simulated(STATUS_TONES[tones[j]].fill, matrix);
        const delta = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        pairs.push(`${tones[i]}/${tones[j]} ${delta.toFixed(1)}`);
      }
    }
    t.diagnostic(`${name}: ${pairs.join(' · ')}`);
  }
});
