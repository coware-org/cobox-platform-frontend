/**
 * Teclado de `EntitySelect` (patrón combobox con lista de ARIA 1.2), como función pura para
 * probarlo sin DOM. `dirty` indica que el texto es lo que escribe el gestor y no el nombre elegido.
 */
export type ComboboxState = { open: boolean; dirty: boolean; query: string; active: number };

export const CLOSED: ComboboxState = { open: false, dirty: false, query: '', active: -1 };

export type ComboboxEvent =
  | { type: 'type'; query: string; count: number }
  | { type: 'key'; key: string; count: number }
  | { type: 'toggle'; count: number }
  | { type: 'close' };

/** `select`: índice de la opción elegida. `handled`: la tecla es del combobox (preventDefault). */
export type ComboboxOutcome = { state: ComboboxState; select?: number; handled: boolean };

const first = (count: number) => (count > 0 ? 0 : -1);
const last = (count: number) => count - 1;

export function comboboxStep(state: ComboboxState, event: ComboboxEvent): ComboboxOutcome {
  switch (event.type) {
    case 'type':
      return { state: { open: true, dirty: true, query: event.query, active: first(event.count) }, handled: true };
    case 'toggle':
      return { state: state.open ? CLOSED : { ...state, open: true, active: -1 }, handled: true };
    case 'close':
      return { state: CLOSED, handled: false };
    case 'key':
      break;
  }

  const { key, count } = event;
  if (key === 'ArrowDown') {
    if (!state.open || count === 0) return { state: { ...state, open: true, active: first(count) }, handled: true };
    return { state: { ...state, active: (state.active + 1) % count }, handled: true };
  }
  if (key === 'ArrowUp') {
    if (!state.open || count === 0) return { state: { ...state, open: true, active: last(count) }, handled: true };
    return { state: { ...state, active: state.active <= 0 ? last(count) : state.active - 1 }, handled: true };
  }
  if (key === 'Enter' && state.open && state.active >= 0 && state.active < count) {
    return { state: CLOSED, select: state.active, handled: true };
  }
  // Escape con la lista abierta solo la cierra; cerrada, sigue hasta el diálogo que la contiene.
  if (key === 'Escape' && state.open) return { state: CLOSED, handled: true };
  if (key === 'Tab') return { state: CLOSED, handled: false };
  return { state, handled: false };
}
