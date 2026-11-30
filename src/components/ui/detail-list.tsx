import type { ReactNode } from 'react';
import { cn } from '@/utils';

export type DetailListItem = {
  label: string;
  value: ReactNode;
  /** Para omitir un par sin filtrar la lista a mano (por ejemplo, "Resuelto" si sigue abierta). */
  hidden?: boolean;
};

export type DetailListProps = {
  items: DetailListItem[];
  columns?: 1 | 2;
  className?: string;
};

/**
 * Pares etiqueta-valor de un detalle (ux-foundations R8.6): un `<dl>` válido, con un `<div>` por
 * par `<dt>` + `<dd>`, nunca `dt`/`dd` sueltos (axe `definition-list`, U28).
 */
export function DetailList({ items, columns = 1, className }: DetailListProps) {
  const visible = items.filter((item) => !item.hidden);
  if (visible.length === 0) {
    return null;
  }

  return (
    <dl className={cn('grid gap-4', columns === 2 && 'sm:grid-cols-2', className)}>
      {visible.map((item, index) => (
        <div key={`${index}:${item.label}`} className="min-w-0">
          <dt className="text-xs font-medium text-text-muted">{item.label}</dt>
          <dd className="mt-1 text-sm break-words text-text">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type DetailFieldProps = { label: string; children: ReactNode };

/** Un solo par, ya como `<dl>` válido. Sustituye a `common/DetailField`; mejor `DetailList`. */
export function DetailField({ label, children }: DetailFieldProps) {
  return <DetailList items={[{ label, value: children }]} />;
}
