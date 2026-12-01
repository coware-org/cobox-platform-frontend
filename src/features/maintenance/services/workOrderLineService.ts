import { fleetApi } from '@/services';
import type {
  AddLaborLinePayload, AddOtherChargePayload, AddPartLinePayload, MaintenanceOrder,
  ReceivePartLinePayload, ReturnPartLinePayload, WorkOrderVersion,
} from '../types';

const orders = '/api/v1/maintenance-orders';

export const workOrderLineService = {
  async addPart(orderId: number, payload: AddPartLinePayload) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/part-lines`, payload);
    return data;
  },
  async deletePart(orderId: number, lineId: number, params?: WorkOrderVersion) {
    const { data } = await fleetApi.delete<MaintenanceOrder>(`${orders}/${orderId}/part-lines/${lineId}`, { params });
    return data;
  },
  async issuePart(orderId: number, lineId: number, payload?: WorkOrderVersion) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/part-lines/${lineId}/issue`, payload);
    return data;
  },
  async receivePart(orderId: number, lineId: number, payload?: ReceivePartLinePayload) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/part-lines/${lineId}/receive`, payload);
    return data;
  },
  async returnPart(orderId: number, lineId: number, payload: ReturnPartLinePayload) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/part-lines/${lineId}/return`, payload);
    return data;
  },
  async addLabor(orderId: number, payload: AddLaborLinePayload) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/labor-lines`, payload);
    return data;
  },
  async deleteLabor(orderId: number, lineId: number, params?: WorkOrderVersion) {
    const { data } = await fleetApi.delete<MaintenanceOrder>(`${orders}/${orderId}/labor-lines/${lineId}`, { params });
    return data;
  },
  async completeLabor(orderId: number, lineId: number, payload?: WorkOrderVersion) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/labor-lines/${lineId}/complete`, payload);
    return data;
  },
  async addOtherCharge(orderId: number, payload: AddOtherChargePayload) {
    const { data } = await fleetApi.post<MaintenanceOrder>(`${orders}/${orderId}/other-charges`, payload);
    return data;
  },
  async deleteOtherCharge(orderId: number, chargeId: number, params?: WorkOrderVersion) {
    const { data } = await fleetApi.delete<MaintenanceOrder>(`${orders}/${orderId}/other-charges/${chargeId}`, { params });
    return data;
  },
};
