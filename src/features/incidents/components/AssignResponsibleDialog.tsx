import { useId, useState, type FormEvent } from 'react';
import { Button, Dialog, EntityName, EntitySelect, FormField } from '@/components/ui';
import { TERMS } from '@/lib/domain/glossary';
import type { AssignResponsiblePayload } from '../types';
import { responsibleUserId } from './responsible';

type AssignResponsibleDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  currentResponsibleId?: number;
  onClose: () => void;
  onSubmit: (payload: AssignResponsiblePayload) => void;
};

/**
 * Asignar responsable eligiendo a la persona por su nombre o su correo, no tecleando su ID
 * (ux-foundations R11.4, U13). La lista es el directorio de usuarios de CoBox.
 */
export function AssignResponsibleDialog({
  open,
  isSubmitting,
  currentResponsibleId,
  onClose,
  onSubmit,
}: AssignResponsibleDialogProps) {
  const formId = useId();
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setUserId(null);
    setError(null);
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const picked = responsibleUserId(userId);
    if (!picked.ok) {
      setError(picked.error);
      return;
    }
    if (picked.id === currentResponsibleId) {
      setError('Esa persona ya es la responsable de este incidente.');
      return;
    }
    setError(null);
    onSubmit({ responsibleUserId: picked.id });
    setUserId(null);
  };

  return (
    <Dialog
      open={open}
      title="Asignar responsable"
      size="md"
      onClose={close}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={close} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting || !userId}>
            {isSubmitting ? 'Asignando…' : 'Asignar responsable'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-text">
          {`${TERMS.responsible.one} actual: `}
          {currentResponsibleId ? (
            <EntityName kind="user" id={currentResponsibleId} className="font-semibold" />
          ) : (
            <span className="text-text-muted">{TERMS.responsible.none}</span>
          )}
        </p>
        <FormField label="Nuevo responsable" required help="Busca a la persona por su nombre o su correo." error={error ?? undefined}>
          {(field) => (
            <EntitySelect
              {...field}
              kind="user"
              value={userId}
              onChange={(next) => {
                setUserId(next);
                setError(null);
              }}
              disabled={isSubmitting}
            />
          )}
        </FormField>
      </form>
    </Dialog>
  );
}
