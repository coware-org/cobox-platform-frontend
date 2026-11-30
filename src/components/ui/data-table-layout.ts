/**
 * Reglas de la `DataTable` que no son componentes (ux-foundations R7): las prioridades de las
 * columnas y el texto de la paginación. Aparte para que el componente se recargue en caliente.
 */
import { formatNumber } from '../../lib/format.ts';

export type ColumnPriority = 1 | 2 | 3;

/**
 * Ancho de contenedor por debajo del cual se oculta cada prioridad (container queries de Tailwind 4,
 * `@container` en el envoltorio de la tabla). Medidos con la bandeja de Alertas IA: con el menú de
 * 16 rem, a 1280 px de ventana caben las de prioridad 1 y 2, y las de prioridad 3 a partir de unos
 * 1600 px. Las clases van escritas enteras para que Tailwind las genere.
 */
export const PRIORITY_HIDDEN_BELOW_REM: Record<ColumnPriority, number | null> = { 1: null, 2: 56, 3: 80 };
export const PRIORITY_CLASSES: Record<ColumnPriority, string> = {
  1: '',
  2: '@max-4xl:hidden',
  3: '@max-7xl:hidden',
};

/** Texto de la paginación: "Mostrando 21–40 de 45". */
export function pageSummary(pageIndex: number, pageSize: number, total: number): string {
  if (total <= 0) return 'Mostrando 0 de 0';
  const from = Math.min(pageIndex * pageSize + 1, total);
  const to = Math.min((pageIndex + 1) * pageSize, total);
  return `Mostrando ${formatNumber(from)}–${formatNumber(to)} de ${formatNumber(total)}`;
}

/** Para el test de layout: las columnas visibles con un contenedor de `widthRem`. */
export function visibleAtWidth(priority: ColumnPriority | undefined, widthRem: number): boolean {
  const below = PRIORITY_HIDDEN_BELOW_REM[priority ?? 1];
  return below === null || widthRem >= below;
}
