import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, CircleCheck, CircleSlash, type LucideIcon } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import type { Measured } from '@/lib/measured';
import type { Tone } from '@/lib/tokens';
import { cn } from '@/utils';
import { FOCUS_RING, TONE_CLASSES, TONE_ICON } from './tone';

export type KpiDelta = { value: number; label: string; good: 'up' | 'down' };

export type KpiCardProps = {
  /** `data-kpi`, para los tests de paridad con los datos (con la cifra en `data-value`). */
  id: string;
  /** Dos líneas como máximo, sin `truncate`, con el texto completo en `title` (U19). */
  title: string;
  /** Un dato que no se midió nunca se pinta como 0 (R5.3). */
  value: Measured<number> | 'loading';
  format?: (n: number) => string;
  /** Tono fijo o por umbral: barra izquierda de 4 px y el icono del tono. */
  tone?: Tone | ((n: number) => Tone);
  detail?: ReactNode;
  delta?: KpiDelta;
  /** La tarjeta entera enlaza a la lista filtrada. */
  href?: string;
  icon?: LucideIcon;
};

const defaultFormat = (n: number) => formatNumber(n);

function DeltaLine({ delta }: { delta: KpiDelta }) {
  const Arrow = delta.value > 0 ? ArrowUp : ArrowDown;
  const good = (delta.value > 0 && delta.good === 'up') || (delta.value < 0 && delta.good === 'down');
  const sign = delta.value > 0 ? '+' : delta.value < 0 ? '−' : '';
  return (
    <p
      className={cn(
        'mt-1 flex items-center gap-1 text-xs font-medium',
        delta.value === 0 ? 'text-text-muted' : good ? TONE_CLASSES.ok.fg : TONE_CLASSES.critical.fg,
      )}
    >
      {delta.value !== 0 ? <Arrow className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
      {sign}
      {formatNumber(Math.abs(delta.value))} {delta.label}
    </p>
  );
}

function KpiBody({ value, format, tone, detail, delta }: Pick<KpiCardProps, 'value' | 'tone' | 'detail' | 'delta'> & { format: (n: number) => string }) {
  if (value === 'loading') {
    return (
      <>
        <div aria-hidden="true" className="mt-2 h-9 w-20 animate-pulse rounded-md bg-surface-muted" />
        <span className="sr-only">Cargando</span>
      </>
    );
  }
  if (value.kind !== 'value') {
    const label = value.kind === 'not_applicable' ? 'No aplica' : 'No disponible';
    return (
      <>
        <p className="mt-2 text-3xl font-semibold text-status-unavailable-fg">—</p>
        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-status-unavailable-fg">
          <CircleSlash className="h-3 w-3 shrink-0" aria-hidden="true" />
          {label}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-text-muted" title={value.reason}>
          {value.reason}
        </p>
      </>
    );
  }
  const toneName = typeof tone === 'function' ? tone(value.value) : tone;
  const ToneIcon = toneName ? TONE_ICON[toneName] : null;
  const nothingPending = value.value === 0 && toneName === 'ok';
  return (
    <>
      <p className="mt-2 flex items-center gap-2">
        <span className="text-3xl font-semibold tabular-nums text-text">{format(value.value)}</span>
        {ToneIcon && !nothingPending ? (
          <ToneIcon className={cn('h-5 w-5 shrink-0', TONE_CLASSES[toneName!].fg)} aria-hidden="true" />
        ) : null}
      </p>
      {nothingPending ? (
        <p className={cn('mt-1 flex items-center gap-1 text-xs font-medium', TONE_CLASSES.ok.fg)}>
          <CircleCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
          Nada pendiente
        </p>
      ) : null}
      {detail ? <div className="mt-1 text-xs text-text-muted">{detail}</div> : null}
      {delta ? <DeltaLine delta={delta} /> : null}
    </>
  );
}

/**
 * El único KPI (ux-foundations R6.2). Recibe un `Measured<number>` o "cargando": sin valor pinta
 * "—", "No disponible" y el motivo, nunca 0. Con `href`, toda la tarjeta es un enlace cuyo nombre
 * accesible es su contenido completo (título, cifra y detalle).
 */
export function KpiCard({ id, title, value, format = defaultFormat, tone, detail, delta, href, icon: Icon }: KpiCardProps) {
  const state = value === 'loading' ? 'loading' : value.kind;
  const toneName = value !== 'loading' && value.kind === 'value' ? (typeof tone === 'function' ? tone(value.value) : tone) : undefined;
  /** La cifra medida para la paridad del DOM (attention-dashboard R10.3); vacío si no hay dato. */
  const dataValue = value !== 'loading' && value.kind === 'value' ? String(value.value) : '';
  const className = cn(
    'block min-w-0 rounded-lg border bg-surface p-4',
    state === 'not_measured' ? TONE_CLASSES.unavailable.border : 'border-border',
    toneName ? TONE_CLASSES[toneName].bar : null,
    href ? cn('transition-colors hover:border-brand hover:bg-canvas', FOCUS_RING) : null,
  );
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="line-clamp-2 text-sm font-medium text-text-muted" title={title}>
          {title}
        </p>
        {Icon ? <Icon className="h-5 w-5 shrink-0 text-text-muted" aria-hidden="true" /> : null}
      </div>
      <KpiBody value={value} format={format} tone={tone} detail={detail} delta={delta} />
    </>
  );
  if (href) {
    return (
      <Link to={href} data-kpi={id} data-state={state} data-value={dataValue} aria-busy={state === 'loading' || undefined} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <div data-kpi={id} data-state={state} data-value={dataValue} aria-busy={state === 'loading' || undefined} className={className}>
      {content}
    </div>
  );
}

export type KpiGridProps = {
  children: ReactNode;
  /** Ancho mínimo de cada KPI antes de pasar a la fila siguiente (`auto-fit`). */
  minItemWidth?: string;
  className?: string;
};

/** Rejilla `auto-fit`: ningún título se recorta entre 1024 y 1920 px (U19). */
export function KpiGrid({ children, minItemWidth = '11rem', className }: KpiGridProps) {
  return (
    <div
      className={cn('grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(var(--kpi-min),100%),1fr))]', className)}
      style={{ '--kpi-min': minItemWidth } as CSSProperties}
    >
      {children}
    </div>
  );
}
