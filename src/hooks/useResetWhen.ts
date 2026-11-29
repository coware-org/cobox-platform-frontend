import { useState } from 'react';

/** Compara dependencias por identidad, igual que los arrays de dependencias de React. */
export function depsChanged(previous: readonly unknown[], next: readonly unknown[]): boolean {
  return previous.length !== next.length || previous.some((value, index) => !Object.is(value, next[index]));
}

/**
 * Reinicia estado local cuando cambian `deps` mientras `active` es verdadero (por ejemplo, al abrir
 * un diálogo o al cambiar el registro que edita).
 *
 * Sustituye al patrón `useEffect(() => { if (open) setX(...) }, [open, ...])`, que pinta un frame
 * con los valores viejos y re-renderiza en cascada (regla `react-hooks/set-state-in-effect`). Es el
 * patrón documentado por React de ajustar estado durante el render: el reinicio ocurre antes de
 * pintar. No se ejecuta en el montaje, así que el estado inicial del componente debe coincidir con
 * lo que haría el reinicio.
 */
export function useResetWhen(active: boolean, deps: readonly unknown[], reset: () => void) {
  const [previous, setPrevious] = useState<{ active: boolean; deps: readonly unknown[] }>(() => ({ active, deps }));
  if (previous.active !== active || depsChanged(previous.deps, deps)) {
    setPrevious({ active, deps });
    if (active) reset();
  }
}
