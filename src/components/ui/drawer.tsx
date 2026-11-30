import { useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useDismissableLayer } from '@/hooks/useDismissableLayer';
import { cn } from '@/utils';
import { CLOSE_BUTTON, CLOSE_LABEL, FOCUS_RING } from './tone';

export type DrawerWidth = 'sm' | 'md' | 'lg';

export type DrawerProps = {
  open: boolean;
  onClose: () => void;
  /** Nombre humano del objeto (placa, nombre de la ruta, tipo y fecha de la alerta), nunca un UUID (R8.2). */
  title: string;
  /** Estado, fecha o enlaces, bajo el título. */
  subtitle?: ReactNode;
  /** 24, 32 o 48 rem desde `md`; a pantalla completa por debajo. Por defecto `md`. */
  width?: DrawerWidth;
  /** Acciones del pie: fijo, no se desplaza con el contenido. */
  footer?: ReactNode;
  children: ReactNode;
  /** Clases extra del panel. Solo para el reexport temporal de `common/DetailDrawer`. */
  className?: string;
};

const DRAWER_WIDTHS: Record<DrawerWidth, string> = {
  sm: 'md:w-[24rem]',
  md: 'md:w-[32rem]',
  lg: 'md:w-[48rem]',
};

/**
 * Panel lateral único (ux-foundations R8.1): sustituye a `DetailDrawer` y a los paneles copiados.
 * `role="dialog"`, `aria-modal` y `aria-labelledby` en el panel; Escape y el foco los da
 * `useDismissableLayer`. Pulsar fuera del panel también lo cierra.
 */
export function Drawer({ open, onClose, title, subtitle, width = 'md', footer, children, className }: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useDismissableLayer(open, onClose, panelRef);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-text/30">
      {/* Velo: cierra con el puntero; con el teclado, Escape o "Cerrar". */}
      <div className="flex-1" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'flex h-full w-full flex-col overflow-hidden bg-surface shadow-xl focus:outline-none',
          DRAWER_WIDTHS[width],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-text">
              {title}
            </h2>
            {subtitle ? <div className="mt-1 text-xs text-text-muted">{subtitle}</div> : null}
          </div>
          <button type="button" onClick={onClose} className={CLOSE_BUTTON} aria-label={CLOSE_LABEL}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Enfocable: sin un enlace dentro, el teclado no podría desplazar un detalle largo (WCAG 2.1.1). */}
        <div tabIndex={0} className={`${FOCUS_RING} min-h-0 flex-1 space-y-6 overflow-y-auto p-5`}>{children}</div>

        {footer ? <div className="border-t border-border bg-surface p-5">{footer}</div> : null}
      </div>
    </div>
  );
}

export type DrawerSectionProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
};

/** Bloque con título dentro de un `Drawer` ("Contexto operativo", "Historial"…). */
export function DrawerSection({ title, description, actions, children }: DrawerSectionProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-brand">{title}</h3>
          {description ? <p className="mt-1 text-xs text-text-muted">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
