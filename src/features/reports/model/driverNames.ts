export function driverLabel(driverId: string | number, index: Map<string, string>): string {
  return index.get(String(driverId)) ?? `Conductor #${driverId}`;
}
