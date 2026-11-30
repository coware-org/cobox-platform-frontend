import { useId, useState, type FormEvent } from 'react';
import { Button, Dialog, EntitySelect, FormField, Input, Select } from '@/components/ui';
import { CONTROL } from '@/components/ui/tone';
import { statusSpec } from '@/lib/domain/statuses';
import { cn } from '@/utils';
import { INCIDENT_SEVERITIES } from '../model/incidentList';
import type { CreateIncidentPayload, IncidentSeverity } from '../types';
import { responsibleUserId } from './responsible';

type CreateIncidentDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateIncidentPayload) => void;
};

type FieldErrors = Partial<Record<'type' | 'description' | 'responsible', string>>;

const TYPE_MAX = 255;
const DESCRIPTION_MIN = 5;
const DESCRIPTION_MAX = 2000;

/** Las mismas reglas que `CreateIncidentResource` de incident-service, con el error en su campo. */
function validate(type: string, description: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!type.trim()) errors.type = 'Escribe el tipo de incidente.';
  else if (type.length > TYPE_MAX) errors.type = `El tipo no puede pasar de ${TYPE_MAX} caracteres.`;
  if (!description.trim()) errors.description = 'Describe qué pasó.';
  else if (description.trim().length < DESCRIPTION_MIN) {
    errors.description = `La descripción debe tener al menos ${DESCRIPTION_MIN} caracteres.`;
  } else if (description.length > DESCRIPTION_MAX) {
    errors.description = `La descripción no puede pasar de ${DESCRIPTION_MAX} caracteres.`;
  }
  return errors;
}

/** Reportar un incidente desde la web: el responsable se elige por su nombre (U13). */
export function CreateIncidentDialog({ open, isSubmitting, onClose, onSubmit }: CreateIncidentDialogProps) {
  const formId = useId();
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('MEDIUM');
  const [responsible, setResponsible] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const reset = () => {
    setType('');
    setDescription('');
    setSeverity('MEDIUM');
    setResponsible(null);
    setErrors({});
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next = validate(type, description);
    const picked = responsibleUserId(responsible);
    if (!picked.ok) next.responsible = picked.error;
    setErrors(next);
    if (!picked.ok || Object.keys(next).length > 0) return;

    onSubmit({ type: type.trim(), description: description.trim(), severity, responsibleUserId: picked.id });
    reset();
  };

  return (
    <Dialog
      open={open}
      title="Reportar incidente"
      size="md"
      onClose={close}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={close} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? 'Reportando…' : 'Reportar incidente'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Tipo de incidente" required help={`${type.length}/${TYPE_MAX}`} error={errors.type}>
          {(field) => (
            <Input
              {...field}
              type="text"
              placeholder="Por ejemplo: retraso en la entrega"
              value={type}
              onChange={(event) => setType(event.target.value)}
              maxLength={TYPE_MAX}
              disabled={isSubmitting}
            />
          )}
        </FormField>

        <FormField label="Descripción" required help={`${description.length}/${DESCRIPTION_MAX}`} error={errors.description}>
          {(field) => (
            <textarea
              {...field}
              placeholder="Qué pasó, dónde y a quién afecta"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={DESCRIPTION_MAX}
              disabled={isSubmitting}
              rows={4}
              className={cn(CONTROL, 'h-auto w-full py-2')}
            />
          )}
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Severidad" required>
            {(field) => (
              <Select
                {...field}
                value={severity}
                onChange={(event) => setSeverity(event.target.value as IncidentSeverity)}
                disabled={isSubmitting}
              >
                {INCIDENT_SEVERITIES.map((value) => (
                  <option key={value} value={value}>
                    {statusSpec('incident.severity', value).label}
                  </option>
                ))}
              </Select>
            )}
          </FormField>

          <FormField label="Responsable" required error={errors.responsible}>
            {(field) => (
              <EntitySelect
                {...field}
                kind="user"
                value={responsible}
                onChange={(next) => {
                  setResponsible(next);
                  setErrors((current) => ({ ...current, responsible: undefined }));
                }}
                disabled={isSubmitting}
              />
            )}
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}
