import { createContext, useContext } from 'react';

export type ToastType = 'success' | 'error' | 'warning';

export type Toast = {
  id: number;
  title: string;
  type: ToastType;
  details?: string[];
};

export type ToastContextValue = {
  toast: (message: Omit<Toast, 'id'>) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast debe usarse dentro de ToastProvider');
  }

  return context;
}

export const TOAST_MIN_MS = 4_000;
export const TOAST_MAX_MS = 10_000;
const TOAST_MS_PER_CHAR = 60;

/**
 * Tiempo en pantalla según lo que hay que leer (ux-foundations R9.1): 4 s más 60 ms por carácter,
 * entre 4 s y 10 s. El aviso se pausa mientras tiene el puntero o el foco.
 */
export function toastDuration(message: Pick<Toast, 'title' | 'details'>): number {
  const characters = message.title.length + (message.details ?? []).join(' ').length;
  return Math.min(TOAST_MAX_MS, Math.max(TOAST_MIN_MS, TOAST_MIN_MS + TOAST_MS_PER_CHAR * characters));
}
