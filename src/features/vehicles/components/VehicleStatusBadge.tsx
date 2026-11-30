import { Badge } from '@/components/ui';
import type { VehicleStatus } from '../types';
import { getVehicleStatusLabel, vehicleStatusClasses } from './vehicleStatus';

type VehicleStatusBadgeProps = {
  status: VehicleStatus | null;
};

export function VehicleStatusBadge({ status }: VehicleStatusBadgeProps) {
  return (
    <Badge className={status ? vehicleStatusClasses[status] : 'bg-slate-100 text-[#64748B]'}>
      {getVehicleStatusLabel(status)}
    </Badge>
  );
}

