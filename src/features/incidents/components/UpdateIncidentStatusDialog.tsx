import { useId, useState, type FormEvent } from 'react';
import { Button, Dialog, FormField, Select, StatusBadge } from '@/components/ui';
import { incidentStatusLabels, incidentStatusTransitions } from '../labels';
import type { IncidentStatus, UpdateIncidentStatusPayload } from '../types';

type UpdateIncidentStatusDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  currentStatus: IncidentStatus;
  onClose: () => void;
  onSubmit: (payload: UpdateIncidentStatusPayload) => void;
};

/** Cambiar el estado del incidente, solo a las transiciones que admite incident-service. */
export function UpdateIncidentStatusDialog({
  open,
  isSubmitting,
  currentStatus,
  onClose,
  onSubmit,
}: UpdateIncidentStatusDialogProps) {
  const formId = useId();
  const [newStatus, setNewStatus] = useState<IncidentStatus | ''>('');
  const availableTransitions = incidentStatusTransitions[currentStatus];

  const close = () => {
    setNewStatus('');
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!newStatus || newStatus === currentStatus) return;
    onSubmit({ status: newStatus });
    setNewStatus('');
  };

  return (
    <Dialog
      open={open}
      title="Cambiar estado del incidente"
      size="sm"
      onClose={close}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={close} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting || !newStatus || availableTransitions.length === 0}>
            {isSubmitting ? 'Actualizando…' : 'Actualizar estado'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <p className="flex flex-wrap items-center gap-2 text-sm text-text">
          Estado actual:
          <StatusBadge domain="incident.status" value={currentStatus} size="sm" />
        </p>

        {availableTransitions.length === 0 ? (
          <p className="text-sm text-text-muted">El incidente está cerrado: su estado ya no puede cambiar.</p>
        ) : (
          <FormField label="Nuevo estado" required>
            {(field) => (
              <Select
                {...field}
                value={newStatus}
                onChange={(event) => setNewStatus(event.target.value as IncidentStatus)}
                disabled={isSubmitting}
              >
                <option value="">Elige un estado</option>
                {availableTransitions.map((status) => (
                  <option key={status} value={status}>
                    {incidentStatusLabels[status]}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        )}
      </form>
    </Dialog>
  );
}
