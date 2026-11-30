import type { ReactNode } from 'react';
import { cn } from '@/utils';

export type PageHeaderProps = {
  title: string;
  description?: string;
  /** Botones de la página: a la derecha, y debajo del título por debajo de 1024 px. */
  actions?: ReactNode;
  /** En línea con la descripción, por ejemplo "Datos de hace 12 s". */
  meta?: ReactNode;
  className?: string;
};

/**
 * Cabecera única de las páginas del gestor (ux-foundations R6.1): un solo tamaño de `h1` (hoy
 * conviven 2xl y 3xl, U35). No lleva margen: la página separa sus bloques con `gap-6`.
 */
export function PageHeader({ title, description, actions, meta, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-text">{title}</h1>
        {description || meta ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
            {description ? <span>{description}</span> : null}
            {description && meta ? <span aria-hidden="true">·</span> : null}
            {meta ? <span className="inline-flex items-center gap-1">{meta}</span> : null}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
