import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, ReactNode } from 'react';
import { CircleCheck, OctagonAlert, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils';
import { ToastContext, toastDuration } from './toast-context';
import type { Toast, ToastType } from './toast-context';
import { FOCUS_RING, TONE_CLASSES } from './tone';

const APPEARANCE: Record<ToastType, { Icon: LucideIcon; className: string }> = {
  success: { Icon: CircleCheck, className: TONE_CLASSES.ok.fg },
  warning: { Icon: TriangleAlert, className: TONE_CLASSES.warning.fg },
  error: { Icon: OctagonAlert, className: TONE_CLASSES.critical.fg },
};

type ToastItemProps = { item: Toast; onDismiss: (id: number) => void };

function ToastItem({ item, onDismiss }: ToastItemProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef(toastDuration(item));
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) return undefined;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => onDismiss(item.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [paused, onDismiss, item.id]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
  };

  const { Icon, className } = APPEARANCE[item.type];
  const details = item.details ?? [];
  return (
    <div
      data-toast={item.type}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
      className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text shadow-xl"
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', className)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{item.title}</p>
        {details.length > 0 ? (
          <ul className="mt-1 space-y-0.5 text-xs text-text-muted">
            {details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Cerrar"
        className={cn('-m-1 shrink-0 rounded-md p-1 text-text-muted hover:bg-surface-muted hover:text-text', FOCUS_RING)}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export type ToastViewportProps = { toasts: Toast[]; onDismiss: (id: number) => void };

/**
 * Dos regiones vivas fijas, montadas desde el principio para que los lectores de pantalla las
 * registren (ux-foundations R9.1): `status` para éxito y advertencia, `alert` para error. Abajo a
 * la derecha, donde no tapan las acciones de la cabecera.
 */
export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  const polite = toasts.filter((item) => item.type !== 'error');
  const assertive = toasts.filter((item) => item.type === 'error');
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(28rem,calc(100vw-2rem))] flex-col gap-2">
      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        {polite.map((item) => (
          <ToastItem key={item.id} item={item} onDismiss={onDismiss} />
        ))}
      </div>
      <div role="alert" aria-live="assertive" className="flex flex-col gap-2">
        {assertive.map((item) => (
          <ToastItem key={item.id} item={item} onDismiss={onDismiss} />
        ))}
      </div>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message: Omit<Toast, 'id'>) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((current) => [...current, { ...message, id }]);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
