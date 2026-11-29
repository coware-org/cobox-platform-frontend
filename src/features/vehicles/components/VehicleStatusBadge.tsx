import { Badge } from '@/components/ui';
import type { VehicleStatus } from '../types';
import { vehicleStatusClasses, vehicleStatusLabels } from './vehicleStatus';

type VehicleStatusBadgeProps = {
  status: VehicleStatus;
};

export function VehicleStatusBadge({ status }: VehicleStatusBadgeProps) {
  return <Badge className={vehicleStatusClasses[status]}>{vehicleStatusLabels[status]}</Badge>;
}

