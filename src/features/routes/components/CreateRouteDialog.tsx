import { useId, useState, type FormEvent } from 'react';
import { Dialog, Button, FormField, Input } from '@/components/ui';
import { parseLimaDateTimeInput } from '@/utils/dates';
import type { CreateRoutePayload } from '../types';
import { validateCreateRoute } from '../validations';

type CreateRouteDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateRoutePayload) => void;
  initialWindow?: { from: string; to: string };
};

export function CreateRouteDialog(props: CreateRouteDialogProps) {
  return props.open ? <OpenCreateRouteDialog {...props} /> : null;
}

function OpenCreateRouteDialog({ isSubmitting, onClose, onSubmit, initialWindow }: CreateRouteDialogProps) {
  const formId = useId();
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!isSubmitting) onClose(); };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    const form = new FormData(event.currentTarget);
    const payload = {
      title: String(form.get('title') ?? '').trim(),
      scheduledStart: parseLimaDateTimeInput(String(form.get('start') ?? ''))?.toISOString() ?? '',
      estimatedEnd: parseLimaDateTimeInput(String(form.get('end') ?? ''))?.toISOString() ?? '',
    };
    const invalid = validateCreateRoute(payload);
    setError(invalid);
    if (!invalid) onSubmit(payload);
  };

  return (
    <Dialog open title="Crear ruta" size="md" description="Indica el horario de la ruta en hora de Lima." onClose={close}
      footer={<>
        <Button variant="secondary" onClick={close} disabled={isSubmitting}>Cancelar</Button>
        <Button type="submit" form={formId} disabled={isSubmitting} aria-busy={isSubmitting || undefined}>
          {isSubmitting ? 'Creando…' : 'Crear ruta'}
        </Button>
      </>}>
      <form id={formId} onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Título de la ruta" required className="sm:col-span-2">
          {(field) => <Input {...field} name="title" required minLength={2} maxLength={50} disabled={isSubmitting} />}
        </FormField>
        <FormField label="Inicio programado" required>
          {(field) => <Input {...field} name="start" type="datetime-local" required
            defaultValue={initialWindow?.from} disabled={isSubmitting} />}
        </FormField>
        <FormField label="Fin estimado" required>
          {(field) => <Input {...field} name="end" type="datetime-local" required
            defaultValue={initialWindow?.to} disabled={isSubmitting} />}
        </FormField>
        {error ? <p role="alert" className="text-sm text-status-critical-fg sm:col-span-2">{error}</p> : null}
      </form>
    </Dialog>
  );
}
