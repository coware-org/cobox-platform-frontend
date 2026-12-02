import { useCallback, type KeyboardEvent, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Header,
  type PaginationState,
  type RowData,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { QueryView } from '@/lib/queryView';
import { cn } from '@/utils';
import { DataBoundary } from './data-boundary';
import { PRIORITY_CLASSES, pageSummary, type ColumnPriority } from './data-table-layout';
import { FOCUS_RING, SECONDARY_ACTION, CONTROL } from './tone';

declare module '@tanstack/react-table' {
  // Los parámetros de tipo deben coincidir con la declaración de TanStack.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Nombre de la columna para lectores de pantalla y para el skeleton; obligatorio si la cabecera no es texto. */
    label?: string;
    /** 1 siempre visible; 2 se oculta con un contenedor estrecho; 3, con uno mediano (R7.2). Lo oculto sigue en el detalle. */
    priority?: 1 | 2 | 3;
    /** Ancho mínimo de la columna (`12rem`). */
    minWidth?: string;
    /** `end` para cifras: alineadas a la derecha con `tabular-nums`. */
    align?: 'start' | 'end';
    /**
     * La columna que se queda con el ancho sobrante y recorta su texto (`truncate` en la celda):
     * un texto largo no ensancha la tabla. Una por tabla, normalmente la descripción.
     */
    grow?: boolean;
  }
}

export type DataTablePagination = {
  /** Desde 0. */
  pageIndex: number;
  pageSize: number;
  pageSizeOptions?: readonly number[];
  /** `client`: la tabla corta las filas que recibe. `server`: ya vienen cortadas y `total` es el total real. */
  mode: 'client' | 'server';
  total?: number;
  onChange: (next: PaginationState) => void;
};

export type DataTableProps<T> = {
  /** Nombre accesible de la tabla (`<caption>` oculto). */
  caption: string;
  /** Lo que se carga, con artículo, para los textos de error: "las alertas". */
  what?: string;
  /** La consulta como `QueryView` (R5): skeleton, vacío, sin red y error sin vaciar las filas. */
  view: QueryView<T[]>;
  // `any` en el valor: TanStack no admite otra varianza para mezclar columnas de tipos distintos.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<T, any>[];
  getRowId: (row: T) => string;
  /** Orden controlado (desde la URL, R10). Sin él, la tabla no ordena. */
  sort?: { value: SortingState; onChange: (next: SortingState) => void };
  pagination?: DataTablePagination;
  /** La fila se enfoca con Tab y se abre con Enter, con Espacio o con un clic. */
  onRowOpen?: (row: T) => void;
  /** Nombre accesible de la fila que se abre: "Abrir alerta Foto borrosa, 30 nov". */
  rowLabel?: (row: T) => string;
  /** Fila abierta: `aria-selected` y fondo apagado. */
  selectedRowId?: string | null;
  /** El `EmptyState` de la pantalla. */
  empty: ReactNode;
  onRetry?: () => void;
  /** Nombres de las secciones degradadas para el aviso (`DegradedNotice`). */
  sectionLabels?: Record<string, string>;
  density?: 'comfortable' | 'compact';
  skeletonRows?: number;
  /** Las listas largas pueden mantener el desplazamiento vertical del panel. */
  scrollVertically?: boolean;
  className?: string;
};

function headerLabel<T>(header: Header<T, unknown>): string {
  const meta = header.column.columnDef.meta;
  if (meta?.label) return meta.label;
  const raw = header.column.columnDef.header;
  return typeof raw === 'string' ? raw : header.column.id;
}

function resolve<V>(updater: Updater<V>, previous: V): V {
  return typeof updater === 'function' ? (updater as (old: V) => V)(previous) : updater;
}

const NO_SORT: SortingState = [];

/**
 * Tabla única del gestor (ux-foundations R7) sobre `@tanstack/react-table`:
 * - orden por columna, controlado desde fuera, con `aria-sort` en la columna principal;
 * - columnas con prioridad que se ocultan según el ancho del contenedor, nunca de la página;
 * - cabecera fija dentro de su propio desplazamiento;
 * - filas que se abren con el teclado;
 * - una sola paginación, "Mostrando x–y de n";
 * - los estados de R5 vía `DataBoundary`: un refetch marca `aria-busy` sin tocar las filas (U30).
 */
