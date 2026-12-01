import { apiClient, fleetApi } from '@/services';
import { ordersService } from '@/features/orders/services/ordersService';
import type { DegradedSection } from '@/lib/queryView';

export type DispatchSection = 'VEHICLES' | 'DRIVERS' | 'ROUTES' | 'ORDERS';
export type DispatchWindow = { from: string; to: string };
export type DispatchRequest = {
  window: DispatchWindow;
  routeId?: number;
  onlyAvailable: boolean;
  q?: string;
  limit: number;
};
export type Reason = {
  code: string;
  blocking: boolean;
  message: string;
  routeId: number | null;
};
export type DispatchPageData<T> = { items: T[]; nextCursor: string | null };
export type DispatchVehicle = {
  id: number;
  plateNumber: string | null;
  capacityKg: number | null;
  available: boolean;
  reasons: Reason[];
};
export type DispatchDriver = {
  id: number;
  fullName: string | null;
  email: string | null;
  available: boolean;
  reasons: Reason[];
};
export type DispatchOrder = {
  id: number;
  status: string | null;
  weightKg: number | null;
  currentRouteId: number | null;
  assignable: boolean;
  reasons: Reason[];
};
export type DispatchRoute = {
  id: number;
  title: string | null;
  status: string | null;
  window: { from: string | null; to: string | null };
  vehicleId: number | null;
  driverId: number | null;
  loadKg: number | null;
  remainingKg: number | null;
  accepting: boolean;
  reasons: Reason[];
};
export type DispatchAvailability = {
  asOf: string;
  vehicles: DispatchPageData<DispatchVehicle> | null;
  drivers: DispatchPageData<DispatchDriver> | null;
  routes: DispatchPageData<DispatchRoute> | null;
  orders: DispatchPageData<DispatchOrder> | null;
  degradedSections: DegradedSection[];
};

export const dispatchAvailabilityKey = ['dispatch', 'availability'] as const;

export async function loadDispatchAvailability(
  request: DispatchRequest,
  signal?: AbortSignal,
  page?: { section: DispatchSection; cursor: string },
): Promise<DispatchAvailability> {
  const { data } = await apiClient.post<DispatchAvailability>('/api/v1/desktop/dispatch/availability', {
    ...request,
    ...(page ? { include: [page.section], cursor: page.cursor } : {}),
  }, { signal });
  return data;
}

export type DispatchAction = { kind: 'vehicle' | 'driver' | 'order' | 'prepare'; id: number; label: string };

export async function applyDispatchAction(routeId: string, version: number, action: DispatchAction) {
  if (action.kind === 'prepare') {
    await ordersService.markReadyForDispatch(String(action.id));
    return;
  }
  if (action.kind === 'order') {
    await fleetApi.post(`/api/v1/routes/${routeId}/orders`, { orderId: action.id, expectedVersion: version });
    return;
  }
  const field = action.kind === 'vehicle' ? 'vehicleId' : 'driverId';
  await fleetApi.put(`/api/v1/routes/${routeId}/${action.kind}`, { [field]: action.id, expectedVersion: version });
}
