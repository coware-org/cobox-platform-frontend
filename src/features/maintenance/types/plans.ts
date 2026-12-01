import type { MaintenancePriority } from './index';
import type { PlannedWindow, WorkOrderVersion } from './workOrders';

export type PlanDueStatus = 'OVERDUE' | 'DUE_SOON' | 'OK' | 'NO_BASELINE' | 'NO_READING' | 'IN_WORK_ORDER';
export type PlanDueTrigger = 'KM' | 'HOURS' | 'DATE';

export type VehicleMaintenancePlan = {
  id: number;
  vehicleId: number;
  planId: number;
  planCode: string;
  planName: string;
  active: boolean;
  lastDoneAt: string | null;
  lastDoneOdometerKm: number | null;
  lastDoneEngineHours: number | null;
  baselineSource: 'WORK_ORDER' | 'MANUAL' | 'SEED' | null;
  baselineNote: string | null;
  nextDueAt: string | null;
  nextDueOdometerKm: number | null;
  nextDueEngineHours: number | null;
  dueStatus: PlanDueStatus;
  dueTrigger: PlanDueTrigger | null;
  beyondTolerance: boolean;
  dueCycle: number;
  evaluatedAt: string | null;
  version: number;
};

export type VehiclePlanFilters = { vehicleId?: number; dueStatus?: PlanDueStatus; limit?: number; cursor?: string };
export type VehiclePlanPage = { items: VehicleMaintenancePlan[]; nextCursor: string | null };

export type VehiclePlanBaselinePayload = WorkOrderVersion & {
  lastDoneAt: string;
  lastDoneOdometerKm?: number;
  lastDoneEngineHours?: number;
  note: string;
};
export type WorkOrderFromPlanPayload = PlannedWindow & WorkOrderVersion & { priority?: MaintenancePriority };

export type MeterReadingSource = 'WORK_ORDER_OPEN' | 'WORK_ORDER_CLOSE' | 'MANUAL' | 'SEED';
export type MeterReading = {
  id: number;
  vehicleId: number;
  odometerKm: number | null;
  engineHours: number | null;
  source: MeterReadingSource;
  readAt: string;
  maintenanceOrderId: number | null;
  note: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  voidReason: string | null;
  createdAt: string;
  createdBy: string;
};

export type MeterReadingPayload = {
  vehicleId: number;
  odometerKm?: number;
  engineHours?: number;
  readAt: string;
  note?: string;
};

export type MaintenancePlanEvaluation = { runId: number; evaluated: number; overdue: number; dueSoon: number };
