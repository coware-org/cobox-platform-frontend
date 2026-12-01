import { fleetApi } from '@/services';
import type {
  MaintenanceOrder, MaintenancePlanEvaluation, MeterReading, MeterReadingPayload, VehicleMaintenancePlan,
  VehiclePlanBaselinePayload, VehiclePlanFilters, VehiclePlanPage, WorkOrderFromPlanPayload, WorkOrderVersion,
} from '../types';

const plans = '/api/v1/maintenance/vehicle-plans';
const readings = '/api/v1/maintenance/meter-readings';

export const maintenancePlanService = {
  async vehiclePlans(params?: VehiclePlanFilters) {
    const { data } = await fleetApi.get<VehiclePlanPage>(plans, { params });
    return data;
  },
  async setBaseline(planId: number, payload: VehiclePlanBaselinePayload) {
    const { data } = await fleetApi.patch<VehicleMaintenancePlan>(`${plans}/${planId}/baseline`, payload);
    return data;
  },
  async activate(planId: number, payload?: WorkOrderVersion) {
    const { data } = await fleetApi.post<VehicleMaintenancePlan>(`${plans}/${planId}/activate`, payload);
    return data;
  },
  async deactivate(planId: number, payload?: WorkOrderVersion) {
    const { data } = await fleetApi.post<VehicleMaintenancePlan>(`${plans}/${planId}/deactivate`, payload);
    return data;
  },
  async createWorkOrder(planId: number, payload?: WorkOrderFromPlanPayload) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${plans}/${planId}/work-order`, payload);
    return data;
  },
  async meterReadings(vehicleId: number, limit?: number) {
    const { data } = await fleetApi.get<MeterReading[]>(readings, { params: { vehicleId, limit } });
    return data;
  },
  async registerReading(payload: MeterReadingPayload) {
    const { data } = await fleetApi.post<MeterReading>(readings, payload);
    return data;
  },
  async voidReading(readingId: number, reason: string) {
    const { data } = await fleetApi.post<MeterReading>(`${readings}/${readingId}/void`, { reason });
    return data;
  },
  async evaluate(vehicleId?: number) {
    const { data } = await fleetApi.post<MaintenancePlanEvaluation>('/api/v1/maintenance/plan-evaluations', { vehicleId });
    return data;
  },
};
