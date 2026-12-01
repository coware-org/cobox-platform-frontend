import { useQuery } from '@tanstack/react-query';
import { maintenanceCatalogService } from '../services/maintenanceCatalogService';

export function useVehicleHourmeter(vehicleId: number, enabled = true) {
  const models = useQuery({
    queryKey: ['maintenance-catalog', 'models'],
    queryFn: maintenanceCatalogService.vehicleModels,
    enabled: vehicleId > 0 && enabled,
  });
  return models.data?.find((model) => model.vehicleIds.includes(vehicleId))?.engineHoursSource === 'DASH_HOURMETER';
}
