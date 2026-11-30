import { OctagonAlert, RefreshCw } from 'lucide-react';
import { loadErrorReason } from '@/lib/errors/apiError';
import { cn } from '@/utils';
import { SECONDARY_ACTION, TONE_CLASSES } from './tone';

export type ApiErrorStateProps = {
  /** Lo que no se pudo cargar, con artículo: "los incidentes" → "No pudimos cargar los incidentes". */
  what?: string;
  title?: string;
  message?: string;
  /** El error de la consulta: su mensaje para el gestor sustituye al genérico. */
  error?: unknown;
  onRetry?: () => void;
  className?: string;
};

/**
 * Error de carga de una sección (ux-foundations R9.5): dice qué no se pudo cargar y qué puede
 * hacer el gestor, sin texto para desarrolladores ("backend", `VITE_API_URL`).
 */
export function ApiErrorState({ what, title, message, error, onRetry, className }: ApiErrorStateProps) {
  const heading = title ?? (what ? `No pudimos cargar ${what}` : 'No se pudo cargar la información');
  const detail = message ?? loadErrorReason(error);
  return (
    <div
      data-error-state=""
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 gap-3">
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', TONE_CLASSES.critical.bg, TONE_CLASSES.critical.fg)}>
          <OctagonAlert className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-text">{heading}</h2>
          <p className="mt-1 text-sm text-text-muted">{detail}</p>
        </div>
      </div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={cn(SECONDARY_ACTION, 'h-10 shrink-0 px-4')}>
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
