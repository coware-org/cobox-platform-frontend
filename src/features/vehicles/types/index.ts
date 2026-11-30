import type { DegradedSection } from '@/types';

export type VehicleStatus = 'OPERATIONAL' | 'ON_ROUTE' | 'IN_MAINTENANCE' | 'OUT_OF_SERVICE';

export type BackendVehicleResource = {
  id: number;
  plateNumber?: string | null;
  brand?: string | null;
  model?: string | null;
  capacityKg?: number | null;
  vehicleStatus?: VehicleStatus | null;
  plate?: string;
  capacity?: number;
  status?: VehicleStatus | 'operational' | 'maintenance' | 'out_of_service';
};

export type Vehicle = {
  id: string;
  plateNumber: string;
  brand: string | null;
  model: string | null;
  /** `null` cuando fleet no tiene capacidad registrada. */
  capacityKg: number | null;
  /** `null` cuando fleet no tiene estado registrado: no es operativo. */
  status: VehicleStatus | null;
};

export type CreateVehiclePayload = {
  plateNumber: string;
  capacityKg: number;
};

export type UpdateVehicleStatusPayload = {
  vehicleStatus: Exclude<VehicleStatus, 'ON_ROUTE'>;
};

export type VehicleHealthScheduleSummary = {
  id: number;
  vehicleId: number;
  status?: string | null;
  lastEvaluationAt?: string | null;
  nextEvaluationAt?: string | null;
  rules?: { id?: number; name?: string; thresholdKm?: number; thresholdDays?: number }[];
};

export type VehicleHealthOrderSummary = {
  id: number;
  vehicleId: number | null;
  maintenanceType: string | null;
  priority: string | null;
  status: string | null;
  openingOdometer: number | null;
  closingOdometer: number | null;
  totalCostAmount: number | null;
  totalCostCurrency: string | null;
  technicianId: number | null;
};

export type VehicleHealthResource = {
  generatedAt: string;
  vehicle: {
    id: number;
    plateNumber: string | null;
    capacityKg: number | null;
    status: string | null;
  };
  openMaintenanceOrders: VehicleHealthOrderSummary[];
  maintenanceHistory: VehicleHealthOrderSummary[];
  maintenanceSchedule?: VehicleHealthScheduleSummary[] | null;
  degradedSections: DegradedSection[];
};
