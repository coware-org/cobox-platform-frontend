import { useState } from 'react';
import { RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import { formatRelative } from '@/lib/format';
import { cn } from '@/utils';
import { INLINE_ACTION, TONE_CLASSES } from './tone';

export type StaleNoticeProps = {
  /** `dataUpdatedAt` de la consulta (ms). */
  updatedAt?: number;
  /** Sin red: lo dice en lugar de "No se pudo actualizar". */
  offline?: boolean;
  onRetry?: () => void;
  now?: number;
  className?: string;
};

/** "datos de hace 3 min"; "ahora" se lee como "datos de hace un momento". */
function age(updatedAt: number, now: number): { text: string; title: string } {
  const relative = formatRelative(new Date(updatedAt).toISOString(), now);
  return { text: relative.text === 'ahora' ? 'datos de hace un momento' : `datos de ${relative.text}`, title: relative.title };
}

/**
 * Aviso de datos viejos (ux-foundations R5.2): la consulta falló o no hay red, pero hay datos
 * anteriores y se siguen mostrando. "No se pudo actualizar · datos de hace 3 min · Reintentar".
 */
export function StaleNotice({ updatedAt, offline = false, onRetry, now, className }: StaleNoticeProps) {
  // La antigüedad se calcula al montar el aviso; `now` fija el reloj en los tests.
  const [mountedAt] = useState(() => Date.now());
  const Icon = offline ? WifiOff : TriangleAlert;
  const when = updatedAt ? age(updatedAt, now ?? mountedAt) : null;
  return (
    <div
      role="status"
      data-notice="stale"
      className={cn(
        'flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-3 py-2 text-sm',
        TONE_CLASSES.warning.border,
        TONE_CLASSES.warning.bg,
        TONE_CLASSES.warning.fg,
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="font-medium">{offline ? 'Sin conexión: no se pudo actualizar' : 'No se pudo actualizar'}</span>
      {when ? (
        <>
          <span aria-hidden="true">·</span>
          <span title={when.title}>{when.text}</span>
        </>
      ) : null}
      {onRetry ? (
        <>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={onRetry} className={INLINE_ACTION}>
            <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Reintentar
          </button>
        </>
      ) : null}
    </div>
  );
}
