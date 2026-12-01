import { fleetApi } from '@/services';
import type {
  AssignVehicleModelPayload, CatalogLaborRate, CatalogPartDetail, CatalogPartFilters, CatalogPartPage,
  CatalogPlan, CatalogStockReceipt, CatalogSupplier, CatalogVehicleAssignment, CatalogVehicleModel,
  CatalogVmrsSystem, ReceiveCatalogStockPayload,
} from '../types';

const catalog = '/api/v1/maintenance/catalog';

export const maintenanceCatalogService = {
  async vehicleModels() {
    const { data } = await fleetApi.get<CatalogVehicleModel[]>(`${catalog}/vehicle-models`);
    return data;
  },
  async vehicleAssignments(vehicleId?: number) {
    const { data } = await fleetApi.get<CatalogVehicleAssignment[]>(`${catalog}/vehicle-assignments`, { params: { vehicleId } });
    return data;
  },
  async assignVehicleModel(vehicleId: number, payload: AssignVehicleModelPayload) {
    const { data } = await fleetApi.put<CatalogVehicleAssignment>(`${catalog}/vehicle-assignments/${vehicleId}`, payload);
    return data;
  },
  async parts(params?: CatalogPartFilters) {
    const { data } = await fleetApi.get<CatalogPartPage>(`${catalog}/parts`, { params });
    return data;
  },
  async part(partId: number) {
    const { data } = await fleetApi.get<CatalogPartDetail>(`${catalog}/parts/${partId}`);
    return data;
  },
  async receiveStock(partId: number, payload: ReceiveCatalogStockPayload) {
    const { data } = await fleetApi.post<CatalogStockReceipt>(`${catalog}/parts/${partId}/stock-receipts`, payload);
    return data;
  },
  async suppliers() {
    const { data } = await fleetApi.get<CatalogSupplier[]>(`${catalog}/suppliers`);
    return data;
  },
  async laborRates() {
    const { data } = await fleetApi.get<CatalogLaborRate[]>(`${catalog}/labor-rates`);
    return data;
  },
  async plans(vehicleModelId?: number) {
    const { data } = await fleetApi.get<CatalogPlan[]>(`${catalog}/plans`, { params: { vehicleModelId } });
    return data;
  },
  async vmrs() {
    const { data } = await fleetApi.get<CatalogVmrsSystem[]>(`${catalog}/vmrs`);
    return data;
  },
};
