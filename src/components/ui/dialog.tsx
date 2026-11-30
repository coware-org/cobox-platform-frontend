import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { X } from 'lucide-react';
import { useDismissableLayer } from '@/hooks/useDismissableLayer';
import { cn } from '@/utils';
import { CLOSE_BUTTON, CLOSE_LABEL } from './tone';

export type DialogSize = 'sm' | 'md' | 'lg';

export type DialogProps = {
  open: boolean;
  /** Nombre del diálogo: es su `h2` y su nombre accesible (`aria-labelledby`). */
  title: string;
  children: ReactNode;
  onClose: () => void;
  /** Una frase bajo el título; se enlaza con `aria-describedby`. */
  description?: string;
  /** 28, 36 o 48 rem de ancho máximo. Por defecto `lg`, el más parecido al ancho anterior (42 rem). */
  size?: DialogSize;
  /** Acciones del pie: fijo, no se desplaza con el contenido. */
  footer?: ReactNode;
  /** `alertdialog` para confirmaciones que interrumpen (borrar, cancelar). */
  role?: 'dialog' | 'alertdialog';
  /** Control que recibe el foco al abrir; si no, el propio panel (o el campo con `autoFocus`). */
  initialFocus?: RefObject<HTMLElement | null>;
};

const DIALOG_SIZES: Record<DialogSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
};

/**
 * Diálogo modal único (ux-foundations R8.1): `role`, `aria-modal`, `aria-labelledby` y pie fijo.
 * Escape y el foco (entrar al abrir, volver al disparador al cerrar) los da `useDismissableLayer`.
 */
export function Dialog({
  open,
  title,
  children,
  onClose,
  description,
  size = 'lg',
  footer,
  role = 'dialog',
  initialFocus,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useDismissableLayer(open, onClose, panelRef);

  // Va después del hook: el panel ya tiene el foco y aquí se pasa al control indicado.
  useEffect(() => {
    if (open) initialFocus?.current?.focus({ preventScroll: true });
  }, [open, initialFocus]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-text/40 p-4">
      <div
        ref={panelRef}
        tabIndex={-1}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          'flex max-h-[calc(100dvh-2rem)] w-full flex-col rounded-lg bg-surface shadow-xl focus:outline-none',
          DIALOG_SIZES[size],
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-text">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button type="button" className={CLOSE_BUTTON} onClick={onClose} aria-label={CLOSE_LABEL}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
