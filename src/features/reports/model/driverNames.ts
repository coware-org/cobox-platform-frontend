/** `buildDriverNameIndex` vive en `lib/domain/entities.ts` (ux-foundations R11.2); se reexporta mientras dure la migración. */
export { buildDriverNameIndex, type DriverIdentity, type UserIdentity } from '../../../lib/domain/entities.ts';

export function driverLabel(driverId: string | number, index: Map<string, string>): string {
  return index.get(String(driverId)) ?? `Conductor #${driverId}`;
}
