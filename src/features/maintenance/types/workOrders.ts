import type { MaintenanceOrderStatus } from './index';
import type { PartCompatibility, PriceStatus } from './catalog';

export type PartLineStatus = 'PLANNED' | 'PENDING_STOCK' | 'ISSUED' | 'RETURNED' | 'CANCELLED';
export type LaborLineStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';
export type CancelReasonCode =
  | 'NOT_NEEDED' | 'DUPLICATE' | 'RESCHEDULED' | 'EXTERNAL_WORKSHOP' | 'VEHICLE_RETIRED' | 'OTHER';

export type WorkOrderNotice = { code: string; message: string };
export type LegacyWorkOrderCost = { amount: number; currency: string };

export type WorkOrderTotals = {
  currency: string;
  partsTotal: number;
  laborTotal: number;
  otherTotal: number;
  grandTotal: number;
  taxableBase: number;
  igvTotal: number;
  nonTaxableBase: number;
  taxBreakdown: { igvRate: number; total: number; base: number; igv: number }[];
};

type LineAudit = { id: number; createdAt: string; createdBy: string };

export type WorkOrderPartLine = LineAudit & {
  partId: number;
  sku: string;
  description: string;
  unit: string;
  quantity: number;
  unitCost: number;
  igvRate: number;
  unitPrice: number;
  lineTotal: number;
  priceStatus: PriceStatus;
  status: PartLineStatus;
  compatibility: PartCompatibility;
  planTaskId: number | null;
  note: string | null;
};

export type WorkOrderLaborLine = LineAudit & {
  rateCode: string;
  description: string;
  hours: number;
  rateCost: number;
  igvRate: number;
  ratePrice: number;
  lineTotal: number;
  priceStatus: PriceStatus;
  status: LaborLineStatus;
  vmrsComponent: string | null;
  planTaskId: number | null;
  technicianId: number | null;
  completedAt: string | null;
  completedBy: string | null;
};

export type WorkOrderOtherCharge = LineAudit & {
  description: string;
  amount: number;
  igvRate: number;
  documentRef: string;
  supplierId: number | null;
  supplierCode: string | null;
  status: 'ACTIVE' | 'CANCELLED';
};

export type WorkOrderStatusChange = {
  fromStatus: MaintenanceOrderStatus | null;
  toStatus: MaintenanceOrderStatus;
  changedAt: string;
  changedBy: string;
  note: string | null;
};

export type WorkOrderVersion = { expectedVersion?: number };
export type PlannedWindow = { plannedStart?: string; plannedEnd?: string };

export type AddPartLinePayload = WorkOrderVersion & {
  partId: number;
  quantity: number;
  note?: string;
  planTaskId?: number;
};

export type ReceivePartLinePayload = WorkOrderVersion & { documentRef?: string; supplierId?: number };
export type ReturnPartLinePayload = WorkOrderVersion & { note: string };

export type AddLaborLinePayload = WorkOrderVersion & {
  laborRateCode: string;
  hours: number;
  description: string;
  vmrsComponent?: string;
  planTaskId?: number;
  technicianId?: number;
};

export type AddOtherChargePayload = WorkOrderVersion & {
  description: string;
  amount: number;
  igvRate: number;
  documentRef: string;
  supplierId?: number;
};
