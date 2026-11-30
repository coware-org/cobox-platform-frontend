import { useState } from 'react';
import { useResetWhen } from '@/hooks';
import { Button, Dialog, FormField, Input } from '@/components/ui';
import type { CreateVehiclePayload } from '../types';
import { validateCreateVehicle } from '../validations';

type CreateVehicleDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateVehiclePayload) => void;
};

const emptyForm = {
  plateNumber: '',
  capacityKg: '',
};

export function CreateVehicleDialog({ open, isSubmitting, onClose, onSubmit }: CreateVehicleDialogProps) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);

  useResetWhen(open, [], () => {
    setForm(emptyForm);
    setError(null);
  });

  const handleSubmit = () => {
    const payload = {
      plateNumber: form.plateNumber.trim(),
      capacityKg: Number(form.capacityKg),
    };
    const validationError = validateCreateVehicle(payload);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    onSubmit(payload);
  };

  return (
    <Dialog open={open} title="Crear vehículo" onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Placa" required>
          {(field) => (
            <Input
              {...field}
              value={form.plateNumber}
              maxLength={50}
              onChange={(event) => setForm((current) => ({ ...current, plateNumber: event.target.value }))}
            />
          )}
        </FormField>
        <FormField label="Capacidad (kg)" required>
          {(field) => (
            <Input
              {...field}
              type="number"
              min={0}
              value={form.capacityKg}
              onChange={(event) => setForm((current) => ({ ...current, capacityKg: event.target.value }))}
            />
          )}
        </FormField>
      </div>
      {error ? <p role="alert" className="mt-4 text-sm font-medium text-status-critical-fg">{error}</p> : null}
      <div className="mt-6 flex justify-end gap-3 border-t border-border pt-4">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={handleSubmit} disabled={isSubmitting}>
          Crear vehículo
        </Button>
      </div>
    </Dialog>
  );
}
