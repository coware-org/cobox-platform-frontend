import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { driversService } from '../services';
import type { CreateDriverPayload } from '../types';

const ACTIVATION_REFRESH_MS = 30_000;

export function useDrivers({ watchActivation = false }: { watchActivation?: boolean } = {}) {
  return useQuery({
    queryKey: ['drivers'],
    queryFn: driversService.getDrivers,
    refetchInterval: ({ state }) =>
      watchActivation && !state.error && state.data?.some((driver) => driver.accountStatus === 'PENDING_ACTIVATION')
        ? ACTIVATION_REFRESH_MS : false,
  });
}

export function useDriver(driverId?: string) {
  return useQuery({
    queryKey: ['drivers', driverId],
    queryFn: () => driversService.getDriverById(driverId as string),
    enabled: Boolean(driverId),
    refetchInterval: ({ state }) =>
      !state.error && state.data?.accountStatus === 'PENDING_ACTIVATION' ? ACTIVATION_REFRESH_MS : false,
  });
}

export function useDriverRoutes(driverId?: string) {
  return useQuery({
    queryKey: ['drivers', driverId, 'routes'],
    queryFn: () => driversService.getRoutesByDriverId(driverId as string),
    enabled: Boolean(driverId),
  });
}

export function useCreateDriver() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateDriverPayload) => driversService.createDriver(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['drivers'] });
    },
  });
}
