/**
 * Carga de la ruta frente a la capacidad del vehiculo. Un peso o una capacidad
 * nulos nunca se tratan como 0: dejan el resultado en "desconocido", porque el
 * backend no puede validar ese caso (`Vehicle.hasCapacityFor` con nulos).
 */
export type RouteLoad =
  | { kind: 'NO_VEHICLE'; loadKg: number | null }
  | { kind: 'UNKNOWN'; loadKg: number | null; capacityKg: number | null; missingWeightOrderIds: string[] }
  | { kind: 'KNOWN'; loadKg: number; capacityKg: number; exceeded: boolean };

export type RouteLoadInput = {
  routeOrderIds: readonly string[];
  finishedOrderIds: readonly string[];
  selectedOrderIds: readonly string[];
  orders: readonly { id: string; weightKg: number | null | undefined }[];
  /** `undefined` = la ruta no tiene vehiculo; `null` = vehiculo con capacidad desconocida. */
  capacityKg: number | null | undefined;
};

function isKnownNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function routeLoad(input: RouteLoadInput): RouteLoad {
  const finished = new Set(input.finishedOrderIds);
  // Las ordenes de la ruta se cuentan siempre: deseleccionarlas no las quita.
  const pendingIds = [...new Set([...input.routeOrderIds, ...input.selectedOrderIds])].filter((id) => !finished.has(id));
  const weightById = new Map(input.orders.map((order) => [order.id, order.weightKg]));

  const missingWeightOrderIds: string[] = [];
  let sum = 0;
  for (const id of pendingIds) {
    const weight = weightById.get(id);
    if (isKnownNumber(weight)) sum += weight;
    else missingWeightOrderIds.push(id);
  }

  const loadKg = missingWeightOrderIds.length === 0 ? sum : null;

  if (input.capacityKg === undefined) return { kind: 'NO_VEHICLE', loadKg };

  if (loadKg === null || !isKnownNumber(input.capacityKg)) {
    return { kind: 'UNKNOWN', loadKg, capacityKg: isKnownNumber(input.capacityKg) ? input.capacityKg : null, missingWeightOrderIds };
  }

  return { kind: 'KNOWN', loadKg, capacityKg: input.capacityKg, exceeded: loadKg > input.capacityKg };
}
