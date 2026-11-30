import { Link } from 'react-router-dom';
import { CircleCheck, CircleSlash } from 'lucide-react';
import { statusOrder, statusSpec, type StatusDomain } from '@/lib/domain/statuses';
import { formatNumber } from '@/lib/format';
import type { Measured } from '@/lib/measured';
import type { Tone } from '@/lib/tokens';
import { cn } from '@/utils';
import { FOCUS_RING, TONE_CLASSES, TONE_ICON } from './tone';

export type StatusBreakdownItem = { key: string | null; count: number };

export type StatusBreakdownProps = {
  /** Orden, etiqueta y tono de cada categoría, desde `statuses.ts`. */
  domain: StatusDomain;
  /** Sin medir pinta la barra rayada y el motivo, nunca ceros (R6.2). */
  items: Measured<StatusBreakdownItem[]> | 'loading';
  /** El total del servicio, para el resumen ("8 abiertos"). Sin él, la barra usa la suma. */
  total?: number;
  /** Lo que cuenta el total ("abiertos"). */
  totalLabel?: string;
  /** Enlace de cada chip a la lista filtrada; sin `href`, el chip es texto. */
  hrefFor?: (key: string | null) => string | undefined;
  /** Nombre accesible de la lista de chips. */
  label: string;
  /** Prefijo de `data-status-count` (`B.incidents` → `B.incidents.CRITICAL`), para la paridad. */
  id?: string;
  className?: string;
};

/** Con menos casos, o con 2 categorías o menos, la barra no dice nada que no digan los chips (R5.2). */
const BAR_MIN_TOTAL = 30;
const BAR_MIN_CATEGORIES = 3;

const BAR = 'flex h-2 w-full gap-0.5 overflow-hidden rounded-full';
const STRIPES =
  'bg-[repeating-linear-gradient(135deg,var(--color-status-unavailable-fill)_0_4px,var(--color-status-unavailable-bg)_4px_8px)]';
const CHIP = 'inline-flex min-h-6 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium';

type Row = { key: string | null; count: number; label: string; tone: Tone; order: number };

/**
 * Todas las categorías del dominio en su orden semántico, con 0 explícito; después las que el
 * dominio no conoce y, al final, "Sin dato" si viene la fila `null` (R1.4).
 */
function rowsOf(domain: StatusDomain, items: StatusBreakdownItem[]): Row[] {
  const counts = new Map<string | null, number>();
  for (const item of items) counts.set(item.key, (counts.get(item.key) ?? 0) + item.count);
  const keys: (string | null)[] = statusOrder(domain);
  const extra = [...counts.keys()].filter((key) => !keys.includes(key));
  return [...keys, ...extra]
    .map((key) => {
      const spec = statusSpec(domain, key);
      return { key, count: counts.get(key) ?? 0, label: spec.label, tone: spec.tone, order: spec.order };
    })
    .sort((a, b) => a.order - b.order);
}

function Chip({ row, id, href }: { row: Row; id?: string; href?: string }) {
  const tone: Tone = row.count === 0 ? 'neutral' : row.tone;
  const Icon = TONE_ICON[tone];
  const classes = TONE_CLASSES[tone];
  const key = row.key ?? 'null';
  const attributes = {
    'data-status-count': id ? `${id}.${key}` : key,
    'data-value': String(row.count),
    'data-status': row.key ?? '',
    'data-tone': tone,
    className: cn(CHIP, classes.fg, classes.bg, classes.border, href ? cn('hover:border-brand', FOCUS_RING) : null),
  };
  const content = (
    <>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{row.label}</span> <span className="tabular-nums">{formatNumber(row.count)}</span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link to={href} {...attributes}>
          {content}
        </Link>
      ) : (
        <span {...attributes}>{content}</span>
      )}
    </li>
  );
}

/**
 * Una distribución por estado (attention-dashboard R5): chips con icono, etiqueta y número y, con
 * muchos casos, una barra de 8 px decorativa encima. Cada categoría sale aunque esté en 0, en neutro.
 * Sin medir no hay números: la barra rayada y el motivo.
 */
export function StatusBreakdown({ domain, items, total, totalLabel, hrefFor, label, id, className }: StatusBreakdownProps) {
  if (items === 'loading') {
    return (
      <div data-state="loading" aria-busy="true" className={cn('space-y-2', className)}>
        <div aria-hidden="true" className={cn(BAR, 'animate-pulse bg-surface-muted')} />
        <div aria-hidden="true" className="flex flex-wrap gap-2">
          {[0, 1, 2].map((index) => (
            <span key={index} className="h-6 w-20 animate-pulse rounded-full bg-surface-muted" />
          ))}
        </div>
        <span className="sr-only">Cargando {label}</span>
      </div>
    );
  }

  if (items.kind !== 'value') {
    return (
      <div data-state={items.kind} className={cn('space-y-2', className)}>
        <div data-breakdown-bar={items.kind} aria-hidden="true" className={cn(BAR, STRIPES)} />
        <p className={cn('flex items-center gap-1 text-xs font-medium', TONE_CLASSES.unavailable.fg)}>
          <CircleSlash className="h-3 w-3 shrink-0" aria-hidden="true" />
          {items.kind === 'not_applicable' ? 'No aplica' : 'No disponible'}
        </p>
        <p className="text-xs text-text-muted">{items.reason}</p>
      </div>
    );
  }

  const rows = rowsOf(domain, items.value);
  const sum = rows.reduce((acc, row) => acc + row.count, 0);
  const withCases = rows.filter((row) => row.count > 0);
  const showBar = (total ?? sum) >= BAR_MIN_TOTAL && withCases.filter((row) => row.key !== null).length >= BAR_MIN_CATEGORIES;

  return (
    <div data-state="value" className={cn('space-y-2', className)}>
      {total !== undefined ? (
        <p data-status-total={total} className="flex items-center gap-1 text-sm font-medium text-text">
          <span className="tabular-nums">{totalLabel ? `${formatNumber(total)} ${totalLabel}` : formatNumber(total)}</span>
          {total === 0 ? <CircleCheck className={cn('h-4 w-4 shrink-0', TONE_CLASSES.ok.fg)} aria-hidden="true" /> : null}
        </p>
      ) : null}
      {showBar ? (
        <div data-breakdown-bar="value" aria-hidden="true" className={BAR}>
          {withCases.map((row) => (
            <div
              key={row.key ?? 'null'}
              data-segment={row.key ?? 'null'}
              className={cn('h-full basis-0', TONE_CLASSES[row.tone].fill)}
              style={{ flexGrow: row.count }}
            />
          ))}
        </div>
      ) : null}
      <ul aria-label={label} className="flex flex-wrap gap-2">
        {rows.map((row) => (
          <Chip key={row.key ?? 'null'} row={row} id={id} href={hrefFor?.(row.key)} />
        ))}
      </ul>
    </div>
  );
}
