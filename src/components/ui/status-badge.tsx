import { statusSpec, type StatusDomain } from '@/lib/domain/statuses';
import { cn } from '@/utils';
import { TONE_CLASSES, TONE_ICON } from './tone';

export type StatusBadgeProps = {
  domain: StatusDomain;
  value: string | null | undefined;
  size?: 'sm' | 'md';
  /** El icono del tono (por defecto, sí): el color nunca va solo (R1.3). */
  withIcon?: boolean;
  className?: string;
};

/**
 * El único badge de estado (ux-foundations R2.5). La etiqueta, el tono y el icono salen del mapa
 * de estados: un valor desconocido sale "Desconocido (X)" y un null, "Sin dato", nunca vacío.
 * El texto ya nombra el estado, así que el icono va con `aria-hidden` y no hace falta `aria-label`.
 */
export function StatusBadge({ domain, value, size = 'md', withIcon = true, className }: StatusBadgeProps) {
  const spec = statusSpec(domain, value);
  const tone = TONE_CLASSES[spec.tone];
  const Icon = TONE_ICON[spec.tone];
  return (
    <span
      data-status={value ?? ''}
      data-tone={spec.tone}
      title={spec.description}
      className={cn(
        'inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full border text-xs font-medium',
        size === 'sm' ? 'px-2 py-0.5' : 'px-2.5 py-1',
        tone.fg,
        tone.bg,
        tone.border,
        className,
      )}
    >
      {withIcon ? <Icon className={size === 'sm' ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" /> : null}
      <span className="truncate">{spec.label}</span>
    </span>
  );
}
