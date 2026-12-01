import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dispatchAvailabilityKey } from '@/features/dispatch/availability';
import { routesService } from '../services';
import type { AssignDriverPayload, AssignVehiclePayload, CreateRoutePayload, Route, RouteOrderPayload } from '../types';

const routesQueryKey = ['routes', 'fleet'] as const;

function updateRouteCache(current: Route[] | undefined, updatedRoute: Route) {
  return (current ?? []).map((route) => (route.id === updatedRoute.id ? updatedRoute : route));
}

function useRouteMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<Route>,
  extraInvalidate?: (updatedRoute: Route, variables: TVariables, queryClient: ReturnType<typeof useQueryClient>) => void,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (updatedRoute, variables) => {
      queryClient.setQueryData<Route[]>(routesQueryKey, (current) => updateRouteCache(current, updatedRoute));
      queryClient.setQueryData<Route>(['routes', 'fleet', updatedRoute.id], updatedRoute);
      void queryClient.invalidateQueries({ queryKey: routesQueryKey });
      void queryClient.invalidateQueries({ queryKey: ['routes', 'fleet', updatedRoute.id] });
      extraInvalidate?.(updatedRoute, variables, queryClient);
    },
  });
}

export function useRoutes() {
  return useQuery({
    queryKey: routesQueryKey,
    queryFn: routesService.getRoutes,
  });
}

export function useRoute(routeId?: string, awaitingDelivery: readonly string[] = []) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['routes', 'fleet', routeId],
    queryFn: () => routesService.getRouteById(routeId as string),
    enabled: Boolean(routeId),
    refetchInterval: ({ state }) => {
      const route = state.data;
      return route?.status === 'IN_PROGRESS'
        && awaitingDelivery.some((id) => !route.finishedOrderIds.includes(id)) ? 5_000 : false;
    },
  });
  const synced = awaitingDelivery.length > 0
    && awaitingDelivery.every((id) => query.data?.finishedOrderIds.includes(id));
  useEffect(() => {
    if (!synced) return;
    void queryClient.invalidateQueries({ queryKey: routesQueryKey, exact: true });
    void queryClient.invalidateQueries({ queryKey: dispatchAvailabilityKey });
  }, [synced, queryClient]);
  return query;
}

export function useCreateRoute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateRoutePayload) => routesService.createRoute(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: routesQueryKey });
    },
  });
}

export function useAssignDriverToRoute() {
  return useRouteMutation(
    ({ routeId, payload }: { routeId: string; payload: AssignDriverPayload }) =>
      routesService.assignDriverToRoute(routeId, payload),
    (_updatedRoute, variables, queryClient) => {
      void queryClient.invalidateQueries({ queryKey: ['drivers', variables.payload.driverId, 'routes'] });
      void queryClient.invalidateQueries({ queryKey: ['drivers'] });
    },
  );
}

export function useAssignVehicleToRoute() {
  return useRouteMutation(
    ({ routeId, payload }: { routeId: string; payload: AssignVehiclePayload }) =>
      routesService.assignVehicleToRoute(routeId, payload),
    (_updatedRoute, variables, queryClient) => {
      void queryClient.invalidateQueries({ queryKey: ['vehicles', 'fleet'] });
      void queryClient.invalidateQueries({ queryKey: ['vehicles', variables.payload.vehicleId] });
    },
  );
}

export function useAddOrderToRoute() {
  return useRouteMutation(
    ({ routeId, payload }: { routeId: string; payload: RouteOrderPayload }) => routesService.addOrderToRoute(routeId, payload),
    (_updatedRoute, _variables, queryClient) => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  );
}

export function useMarkRouteInProgress() {
  return useRouteMutation((routeId: string) => routesService.markRouteInProgress(routeId));
}
