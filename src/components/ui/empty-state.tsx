import { Link } from 'react-router-dom';
import { CircleCheck, CircleSlash, Inbox, RefreshCw, SearchX, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils';
import { SECONDARY_ACTION, TONE_CLASSES } from './tone';

export type EmptyStateVariant = 'clear' | 'no-data' | 'filtered' | 'unavailable';

export type EmptyStateAction = {
  /** Por defecto: "Limpiar filtros" en `filtered` y "Reintentar" en `unavailable`. */
  label?: string;
  onClick?: () => void;
  href?: string;
};

export type EmptyStateProps = {
  variant: EmptyStateVariant;
  title?: string;
  description?: string;
  action?: EmptyStateAction;
  /** Por qué no hay datos; solo en `unavailable`. */
  reason?: string;
  /** Una línea, para widgets y celdas de panel. */
  compact?: boolean;
  className?: string;
};

type VariantSpec = { title: string; description?: string; actionLabel?: string; icon: LucideIcon; iconClassName: string };

const VARIANTS: Record<EmptyStateVariant, VariantSpec> = {
  clear: { title: 'Nada pendiente', icon: CircleCheck, iconClassName: TONE_CLASSES.ok.fg },
  'no-data': { title: 'Sin datos aún', icon: Inbox, iconClassName: 'text-text-muted' },
  filtered: {
    title: 'Ningún resultado con estos filtros',
    description: 'Cambia o limpia los filtros para ver más resultados.',
    actionLabel: 'Limpiar filtros',
    icon: SearchX,
    iconClassName: 'text-text-muted',
  },
  unavailable: { title: 'No disponible', actionLabel: 'Reintentar', icon: CircleSlash, iconClassName: TONE_CLASSES.unavailable.fg },
};

function ActionControl({ action, label, variant }: { action: EmptyStateAction; label: string; variant: EmptyStateVariant }) {
  const content = (
    <>
      {variant === 'unavailable' ? <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      {label}
    </>
  );
  if (action.href) {
    return (
      <Link to={action.href} className={SECONDARY_ACTION}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={action.onClick} className={SECONDARY_ACTION}>
      {content}
    </button>
  );
}

/**
 * Estado vacío con cuatro variantes (ux-foundations R6.3). Cada una dice algo distinto: "nada
 * pendiente" es una buena noticia, "sin datos aún" es un vacío real, "ningún resultado" depende de
 * los filtros y "no disponible" es un dato que no tenemos, con su motivo (U02).
 */
export function EmptyState({ variant, title, description, action, reason, compact = false, className }: EmptyStateProps) {
  const spec = VARIANTS[variant];
  const Icon = spec.icon;
  const text = description ?? spec.description;
  const shownReason = variant === 'unavailable' ? reason : undefined;
  const actionLabel = action?.label ?? spec.actionLabel;
  const showAction = Boolean(action && actionLabel && (action.href || action.onClick));

  if (compact) {
    return (
      <div
        data-empty={variant}
        className={cn(
          'flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 text-sm',
          variant === 'unavailable' ? cn('border', TONE_CLASSES.unavailable.border, TONE_CLASSES.unavailable.bg) : 'bg-surface-muted',
          className,
        )}
      >
        <Icon className={cn('h-4 w-4 shrink-0', spec.iconClassName)} aria-hidden="true" />
        <span className="font-medium text-text">{title ?? spec.title}</span>
        {text ? <span className="text-text-muted">{text}</span> : null}
        {shownReason ? <span className="text-text-muted">{shownReason}</span> : null}
        {showAction ? <ActionControl action={action!} label={actionLabel!} variant={variant} /> : null}
      </div>
    );
  }

  return (
    <div
      data-empty={variant}
      className={cn(
        'flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border p-4 text-center sm:p-6',
        variant === 'unavailable' ? cn(TONE_CLASSES.unavailable.border, TONE_CLASSES.unavailable.bg) : 'border-dashed border-border bg-surface',
        className,
      )}
    >
      <Icon className={cn('h-6 w-6 shrink-0', spec.iconClassName)} aria-hidden="true" />
      <p className="text-base font-semibold text-text">{title ?? spec.title}</p>
      {text ? <p className="max-w-prose text-sm text-text-muted">{text}</p> : null}
      {shownReason ? <p className="max-w-prose text-sm text-text-muted">{shownReason}</p> : null}
      {showAction ? (
        <div className="mt-2">
          <ActionControl action={action!} label={actionLabel!} variant={variant} />
        </div>
      ) : null}
    </div>
  );
}
