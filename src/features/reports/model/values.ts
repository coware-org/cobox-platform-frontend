import type { ReportValue } from '../types/index.ts';

type Dims = Record<string, string | number>;

/** Clave canonica de dims: el mismo objeto con las claves en otro orden da la misma clave. */
export function dimsKey(dims: Dims): string {
  return JSON.stringify(Object.keys(dims).sort().map((key) => [key, dims[key]]));
}

export type ValueIndex = Map<string, ReportValue>;

function valueKey(offset: number, metric: string, dims: Dims): string {
  return `${offset}|${metric}|${dimsKey(dims)}`;
}

export function indexValues(values: ReportValue[]): ValueIndex {
  return new Map(values.map((value) => [valueKey(value.periodOffset, value.metric, value.dims), value]));
}

/**
 * `undefined` = la fila no vino en el run; `null` = vino, pero el valor no se conoce.
 * La diferencia importa: una dimension ausente es cero, un valor nulo es "No disponible".
 */
export function metricValue(index: ValueIndex, metric: string, offset = 0, dims: Dims = {}): number | null | undefined {
  const value = index.get(valueKey(offset, metric, dims));
  return value === undefined ? undefined : value.value;
}

export function hasOffset(values: ReportValue[], offset: number): boolean {
  return values.some((value) => value.periodOffset === offset);
}

/** Filas de una metrica desglosada por una sola dimension, en el offset dado. */
export function dimensionRows(values: ReportValue[], metric: string, dimension: string, offset = 0) {
  return values
    .filter((value) => value.periodOffset === offset && value.metric === metric)
    .filter((value) => Object.keys(value.dims).length === 1 && dimension in value.dims)
    .map((value) => ({ key: String(value.dims[dimension]), value: value.value }));
}
