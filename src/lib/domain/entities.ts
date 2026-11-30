/**
 * Nombres humanos de los objetos del dominio (ux-foundations R11). Solo lógica pura: este módulo
 * se importa desde `node:test` sin Vite, así que no importa servicios ni alias `@/`.
 */

/** Conductor de fleet y usuario de iam: solo los campos que sirven para nombrar. */
export type DriverIdentity = { id: string; email: string | null };
export type UserIdentity = { email: string | null; firstName: string | null; lastName: string | null };

/** driverId -> nombre visible. Se cruza por correo sin distinguir mayúsculas. */
export function buildDriverNameIndex(drivers: DriverIdentity[], users: UserIdentity[]): Map<string, string> {
  const namesByEmail = new Map<string, string>();
  for (const user of users) {
    const email = user.email?.trim().toLowerCase();
    const name = [user.firstName, user.lastName].map((part) => part?.trim() ?? '').filter(Boolean).join(' ');
    if (email && name) namesByEmail.set(email, name);
  }
  const index = new Map<string, string>();
  for (const driver of drivers) {
    const email = driver.email?.trim();
    const name = (email && namesByEmail.get(email.toLowerCase())) || email;
    if (name) index.set(String(driver.id), name);
  }
  return index;
}