export function DataTable<T>({
  caption,
  what = 'los datos',
  view,
  columns,
  getRowId,
  sort,
  pagination,
  onRowOpen,
  rowLabel,
  selectedRowId,
  empty,
  onRetry,
  sectionLabels,
  density = 'comfortable',
  skeletonRows = 5,
  scrollVertically = true,
  className,
}: DataTableProps<T>) {
  const rows = view.status === 'loading' ? [] : (view.data ?? []);
  const clientPaging = pagination?.mode === 'client';
  const total = pagination?.mode === 'server' ? (pagination.total ?? rows.length) : rows.length;
  const pageCount = pagination ? Math.max(1, Math.ceil(total / pagination.pageSize)) : 1;
  const pageIndex = pagination ? Math.min(Math.max(0, pagination.pageIndex), pageCount - 1) : 0;
  const sorting = sort?.value ?? NO_SORT;
  const onSortChange = sort?.onChange;
  const onPageChange = pagination?.onChange;
  const pageSize = pagination?.pageSize ?? rows.length;

  const handleSorting = useCallback(
    (updater: Updater<SortingState>) => onSortChange?.(resolve(updater, sorting)),
    [onSortChange, sorting],
  );
  const handlePagination = useCallback(
    (updater: Updater<PaginationState>) => onPageChange?.(resolve(updater, { pageIndex, pageSize })),
    [onPageChange, pageIndex, pageSize],
  );

  // TanStack devuelve funciones que el compilador de React no puede memoizar; la tabla se
  // recalcula en cada render a propósito, y solo aquí: las pantallas no llaman a `useReactTable`.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => getRowId(row),
    state: { sorting, pagination: { pageIndex, pageSize: Math.max(1, pageSize) } },
    onSortingChange: handleSorting,
    onPaginationChange: handlePagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: sort ? getSortedRowModel() : undefined,
    manualSorting: !sort,
    enableSorting: Boolean(sort),
    getPaginationRowModel: clientPaging ? getPaginationRowModel() : undefined,
    manualPagination: !clientPaging,
    // La página la controla quien llama (la URL): sin esto, un `data` nuevo en cada refetch la
    // devolvería a la primera en bucle.
    autoResetPageIndex: false,
  });

  const cellPadding = density === 'compact' ? 'px-3 py-2' : 'px-4 py-3';
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const priorityClass = (priority: ColumnPriority | undefined) => PRIORITY_CLASSES[priority ?? 1];

  const openRow = (row: T) => onRowOpen?.(row);
  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openRow(row);
    }
  };

  const tableShell = (body: ReactNode) => (
    <div className={cn('@container min-w-0 overflow-hidden rounded-lg border border-border bg-surface', className)}>
      {/* `relative`: los textos `sr-only` (absolutos) se quedan dentro y no alargan la página. */}
      <div className={cn('relative overflow-auto scroll-pt-12', scrollVertically && 'max-h-[70vh]')}>
        <table className="w-full border-collapse text-sm text-text">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const label = headerLabel(header);
                const sorted = header.column.getIsSorted();
                const primary = sorting[0]?.id === header.column.id;
                const canSort = Boolean(sort) && header.column.getCanSort();
                const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
                const content = header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext());
                return (
                  <th
                    key={header.id}
                    scope="col"
                    data-column={header.column.id}
                    data-priority={meta?.priority ?? 1}
                    aria-sort={canSort && primary && sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn(
                      'sticky top-0 z-10 border-b border-border bg-surface-muted text-xs font-medium whitespace-nowrap text-text-muted',
                      cellPadding,
                      meta?.align === 'end' ? 'text-right' : 'text-left',
                      meta?.grow && 'w-full',
                      priorityClass(meta?.priority),
                    )}
                  >
                    {/* El ancho mínimo va dentro: `min-width` en una celda no lo respeta todo navegador. */}
                    {meta?.minWidth ? <div aria-hidden="true" style={{ minWidth: meta.minWidth }} /> : null}
                    {canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={cn('inline-flex items-center gap-1 rounded hover:text-text', FOCUS_RING)}
                      >
                        {content ?? label}
                        <SortIcon className={cn('h-3.5 w-3.5 shrink-0', sorted ? 'text-text' : 'opacity-60')} aria-hidden="true" />
                        {sorted && !primary ? <span className="sr-only">(orden secundario)</span> : null}
                      </button>
                    ) : content === null || content === '' ? (
                      <span className="sr-only">{label}</span>
                    ) : (
                      content
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          {body}
        </table>
      </div>
    </div>
  );

  const skeleton = tableShell(
    <tbody aria-hidden="true">
      {Array.from({ length: skeletonRows }, (_, index) => (
        <tr key={index} className="border-b border-border last:border-b-0">
          {headers.map((header) => (
            <td key={header.id} className={cn(cellPadding, priorityClass(header.column.columnDef.meta?.priority))}>
              <div className="h-4 w-full max-w-[10rem] animate-pulse rounded-md bg-surface-muted" />
            </td>
          ))}
        </tr>
      ))}
    </tbody>,
  );

  return (
    <DataBoundary view={view} what={what} skeleton={skeleton} empty={empty} onRetry={onRetry} sectionLabels={sectionLabels}>
      {() => rows.length === 0 ? empty : (
        <div className="flex min-w-0 flex-col gap-0">
          {tableShell(
            <tbody>
              {table.getRowModel().rows.map((row) => {
                const selected = selectedRowId === row.id;
                const openable = Boolean(onRowOpen);
                return (
                  <tr
                    key={row.id}
                    data-row-id={row.id}
                    tabIndex={openable ? 0 : undefined}
                    aria-selected={openable ? selected : undefined}
                    aria-label={openable && rowLabel ? rowLabel(row.original) : undefined}
                    onClick={openable ? () => openRow(row.original) : undefined}
                    onKeyDown={openable ? (event) => onRowKeyDown(event, row.original) : undefined}
                    className={cn(
                      'border-b border-border last:border-b-0',
                      openable && cn('cursor-pointer hover:bg-canvas', FOCUS_RING, 'focus-visible:-outline-offset-2'),
                      selected && 'bg-surface-muted',
                    )}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta;
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            'align-middle',
                            cellPadding,
                            meta?.align === 'end' && 'text-right tabular-nums',
                            meta?.grow && 'w-full max-w-0',
                            priorityClass(meta?.priority),
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>,
          )}
          {pagination ? (
            <nav
              aria-label="Paginación"
              className="flex flex-wrap items-center justify-between gap-3 pt-3 text-xs text-text-muted"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span aria-live="polite">{pageSummary(pageIndex, pagination.pageSize, total)}</span>
                {pagination.pageSizeOptions && pagination.pageSizeOptions.length > 1 ? (
                  <label className="flex items-center gap-2">
                    <span className="whitespace-nowrap">Filas por página</span>
                    <select
                      value={pagination.pageSize}
                      onChange={(event) => pagination.onChange({ pageIndex: 0, pageSize: Number(event.target.value) })}
                      className={cn(CONTROL, 'h-9 w-20 px-2 text-xs')}
                    >
                      {pagination.pageSizeOptions.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="whitespace-nowrap">
                  Página {pageIndex + 1} de {pageCount}
                </span>
                <button
                  type="button"
                  className={cn(SECONDARY_ACTION, 'disabled:cursor-not-allowed disabled:opacity-60')}
                  disabled={pageIndex <= 0}
                  onClick={() => pagination.onChange({ pageIndex: pageIndex - 1, pageSize: pagination.pageSize })}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Anterior
                </button>
                <button
                  type="button"
                  className={cn(SECONDARY_ACTION, 'disabled:cursor-not-allowed disabled:opacity-60')}
                  disabled={pageIndex >= pageCount - 1}
                  onClick={() => pagination.onChange({ pageIndex: pageIndex + 1, pageSize: pagination.pageSize })}
                >
                  Siguiente
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </nav>
          ) : null}
        </div>
      )}
    </DataBoundary>
  );
}
