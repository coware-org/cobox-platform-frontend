import { TriangleAlert } from 'lucide-react';
import type { DegradedSection } from '@/lib/queryView';
import { cn } from '@/utils';
import { TONE_CLASSES } from './tone';

export type DegradedNoticeProps = {
  sections: DegradedSection[];
  /** Nombre de cada sección para el gestor; la pantalla pasa el suyo. */
  labels?: Record<string, string>;
  title?: string;
  className?: string;
};

/**
 * Aviso de secciones caídas (ux-foundations R5.2), generalizado desde `DashboardDegradedNotice`.
 * Explica por qué algunas cifras salen "No disponible" en lugar de 0.
 */
export function DegradedNotice({
  sections,
  labels = {},
  title = 'Parte de esta vista no está disponible',
  className,
}: DegradedNoticeProps) {
  if (sections.length === 0) return null;
  return (
    <div
      role="alert"
      data-notice="degraded"
      className={cn(
        'flex gap-3 rounded-lg border p-4',
        TONE_CLASSES.warning.border,
        TONE_CLASSES.warning.bg,
        TONE_CLASSES.warning.fg,
        className,
      )}
    >
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{title}</p>
        <p className="mt-1">Sus cifras se muestran como «No disponible», no como 0.</p>
        <ul className="mt-2 space-y-1">
          {sections.map(({ section, reason }) => (
            <li key={section}>
              <span className="font-medium">{labels[section] ?? section}:</span> {reason}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
