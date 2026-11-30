import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { cn } from '@/utils';
import { validateConfirmNote, type ConfirmNote } from './confirm-note';
import { Dialog } from './dialog';
import { FormField } from './form-field';
import { CONTROL, FOCUS_RING, SECONDARY_ACTION } from './tone';

export type ConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  /** Recibe la nota sin espacios sobrantes, o `undefined` si no hay nota o es opcional y vacía. */
  onConfirm: (note?: string) => Promise<void> | void;
  title: string;
  /** Qué pasará al confirmar. */
  body: ReactNode;
  confirmLabel: string;
  /** `danger` para lo que no se deshace: botón en rojo y `role="alertdialog"`. */
  tone?: 'default' | 'danger';
  /** Nota opcional u obligatoria, validada bajo el campo. */
  note?: ConfirmNote;
  /** Mientras se guarda: los botones se desactivan y el diálogo no se cierra con ellos. */
  pending?: boolean;
};

const ACTION = `inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-surface disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`;
const CONFIRM_TONE = {
  default: 'bg-brand hover:bg-brand-hover',
  danger: 'bg-status-critical-fill hover:bg-status-critical-fg',
};

/**
 * Confirmación con o sin nota (ux-foundations R8.3), sobre `Dialog`. Su estado vive solo mientras
 * está abierto: al reabrirlo, la nota y el error empiezan vacíos.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  return props.open ? <OpenConfirmDialog {...props} /> : null;
}

function OpenConfirmDialog({
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  tone = 'default',
  note,
  pending = false,
}: ConfirmDialogProps) {
  const formId = useId();
  const [value, setValue] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const result = note ? validateConfirmNote(value, note) : null;
  const error = submitted && result && !result.ok ? result.error : undefined;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);
    if (!result) {
      void onConfirm();
    } else if (result.ok) {
      void onConfirm(result.note);
    }
  };

  const help = note
    ? [note.help, note.maxLength ? `${value.length}/${note.maxLength}` : null].filter(Boolean).join(' · ') || undefined
    : undefined;

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      size="sm"
      role={tone === 'danger' ? 'alertdialog' : 'dialog'}
      footer={
        <>
          <button type="button" className={SECONDARY_ACTION} onClick={onClose} disabled={pending}>
            Cancelar
          </button>
          <button
            type="submit"
            form={formId}
            className={cn(ACTION, CONFIRM_TONE[tone])}
            disabled={pending}
            aria-busy={pending || undefined}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="text-sm text-text">{body}</div>
        {note ? (
          <FormField label={note.label} required={note.required} help={help} error={error}>
            {(field) => (
              <textarea
                {...field}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                maxLength={note.maxLength}
                disabled={pending}
                rows={4}
                className={cn(CONTROL, 'h-auto w-full py-2')}
              />
            )}
          </FormField>
        ) : null}
      </form>
    </Dialog>
  );
}
