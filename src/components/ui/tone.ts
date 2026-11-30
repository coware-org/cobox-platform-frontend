/**
 * Clases de Tailwind de cada tono (ux-foundations R1). Tailwind solo genera las utilidades que
 * aparecen escritas enteras en el código, así que se declaran aquí una vez y las primitivas las
 * reutilizan. Solo tokens: ni hex ni paleta cruda (R1.5).
 */
import { Circle, CircleCheck, CircleDot, CircleSlash, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Tone } from '@/lib/tokens';

export type ToneClasses = {
  /** Texto e icono. */
  fg: string;
  /** Fondo del badge o del chip. */
  bg: string;
  /** Borde del badge (discontinuo en `unavailable`). */
  border: string;
  /** Barra izquierda de 4 px de un KPI con umbral. */
  bar: string;
  /** Relleno de un segmento de barra (`StatusBreakdown`). */
  fill: string;
};

export const TONE_CLASSES: Record<Tone, ToneClasses> = {
  critical: {
    fg: 'text-status-critical-fg',
    bg: 'bg-status-critical-bg',
    border: 'border-status-critical-border',
    bar: 'border-l-4 border-l-status-critical-fill',
    fill: 'bg-status-critical-fill',
  },
  warning: {
    fg: 'text-status-warning-fg',
    bg: 'bg-status-warning-bg',
    border: 'border-status-warning-border',
    bar: 'border-l-4 border-l-status-warning-fill',
    fill: 'bg-status-warning-fill',
  },
  info: {
    fg: 'text-status-info-fg',
    bg: 'bg-status-info-bg',
    border: 'border-status-info-border',
    bar: 'border-l-4 border-l-status-info-fill',
    fill: 'bg-status-info-fill',
  },
  ok: {
    fg: 'text-status-ok-fg',
    bg: 'bg-status-ok-bg',
    border: 'border-status-ok-border',
    bar: 'border-l-4 border-l-status-ok-fill',
    fill: 'bg-status-ok-fill',
  },
  neutral: {
    fg: 'text-status-neutral-fg',
    bg: 'bg-status-neutral-bg',
    border: 'border-status-neutral-border',
    bar: 'border-l-4 border-l-status-neutral-fill',
    fill: 'bg-status-neutral-fill',
  },
  unavailable: {
    fg: 'text-status-unavailable-fg',
    bg: 'bg-status-unavailable-bg',
    border: 'border-dashed border-status-unavailable-border',
    bar: 'border-l-4 border-dashed border-l-status-unavailable-fill',
    fill: 'bg-status-unavailable-fill',
  },
};

/** La forma de cada tono (`TONE_ICONS` de `lib/tokens.ts`): el color nunca va solo (R1.3). */
export const TONE_ICON: Record<Tone, LucideIcon> = {
  critical: OctagonAlert,
  warning: TriangleAlert,
  info: CircleDot,
  ok: CircleCheck,
  neutral: Circle,
  unavailable: CircleSlash,
};

/** Anillo de foco visible de 2 px con 2 px de separación. */
export const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** Botón secundario de las primitivas (Reintentar, Limpiar filtros…), solo con tokens. */
export const SECONDARY_ACTION = `inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border-control bg-surface px-3 text-sm font-medium text-text hover:bg-surface-muted ${FOCUS_RING}`;

/** Acción en línea dentro de un aviso. */
export const INLINE_ACTION = `inline-flex items-center gap-1 rounded font-medium text-brand underline underline-offset-2 hover:text-brand-hover ${FOCUS_RING}`;

/** "Cerrar" se etiqueta siempre igual en diálogos y paneles (R8.1); hoy hay tres textos. */
export const CLOSE_LABEL = 'Cerrar';

/** Botón de cerrar (solo icono) de la cabecera de un diálogo o panel. */
export const CLOSE_BUTTON = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text ${FOCUS_RING}`;

/** Campo de formulario (`Input`, `Select`, la nota de `ConfirmDialog`): borde de control 3:1 y error en rojo. */
export const CONTROL = 'h-10 rounded-lg border border-border-control bg-surface px-3 text-sm text-text outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-subtle aria-[invalid=true]:border-status-critical-fill disabled:cursor-not-allowed disabled:bg-surface-muted';
