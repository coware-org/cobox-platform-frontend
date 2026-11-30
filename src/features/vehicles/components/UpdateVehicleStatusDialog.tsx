import { Button, Dialog, Select, StatusBadge } from '@/components/ui';
import type { UpdateVehicleStatusPayload, Vehicle } from '../types';
import { statusSpec } from '@/lib/domain/statuses';
import { vehicleName } from '../model/vehicleList';

type UpdateVehicleStatusDialogProps = {
  open: boolean;
  vehicle: Vehicle | null;
  selectedStatus: UpdateVehicleStatusPayload['vehicleStatus'] | '';
  isSubmitting: boolean;
  onSelectedStatusChange: (status: UpdateVehicleStatusPayload['vehicleStatus'] | '') => void;
  onClose: () => void;
  onSubmit: () => void;
};

const allowedStatuses: UpdateVehicleStatusPayload['vehicleStatus'][] = [
  'OPERATIONAL',
  'IN_MAINTENANCE',
  'OUT_OF_SERVICE',
];

export function UpdateVehicleStatusDialog({
  open,
  vehicle,
  selectedStatus,
  isSubmitting,
  onSelectedStatusChange,
  onClose,
  onSubmit,
}: UpdateVehicleStatusDialogProps) {
  return (
    <Dialog open={open} title="Cambiar estado del vehículo" onClose={onClose}>
      <div className="space-y-4">
        {vehicle ? (
          <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
            {vehicleName(vehicle).name}
            <StatusBadge domain="vehicle.status" value={vehicle.status} size="sm" />
          </p>
        ) : null}
        <Select aria-label="Nuevo estado"
          value={selectedStatus}
          onChange={(event) => onSelectedStatusChange(event.target.value as UpdateVehicleStatusPayload['vehicleStatus'] | '')}
          className="w-full"
        >
          <option value="">Selecciona un estado</option>
          {allowedStatuses.map((status) => (
            <option key={status} value={status}>
              {statusSpec('vehicle.status', status).label}
            </option>
          ))}
        </Select>
        <div className="flex justify-end gap-3 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={onSubmit} disabled={!vehicle || !selectedStatus || isSubmitting}>
            Cambiar estado
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
