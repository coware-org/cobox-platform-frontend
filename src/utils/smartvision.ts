import type { DegradedSection } from '@/types';

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function textField(source: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

export function numberField(source: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

export function degradedSections(value: unknown): DegradedSection[] {
  const sections = record(value).degradedSections;
  return Array.isArray(sections) ? sections.filter((section) => {
    const item = record(section);
    return typeof item.section === 'string' && typeof item.reason === 'string';
  }) : [];
}

export function resourceList(data: unknown, key: string): unknown[] {
  if (Array.isArray(data)) return data;
  const outer = record(data);
  for (const name of [key, 'value', 'data']) {
    if (Array.isArray(outer[name])) return outer[name] as unknown[];
  }
  throw new Error('La respuesta del listado de SmartVision tiene un formato inválido.');
}

/**
 * Conductor, ruta, vehiculo y pedido de una fila o detalle. Lee primero `context`
 * (`OperationalContextResource`, el mismo objeto en alerta, analisis e incidente) y despues los
 * campos `driver`/`route`/`vehicle`/`order` que el BFF mantiene por compatibilidad.
 */
export function operationalContext(outer: Record<string, unknown>, source: Record<string, unknown>) {
  const context = record(outer.context);
  const contextDriver = record(context.driver);
  const contextRoute = record(context.route);
  const contextVehicle = record(context.vehicle);
  const contextOrder = record(context.order);
  const driver = record(outer.driver);
  const route = record(outer.route);
  const vehicle = record(outer.vehicle);
  const order = record(outer.order);
  return {
    driverId: numberField(contextDriver, 'id') ?? numberField(source, 'driverId') ?? numberField(driver, 'id'),
    driverName: textField(contextDriver, 'displayName', 'email') ?? textField(driver, 'fullName', 'email') ?? textField(source, 'driverName'),
    routeId: numberField(contextRoute, 'id') ?? numberField(source, 'routeId') ?? numberField(route, 'id'),
    routeTitle: textField(contextRoute, 'title') ?? textField(route, 'title') ?? textField(source, 'routeTitle'),
    vehicleId: numberField(contextVehicle, 'id') ?? numberField(vehicle, 'id') ?? numberField(route, 'vehicleId') ?? numberField(source, 'vehicleId'),
    vehiclePlate: textField(contextVehicle, 'plateNumber') ?? textField(vehicle, 'plateNumber', 'plate') ?? textField(source, 'vehiclePlate'),
    orderId: numberField(contextOrder, 'id') ?? numberField(source, 'orderId') ?? numberField(order, 'id'),
    orderLabel: textField(contextOrder, 'label') ?? textField(source, 'orderLabel') ?? textField(order, 'addressLine'),
  };
}

/** Secciones degradadas de la fila mas las de su `context`, sin repetir. */
export function rowDegradedSections(outer: Record<string, unknown>): DegradedSection[] {
  return uniqueDegradedSections([...degradedSections(outer), ...degradedSections(outer.context)]);
}

export function uniqueDegradedSections(sections: DegradedSection[]): DegradedSection[] {
  return [...new Map(sections.map((section) => [JSON.stringify([section.section, section.reason]), section])).values()];
}
