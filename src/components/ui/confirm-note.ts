/** La nota de un `ConfirmDialog` (ux-foundations R8.3): Resolver, Reabrir, Cancelar… */
export type ConfirmNote = {
  label: string;
  required: boolean;
  minLength?: number;
  maxLength?: number;
  help?: string;
};

export type ConfirmNoteResult = { ok: true; note: string | undefined } | { ok: false; error: string };

/**
 * Valida la nota sin espacios sobrantes. Vacía y opcional es válida (`note: undefined`); los
 * mensajes dicen qué falta, para pintarse bajo el campo.
 */
export function validateConfirmNote(value: string, note: ConfirmNote): ConfirmNoteResult {
  const trimmed = value.trim();
  if (!trimmed) {
    return note.required ? { ok: false, error: 'Escribe una nota para continuar.' } : { ok: true, note: undefined };
  }
  if (note.minLength && trimmed.length < note.minLength) {
    return { ok: false, error: `La nota debe tener al menos ${note.minLength} caracteres.` };
  }
  if (note.maxLength && trimmed.length > note.maxLength) {
    return { ok: false, error: `La nota no puede tener más de ${note.maxLength} caracteres.` };
  }
  return { ok: true, note: trimmed };
}
