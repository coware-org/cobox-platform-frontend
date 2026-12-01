import type {
  CancelReasonCode,
  LegacyWorkOrderCost,
  PlannedWindow,
  WorkOrderLaborLine,
  WorkOrderNotice,
  WorkOrderOtherCharge,
  WorkOrderPartLine,
  WorkOrderTotals,
  WorkOrderVersion,
} from './workOrders';

export type * from './catalog';
export type * from './plans';
export type * from './workOrders';

/** Backend Response Types - Mapeo directo desde API */

export type MaintenanceType = "PREVENTIVE" | "CORRECTIVE" | "PREDICTIVE";
export type MaintenancePriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type MaintenanceReason =
  | "SCHEDULED"
  | "BREAKDOWN"
  | "INSPECTION"
  | "OTHER";
export type MaintenanceOrderStatus =
  | "OPEN"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "AWAITING_PARTS"
  | "COMPLETED"
  | "CLOSED"
  | "CANCELLED";
export type PartsRequestStatus = "REQUESTED" | "RECEIVED";
export type MaintenanceScheduleStatus = "ACTIVE" | "INACTIVE";

/** Nested Types */

export type Job = {
  id: number;
  description: string;
  completed: boolean;
};

export type PartsRequest = {
  id: number;
  partName: string;
  quantity: number;
  status: PartsRequestStatus;
};

export type MaintenanceRule = {
  name: string;
  /** null = la regla no vence por km. */
  thresholdKm: number | null;
  /** null = la regla no vence por fecha. */
  thresholdDays: number | null;
};

/** Backend Response Resources */

export type BackendMaintenanceOrderResource = {
  id: number;
  vehicleId: number;
  maintenanceType: MaintenanceType;
  priority: MaintenancePriority;
  status: MaintenanceOrderStatus;
  reason: MaintenanceReason;
  openingOdometer: number | null;
  closingOdometer?: number | null;
  scheduledTimelapseDays: number | null;
  jobs: Job[];
  partsRequests: PartsRequest[];
  totalCostAmount: number | string | null;
  totalCostCurrency: string | null;
  technicianId?: number | null;
  startedAt?: string | null;
  completedAt?: string | null;
  closedAt?: string | null;
  cancelledAt?: string | null;
  cancelReasonCode?: CancelReasonCode | null;
  cancelReason?: string | null;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  workOrderNumber?: string | null;
  version?: number;
  costSource?: 'LINES' | 'LEGACY' | 'NONE';
  legacyCost?: LegacyWorkOrderCost | null;
  totals?: WorkOrderTotals | null;
  partLines?: WorkOrderPartLine[];
  laborLines?: WorkOrderLaborLine[];
  otherCharges?: WorkOrderOtherCharge[];
  warnings?: WorkOrderNotice[];
  closeBlockers?: WorkOrderNotice[];
  plans?: { vehiclePlanId: number; planCode: string; planName: string; dueCycle: number; releasedAt: string | null }[];
};

export type BackendMaintenanceScheduleResource = {
  id: number;
  vehicleId: number;
  status: MaintenanceScheduleStatus;
  rules: MaintenanceRule[];
  lastEvaluationAt?: string;
  nextEvaluationAt?: string;
};

/** Frontend Domain Models */

export type MaintenanceOrder = BackendMaintenanceOrderResource;
export type MaintenanceSchedule = BackendMaintenanceScheduleResource;

/** Request Payloads */

export type CreateMaintenanceOrderPayload = PlannedWindow & {
  vehicleId: number;
  maintenanceType: MaintenanceType;
  priority: MaintenancePriority;
  reason: MaintenanceReason;
  openingOdometer?: number;
  scheduledTimelapseDays?: number;
  technicianId?: number;
};

export type ScheduleMaintenanceOrderPayload = WorkOrderVersion & (
  | { scheduledTimelapseDays: number; plannedStart?: string; plannedEnd?: string; technicianId?: number }
  | { scheduledTimelapseDays?: never; plannedStart: string; plannedEnd: string; technicianId?: number }
);

export type StartMaintenanceOrderPayload = WorkOrderVersion & {
  openingOdometer?: number;
  openingEngineHours?: number;
};

export type CompleteMaintenanceOrderPayload = WorkOrderVersion & {
  closingOdometer: number;
  closingEngineHours?: number;
};

export type CancelMaintenanceOrderPayload = WorkOrderVersion & (
  | { reasonCode?: 'OTHER'; reason: string }
  | { reasonCode: Exclude<CancelReasonCode, 'OTHER'>; reason?: string }
);

export type RegisterJobPayload = WorkOrderVersion & {
  description: string;
  completed?: boolean;
};

export type RequestPartsPayload = WorkOrderVersion & {
  partName: string;
  quantity: number;
};

export type ReceivePartsPayload = WorkOrderVersion & {
  partsRequestId: number;
};

export type RegisterCostPayload = WorkOrderVersion & {
  amount: number;
  currency: string;
};

export type CreateMaintenanceSchedulePayload = {
  vehicleId: number;
  rules: MaintenanceRule[];
};

export type UpdateMaintenanceRulesPayload = {
  rules: MaintenanceRule[];
};

/** Legacy Types - Kept for compatibility */
export type VehicleStatusLog = {
  status: string;
  changedAt: string;
  reason: string;
};
