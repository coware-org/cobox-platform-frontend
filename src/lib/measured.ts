/**
 * Un dato que se muestra al gestor (ux-foundations R5.3). Un null del backend nunca se pinta
 * como 0: es `not_measured` (se debía medir y no hay dato) o `not_applicable` (no tiene sentido
 * medirlo), siempre con motivo. Nació en el análisis de IA (Ola 1, R10.2) y ahora lo usan todas
 * las pantallas.
 */
export type Measured<T> =
  | { kind: 'value'; value: T }
  | { kind: 'not_measured'; reason: string }
  | { kind: 'not_applicable'; reason: string };

export const value = <T>(item: T): Measured<T> => ({ kind: 'value', value: item });
export const notMeasured = <T>(reason: string): Measured<T> => ({ kind: 'not_measured', reason });
export const notApplicable = <T>(reason: string): Measured<T> => ({ kind: 'not_applicable', reason });

/** Texto de una métrica: el valor formateado, o "No medido" / "No aplica" con su motivo aparte. */
export function measuredText<T>(item: Measured<T>, format: (value: T) => string): string {
  if (item.kind === 'value') return format(item.value);
  return item.kind === 'not_applicable' ? 'No aplica' : 'No medido';
}
