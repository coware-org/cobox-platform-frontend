/**
 * Tokens de diseño (ux-foundations R1). Son los mismos valores que el `@theme` de
 * `src/styles/index.css`; `tests/ux-tokens.test.ts` comprueba que coinciden y calcula sus
 * contrastes. Cambiar un color es cambiarlo en los dos sitios y que el test siga en verde.
 *
 * Los componentes usan las utilidades de Tailwind que generan (`text-status-critical-fg`,
 * `bg-surface`, `border-border-control`…); este objeto existe para los tests y para lo que no
 * puede leer CSS (por ejemplo, el color de una gráfica).
 */

/** Superficies, texto, bordes, marca y foco (`--color-<clave>`). */
export const COLOR_TOKENS = {
  canvas: '#F8FAFC',
  surface: '#FFFFFF',
  'surface-muted': '#F2F4F7',
  text: '#0F172A',
  'text-muted': '#475467',
  border: '#E2E8F0',
  'border-control': '#7B8798',
  brand: '#0F766E',
  'brand-hover': '#0B5F59',
  'brand-subtle': '#DFF6F1',
  focus: '#0F766E',
} as const;

/** Fondos contra los que se mide el contraste: tarjeta, página y superficie apagada. */
export const BACKGROUNDS = {
  surface: COLOR_TOKENS.surface,
  canvas: COLOR_TOKENS.canvas,
  'surface-muted': COLOR_TOKENS['surface-muted'],
} as const;

/** Los seis tonos de estado, en su orden de gravedad. */
export const TONES = ['critical', 'warning', 'info', 'ok', 'neutral', 'unavailable'] as const;
export type Tone = (typeof TONES)[number];

export type ToneColors = {
  /** Texto e icono: 4,5:1 como mínimo. */
  fg: string;
  /** Marca no textual (segmento, punto, barra de un KPI): 3:1 como mínimo. */
  fill: string;
  /** Fondo del badge o del chip. */
  bg: string;
  /** Borde del badge: decorativo, porque el badge ya lleva texto e icono. */
  border: string;
};

/** `--color-status-<tono>-<parte>`. Valores de 01 §6 (`diagnostico-ui-2026-11-29`). */
export const STATUS_TONES: Record<Tone, ToneColors> = {
  critical: { fg: '#B42318', fill: '#D92D20', bg: '#FEF3F2', border: '#FECDCA' },
  warning: { fg: '#B54708', fill: '#DC6803', bg: '#FFFAEB', border: '#FEDF89' },
  info: { fg: '#175CD3', fill: '#1570EF', bg: '#EFF8FF', border: '#B2DDFF' },
  ok: { fg: '#067647', fill: '#079455', bg: '#ECFDF3', border: '#ABEFC6' },
  neutral: { fg: '#475467', fill: '#667085', bg: '#F2F4F7', border: '#D0D5DD' },
  // El borde va discontinuo; el rayado reutiliza ese gris (2,58:1, decorativo).
  unavailable: { fg: '#475467', fill: '#667085', bg: '#F9FAFB', border: '#98A2B3' },
};

/**
 * Forma de cada tono (nombre del icono de lucide-react). El color nunca va solo (R1.3):
 * con deuteranopía `critical` y `warning` casi no se distinguen por el relleno.
 * `info` usa `CircleDot` y no `Info`, que en un badge se lee como "más información".
 */
export const TONE_ICONS = {
  critical: 'OctagonAlert',
  warning: 'TriangleAlert',
  info: 'CircleDot',
  ok: 'CircleCheck',
  neutral: 'Circle',
  unavailable: 'CircleSlash',
} as const satisfies Record<Tone, string>;

/** Escala tipográfica única (R1.4). Nada por debajo de 12 px (`text-xs`). */
export const TYPE_SCALE = {
  pageTitle: 'text-2xl font-semibold text-text',
  sectionTitle: 'text-base font-semibold text-text',
  label: 'text-sm font-medium text-text',
  body: 'text-sm text-text',
  caption: 'text-xs text-text-muted',
  kpiValue: 'text-3xl font-semibold tabular-nums text-text',
  tableNumber: 'tabular-nums text-right',
} as const;

/** Un solo radio para tarjetas, controles y diálogos; los badges van en `rounded-full`. */
export const RADIUS = 'rounded-lg';

/** Las variables `--color-*` del `@theme`, tal como deben aparecer en `src/styles/index.css`. */
export function cssColorVariables(): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const [name, value] of Object.entries(COLOR_TOKENS)) {
    variables[`--color-${name}`] = value;
  }
  for (const tone of TONES) {
    for (const [part, value] of Object.entries(STATUS_TONES[tone])) {
      variables[`--color-status-${tone}-${part}`] = value;
    }
  }
  return variables;
}
