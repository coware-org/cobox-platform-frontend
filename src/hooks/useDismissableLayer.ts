import { useEffect, useEffectEvent, type RefObject } from 'react';

type FocusTarget = {
  focus: (options?: FocusOptions) => void;
  isConnected?: boolean;
  contains?: (other: never) => boolean;
};

type EscapeEvent = { key: string; defaultPrevented: boolean; preventDefault: () => void };

/** Lo minimo de `document` que usa una capa; permite probar la logica sin DOM. */
export type LayerDocument = {
  activeElement: unknown;
  addEventListener: (type: 'keydown', listener: (event: EscapeEvent) => void) => void;
  removeEventListener: (type: 'keydown', listener: (event: EscapeEvent) => void) => void;
};

/** Capas abiertas en orden de apertura: Escape solo cierra la de arriba (dialogo sobre panel). */
const openLayers: object[] = [];

function isFocusTarget(value: unknown): value is FocusTarget {
  return typeof value === 'object' && value !== null && typeof (value as FocusTarget).focus === 'function';
}

/**
 * Abre una capa modal (dialogo o panel lateral): Escape llama a `onEscape`, el foco entra en
 * `container` (salvo que ya este dentro, por ejemplo por `autoFocus`) y, al cerrarla con la
 * funcion devuelta, vuelve al elemento que tenia el foco al abrirse si sigue en la pagina.
 */
export function openDismissableLayer(
  doc: LayerDocument,
  onEscape: () => void,
  container?: FocusTarget | null,
): () => void {
  const layer = {};
  const trigger = doc.activeElement;
  openLayers.push(layer);

  const onKeyDown = (event: EscapeEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (openLayers[openLayers.length - 1] !== layer) return;
    event.preventDefault();
    onEscape();
  };
  doc.addEventListener('keydown', onKeyDown);

  if (container && !container.contains?.(doc.activeElement as never)) {
    container.focus({ preventScroll: true });
  }

  return () => {
    doc.removeEventListener('keydown', onKeyDown);
    const index = openLayers.indexOf(layer);
    if (index >= 0) openLayers.splice(index, 1);
    if (isFocusTarget(trigger) && trigger.isConnected !== false) trigger.focus({ preventScroll: true });
  };
}

/**
 * Cierra con Escape y devuelve el foco al disparador mientras `open` sea verdadero. El contenedor
 * debe tener `tabIndex={-1}` para poder recibir el foco.
 */
export function useDismissableLayer(
  open: boolean,
  onClose: () => void,
  containerRef?: RefObject<HTMLElement | null>,
) {
  const onEscape = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    return openDismissableLayer(document, () => onEscape(), containerRef?.current);
  }, [open, containerRef]);
}
