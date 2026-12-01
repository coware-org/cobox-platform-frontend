import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { maintenanceService } from "../services/maintenanceService";
import type {
  MaintenanceOrder,
  CreateMaintenanceOrderPayload,
  ScheduleMaintenanceOrderPayload,
  StartMaintenanceOrderPayload,
  WorkOrderVersion,
  CompleteMaintenanceOrderPayload,
  CancelMaintenanceOrderPayload,
} from "../types";

// ========== MAINTENANCE ORDERS - QUERIES ==========

export function useMaintenanceOrders() {
  return useQuery({
    queryKey: ["maintenance-orders"],
    queryFn: () => maintenanceService.getMaintenanceOrders(),
  });
}

export function useMaintenanceOrderById(orderId: number | undefined) {
  return useQuery({
    queryKey: ["maintenance-orders", orderId],
    queryFn: () => maintenanceService.getMaintenanceOrderById(orderId!),
    enabled: !!orderId,
  });
}

export function useMaintenanceOrdersByStatus(status: string) {
  return useQuery({
    queryKey: ["maintenance-orders", "status", status],
    queryFn: () => maintenanceService.getMaintenanceOrdersByStatus(status),
  });
}

export function useOpenMaintenanceOrdersByVehicle(
  vehicleId: number | undefined,
) {
  return useQuery({
    queryKey: ["maintenance-orders", "vehicle", vehicleId, "open"],
    queryFn: () =>
      maintenanceService.getOpenMaintenanceOrdersByVehicle(vehicleId!),
    enabled: !!vehicleId,
  });
}

export function useMaintenanceOrderHistory(vehicleId: number | undefined) {
  return useQuery({
    queryKey: ["maintenance-orders", "vehicle", vehicleId, "history"],
    queryFn: () => maintenanceService.getMaintenanceOrderHistory(vehicleId!),
    enabled: !!vehicleId,
  });
}

// ========== MAINTENANCE ORDERS - MUTATIONS ==========

export function useCreateMaintenanceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateMaintenanceOrderPayload) =>
      maintenanceService.createMaintenanceOrder(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["maintenance-orders"] });
    },
  });
}

export function useScheduleMaintenanceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: number;
      payload: ScheduleMaintenanceOrderPayload;
    }) => maintenanceService.scheduleMaintenanceOrder(orderId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<MaintenanceOrder[]>(
        ["maintenance-orders"],
        (current) =>
          (current ?? []).map((order) =>
            order.id === updated.id ? updated : order,
          ),
      );
      void queryClient.invalidateQueries({ queryKey: ["maintenance-orders"] });
    },
  });
}

export function useStartMaintenanceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, payload }: { orderId: number; payload: StartMaintenanceOrderPayload }) =>
      maintenanceService.startMaintenanceOrder(orderId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<MaintenanceOrder[]>(
        ["maintenance-orders"],
        (current) =>
          (current ?? []).map((order) =>
            order.id === updated.id ? updated : order,
          ),
      );
      void queryClient.invalidateQueries({ queryKey: ["maintenance-orders"] });
    },
  });
}

export function useCloseMaintenanceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, payload }: { orderId: number; payload: WorkOrderVersion }) =>
      maintenanceService.closeMaintenanceOrder(orderId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['maintenance-orders'] }),
  });
}

export function useCompleteMaintenanceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: number;
      payload: CompleteMaintenanceOrderPayload;
    }) => maintenanceService.completeMaintenanceOrder(orderId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<MaintenanceOrder[]>(
        ["maintenance-orders"],
        (current) =>
          (current ?? []).map((order) =>
            order.id === updated.id ? updated : order,
          ),
      );
      void queryClient.invalidateQueries({ queryKey: ["maintenance-orders"] });
    },
  });
}

export function useCancelMaintenanceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: number;
      payload: CancelMaintenanceOrderPayload;
    }) => maintenanceService.cancelMaintenanceOrder(orderId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<MaintenanceOrder[]>(
        ["maintenance-orders"],
        (current) =>
          (current ?? []).map((order) =>
            order.id === updated.id ? updated : order,
          ),
      );
      void queryClient.invalidateQueries({ queryKey: ["maintenance-orders"] });
    },
  });
}
