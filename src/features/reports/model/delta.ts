import type { ReportUnit } from '../types/index.ts';

/** points: la diferencia es en puntos porcentuales (tasas); relative es null si la base es 0. */
export type Delta = { absolute: number; relative: number | null; points: boolean };

export function computeDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
  unit: ReportUnit,
): Delta | null {
  if (current == null || previous == null) return null;
  const absolute = round(current - previous);
  if (unit === 'pct') return { absolute, relative: null, points: true };
  const relative = previous === 0 ? null : round(((current - previous) / Math.abs(previous)) * 100);
  return { absolute, relative, points: false };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
