import { Fragment, type ReactNode } from 'react';
import type { DegradedSection, QueryView } from '@/lib/queryView';
import { loadErrorReason } from '@/lib/errors/apiError';
import { QUERY_REASONS } from '@/lib/queryView';
import { cn } from '@/utils';
import { DegradedNotice } from './degraded-notice';
import { EmptyState } from './empty-state';
import { StaleNotice } from './stale-notice';

export type DataBoundaryMeta = { stale: boolean; refreshing: boolean; degraded: DegradedSection[] };

export type DataBoundaryProps<T> = {
  view: QueryView<T>;
  /** Lo que se carga, con artículo: "los incidentes" → "No pudimos cargar los incidentes". */
  what: string;
  /** Con la misma geometría que la vista final. */
  skeleton: ReactNode;
  /** El `EmptyState` de la pantalla (`clear`, `no-data` o `filtered`). */
  empty: ReactNode;
  onRetry?: () => void;
  /** Si esta sección está degradada, la vista es "No disponible", nunca un vacío ni ceros (U02). */
  section?: string;
  /** Nombres de las secciones para el aviso de degradación. */
  sectionLabels?: Record<string, string>;
  now?: number;
  className?: string;
  children: (data: T, meta: DataBoundaryMeta) => ReactNode;
};

/**
 * Pinta cada estado de una consulta de forma estándar (ux-foundations R5.2). Sin red o con error y
 * sin datos, "No disponible" con el motivo y Reintentar; con datos previos, los datos y el aviso
 * "No se pudo actualizar"; vacío, el de la pantalla. Nunca un "0" ni un "No hay…" que no se midió.
 */
export function DataBoundary<T>({
  view,
  what,
  skeleton,
  empty,
  onRetry,
  section,
  sectionLabels,
  now,
  className,
  children,
}: DataBoundaryProps<T>) {
  const retry = onRetry ? { onClick: onRetry } : undefined;
  const wrap = (content: ReactNode, busy = false) => (
    <div data-view={view.status} aria-busy={busy || undefined} className={cn('relative flex min-w-0 flex-col gap-4', className)}>
      {content}
    </div>
  );

  if (view.status === 'loading') {
    return wrap(
      <>
        <span className="sr-only">Cargando {what}</span>
        {skeleton}
      </>,
      true,
    );
  }

  if (view.status === 'offline' || view.status === 'error') {
    const offline = view.status === 'offline';
    if (view.data === undefined) {
      return wrap(
        <EmptyState
          variant="unavailable"
          title={offline ? 'Sin conexión' : `No pudimos cargar ${what}`}
          reason={offline ? `No pudimos cargar ${what}. Revisa tu conexión: se reintentará al volver la red.` : loadErrorReason(view.error, QUERY_REASONS.error)}
          action={retry}
        />,
      );
    }
    // La clave conserva el contenido y el foco cuando aparece el aviso.
    return wrap(
      <>
        <StaleNotice offline={offline} updatedAt={view.updatedAt} onRetry={onRetry} now={now} />
        <Fragment key="data">{children(view.data, { stale: true, refreshing: false, degraded: [] })}</Fragment>
      </>,
    );
  }

  const meta: DataBoundaryMeta = { stale: view.stale, refreshing: view.refreshing, degraded: view.degraded };
  const down = section ? view.degraded.find((item) => item.section === section) : undefined;
  const others = down ? view.degraded.filter((item) => item !== down) : view.degraded;
  return wrap(
    <>
      {view.refreshing ? <div aria-hidden="true" className="absolute inset-x-0 -top-1 h-0.5 animate-pulse rounded-full bg-brand" /> : null}
      {view.stale ? <StaleNotice offline updatedAt={view.updatedAt} onRetry={onRetry} now={now} /> : null}
      <DegradedNotice sections={others} labels={sectionLabels} />
      {down ? (
        <EmptyState
          variant="unavailable"
          title={sectionLabels?.[down.section] ? `${sectionLabels[down.section]}: no disponible` : undefined}
          reason={down.reason}
          action={retry}
        />
      ) : view.status === 'empty' ? (
        empty
      ) : (
        <Fragment key="data">{children(view.data, meta)}</Fragment>
      )}
    </>,
    view.refreshing,
  );
}
