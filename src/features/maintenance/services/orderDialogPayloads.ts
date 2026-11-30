import type { z } from 'zod';
import type {
  CancelMaintenanceOrderPayload,
  CompleteMaintenanceOrderPayload,
  CreateMaintenanceOrderPayload,
  ReceivePartsPayload,
  RegisterCostPayload,
  RegisterJobPayload,
  RequestPartsPayload,
  ScheduleMaintenanceOrderPayload,
} from '../types/index.ts';
import {
  cancelMaintenanceOrderSchema,
  completeMaintenanceOrderSchema,
  createMaintenanceOrderSchema,
  receivePartsSchema,
  registerCostSchema,
  registerJobSchema,
  requestPartsSchema,
  scheduleMaintenanceOrderSchema,
} from '../validations/maintenanceSchema.ts';

/** Valores del formulario tal como los escribe el gestor. */
export type OrderForm = Record<string, string | undefined>;

/** `fields`: el primer error de cada campo, para pintarlo bajo su control (`FormField`). */
export type ParsedPayload<T> =
  | { ok: true; payload: T }
  | { ok: false; errors: string[]; fields: Record<string, string> };

// Vacio = undefined para que el esquema lo reporte como "falta el dato". Number('') daria 0
// y el backend lo guardaria como un valor real (odometro 0, cantidad 0...).
function toNumber(value: string | undefined): number | undefined {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? undefined : Number(trimmed);
}

function parseWith<T>(schema: z.ZodType<T>, input: unknown): ParsedPayload<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, payload: parsed.data };
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !(key in fields)) fields[key] = issue.message;
  }
  return { ok: false, errors: [...new Set(parsed.error.issues.map((issue) => issue.message))], fields };
}

export function parseCreateOrder(form: OrderForm): ParsedPayload<CreateMaintenanceOrderPayload> {
  return parseWith(createMaintenanceOrderSchema, {
    vehicleId: toNumber(form.vehicleId),
    // Los selects muestran estos valores por defecto aunque el gestor no los toque.
    maintenanceType: form.maintenanceType || 'PREVENTIVE',
    priority: form.priority || 'MEDIUM',
    reason: form.reason || 'SCHEDULED',
    openingOdometer: toNumber(form.openingOdometer),
    scheduledTimelapseDays: toNumber(form.scheduledTimelapseDays),
    technicianId: toNumber(form.technicianId),
  });
}

export function parseScheduleOrder(form: OrderForm): ParsedPayload<ScheduleMaintenanceOrderPayload> {
  return parseWith(scheduleMaintenanceOrderSchema, { scheduledTimelapseDays: toNumber(form.scheduledTimelapseDays) });
}

export function parseCompleteOrder(form: OrderForm): ParsedPayload<CompleteMaintenanceOrderPayload> {
  return parseWith(completeMaintenanceOrderSchema, { closingOdometer: toNumber(form.closingOdometer) });
}

export function parseCancelOrder(form: OrderForm): ParsedPayload<CancelMaintenanceOrderPayload> {
  return parseWith(cancelMaintenanceOrderSchema, { reason: form.reason ?? '' });
}

export function parseRegisterJob(form: OrderForm): ParsedPayload<RegisterJobPayload> {
  return parseWith(registerJobSchema, { description: form.description ?? '', completed: form.completed === 'true' });
}

export function parseRequestParts(form: OrderForm): ParsedPayload<RequestPartsPayload> {
  return parseWith(requestPartsSchema, { partName: form.partName ?? '', quantity: toNumber(form.quantity) });
}

export function parseReceiveParts(form: OrderForm): ParsedPayload<ReceivePartsPayload> {
  return parseWith(receivePartsSchema, { partsRequestId: toNumber(form.partsRequestId) });
}

export function parseRegisterCost(form: OrderForm): ParsedPayload<RegisterCostPayload> {
  return parseWith(registerCostSchema, { amount: toNumber(form.amount), currency: (form.currency ?? '').trim() || 'PEN' });
}
