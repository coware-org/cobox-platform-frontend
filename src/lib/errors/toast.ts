import type { ToastContextValue } from '../../components/ui/toast-context.ts';
import { apiErrorMessage } from './apiError.ts';

/**
 * El toast de error de una mutación (ux-foundations R9.2): siempre con `apiErrorMessage`, nunca
 * con el `error.message` de Axios ni con un texto armado a mano.
 */
export function toastError(toast: ToastContextValue['toast'], error: unknown, fallback?: string): void {
  toast({ type: 'error', title: apiErrorMessage(error, fallback) });
}
