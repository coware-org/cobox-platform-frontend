/**
 * El responsable elegido en `EntitySelect` (un id de usuario de iam en texto) como el número que
 * espera incident-service. Lógica pura para los dos diálogos que lo piden.
 */
export type ResponsiblePick = { ok: true; id: number } | { ok: false; error: string };

export function responsibleUserId(value: string | null | undefined): ResponsiblePick {
  if (!value?.trim()) return { ok: false, error: 'Elige a la persona responsable.' };
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: 'Esa persona no tiene un perfil válido en CoBox. Elige otra.' };
  }
  return { ok: true, id };
}
