import { useId, type ReactNode } from 'react';
import { OctagonAlert } from 'lucide-react';
import { cn } from '@/utils';

/**
 * Lo que da nombre accesible a un control: su tipo lo exige (ux-foundations R8.5). El `id` vale
 * cuando lo enlaza un `<label htmlFor>` o cuando lo pasa `FormField`.
 */
export type AccessibleName = { 'aria-label': string } | { 'aria-labelledby': string } | { id: string };

/** Lo que `FormField` pasa al control para enlazarlo con su etiqueta, su ayuda y su error. */
export type FormFieldControlProps = {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  'aria-required'?: true;
};

export type FormFieldProps = {
  label: string;
  /** Ayuda bajo el control, siempre visible. */
  help?: string;
  /** Error de validación: sale debajo del control, no encima de la etiqueta (U34). */
  error?: string;
  required?: boolean;
  className?: string;
  children: (control: FormFieldControlProps) => ReactNode;
};

/**
 * Etiqueta, control, ayuda y error enlazados (ux-foundations R8.4): `htmlFor`, `aria-describedby`
 * y `aria-invalid`. El control se pinta con la función hija: `{(field) => <Input {...field} />}`.
 */
export function FormField({ label, help, error, required, className, children }: FormFieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy = [help ? helpId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
        {required ? (
          <span className="text-status-critical-fg" aria-hidden="true">
            {' *'}
          </span>
        ) : null}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-required': required ? true : undefined,
      })}
      {help ? (
        <p id={helpId} className="text-xs text-text-muted">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="flex items-start gap-1 text-xs font-medium text-status-critical-fg">
          <OctagonAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
