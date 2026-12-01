import { fleetApi } from "@/services";
import type {
  BackendMaintenanceOrderResource,
  MaintenanceOrder,
  CreateMaintenanceOrderPayload,
  ScheduleMaintenanceOrderPayload,
  StartMaintenanceOrderPayload,
  WorkOrderStatusChange,
  WorkOrderVersion,
  CompleteMaintenanceOrderPayload,
  CancelMaintenanceOrderPayload,
} from "../types";

/**
 * Mapea la respuesta del backend a nuestro modelo de dominio
 */
function toMaintenanceOrder(
  backend: BackendMaintenanceOrderResource,
): MaintenanceOrder {
  return backend;
}

export const maintenanceService = {
  // ========== MAINTENANCE ORDERS ==========

  /**
   * Obtiene todas las órdenes de mantenimiento
   */
  async getMaintenanceOrders(): Promise<MaintenanceOrder[]> {
    const { data } = await fleetApi.get<BackendMaintenanceOrderResource[]>(
      "/api/v1/maintenance-orders",
    );
    return (data || []).map(toMaintenanceOrder);
  },

  /**
   * Obtiene una orden de mantenimiento por ID
   */
  async getMaintenanceOrderById(orderId: number): Promise<MaintenanceOrder> {
    const { data } = await fleetApi.get<BackendMaintenanceOrderResource>(
      `/api/v1/maintenance-orders/${orderId}`,
    );
    return toMaintenanceOrder(data);
  },

  /**
   * Obtiene órdenes por estado
   */
  async getMaintenanceOrdersByStatus(
    status: string,
  ): Promise<MaintenanceOrder[]> {
    const { data } = await fleetApi.get<BackendMaintenanceOrderResource[]>(
      `/api/v1/maintenance-orders/status/${status}`,
    );
    return (data || []).map(toMaintenanceOrder);
  },

  /**
   * Obtiene órdenes abiertas de un vehículo
   */
  async getOpenMaintenanceOrdersByVehicle(
    vehicleId: number,
  ): Promise<MaintenanceOrder[]> {
    const { data } = await fleetApi.get<BackendMaintenanceOrderResource[]>(
      `/api/v1/maintenance-orders/vehicle/${vehicleId}/open`,
    );
    return (data || []).map(toMaintenanceOrder);
  },

  /**
   * Verifica si un vehículo tiene orden abierta
   */
  async hasOpenMaintenanceOrder(vehicleId: number): Promise<boolean> {
    const { data } = await fleetApi.get<boolean>(
      `/api/v1/maintenance-orders/vehicle/${vehicleId}/has-open`,
    );
    return data;
  },

  /**
   * Obtiene historial de órdenes de un vehículo
   */
  async getMaintenanceOrderHistory(
    vehicleId: number,
  ): Promise<MaintenanceOrder[]> {
    const { data } = await fleetApi.get<BackendMaintenanceOrderResource[]>(
      `/api/v1/maintenance-orders/vehicle/${vehicleId}/history`,
    );
    return (data || []).map(toMaintenanceOrder);
  },

  /**
   * Crea una nueva orden de mantenimiento
   */
  async createMaintenanceOrder(
    payload: CreateMaintenanceOrderPayload,
  ): Promise<MaintenanceOrder> {
    const { data } = await fleetApi.post<BackendMaintenanceOrderResource>(
      "/api/v1/maintenance-orders",
      payload,
    );
    return toMaintenanceOrder(data);
  },

  /**
   * Programa una orden de mantenimiento
   */
  async scheduleMaintenanceOrder(
    orderId: number,
    payload: ScheduleMaintenanceOrderPayload,
  ): Promise<MaintenanceOrder> {
    const { data } = await fleetApi.post<BackendMaintenanceOrderResource>(
      `/api/v1/maintenance-orders/${orderId}/schedule`,
      payload,
    );
    return toMaintenanceOrder(data);
  },

  /**
   * Inicia una orden de mantenimiento
   */
  async startMaintenanceOrder(
    orderId: number,
    payload: StartMaintenanceOrderPayload = {},
  ): Promise<MaintenanceOrder> {
    const { data } = await fleetApi.post<BackendMaintenanceOrderResource>(
      `/api/v1/maintenance-orders/${orderId}/start`,
      payload,
    );
    return toMaintenanceOrder(data);
  },

  /**
   * Completa una orden de mantenimiento
   */
  async completeMaintenanceOrder(
    orderId: number,
    payload: CompleteMaintenanceOrderPayload,
  ): Promise<MaintenanceOrder> {
    const { data } = await fleetApi.post<BackendMaintenanceOrderResource>(
      `/api/v1/maintenance-orders/${orderId}/complete`,
      payload,
    );
    return toMaintenanceOrder(data);
  },

  /**
   * Cancela una orden de mantenimiento
   */
  async cancelMaintenanceOrder(
    orderId: number,
    payload: CancelMaintenanceOrderPayload,
  ): Promise<MaintenanceOrder> {
    const { data } = await fleetApi.post<BackendMaintenanceOrderResource>(
      `/api/v1/maintenance-orders/${orderId}/cancel`,
      payload,
    );
    return toMaintenanceOrder(data);
  },

  async closeMaintenanceOrder(orderId: number, payload?: WorkOrderVersion) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`/api/v1/maintenance-orders/${orderId}/close`, payload);
    return data;
  },

  async getMaintenanceOrderStatusHistory(orderId: number) {
    const { data } = await fleetApi.get<WorkOrderStatusChange[]>(`/api/v1/maintenance-orders/${orderId}/status-history`);
    return data;
  },

  async completeJob(orderId: number, jobId: number, payload?: WorkOrderVersion) {
    const { data } = await fleetApi.patch<MaintenanceOrder>(`/api/v1/maintenance-orders/${orderId}/jobs/${jobId}/complete`, payload);
    return data;
  },

  async addVehiclePlan(orderId: number, payload: WorkOrderVersion & { vehiclePlanId: number }) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`/api/v1/maintenance-orders/${orderId}/plans`, payload);
    return data;
  },
};
