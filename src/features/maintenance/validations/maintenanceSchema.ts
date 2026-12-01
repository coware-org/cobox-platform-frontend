import { z } from "zod";
import type {
  MaintenanceType,
  MaintenancePriority,
  MaintenanceReason,
} from "../types";

const limaDateTime = z.iso.datetime({ offset: true, error: 'Indica una fecha y hora válidas' })
  .transform((value) => new Date(value).toISOString());
const windowFields = { plannedStart: limaDateTime, plannedEnd: limaDateTime };
const windowOrder = { path: ['plannedEnd'], message: 'El fin debe ser posterior al inicio' };

export const createMaintenanceOrderSchema = z.object({
  vehicleId: z.number({ error: 'Elige el vehículo de la lista' }).int().positive(),
  maintenanceType: z.enum(['PREVENTIVE', 'CORRECTIVE', 'PREDICTIVE']) as z.ZodType<MaintenanceType>,
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']) as z.ZodType<MaintenancePriority>,
  reason: z.enum(['SCHEDULED', 'BREAKDOWN', 'INSPECTION', 'OTHER']) as z.ZodType<MaintenanceReason>,
  plannedStart: limaDateTime.optional(),
  plannedEnd: limaDateTime.optional(),
  technicianId: z.number({ error: 'Elige al técnico de la lista' }).int().positive().optional(),
}).refine((input) => Boolean(input.plannedStart) === Boolean(input.plannedEnd), {
  path: ['plannedEnd'], message: 'Indica el inicio y el fin de la ventana',
}).refine((input) => !input.plannedStart || !input.plannedEnd || input.plannedEnd > input.plannedStart, windowOrder);

export const scheduleMaintenanceOrderSchema = z.object(windowFields)
  .refine((input) => input.plannedEnd > input.plannedStart, windowOrder);

const odometer = (message: string) => z.number({ error: message })
  .int('El odómetro debe expresarse en kilómetros enteros').nonnegative('El odómetro no puede ser negativo');
const engineHours = z.number().min(0).max(99999999.9).multipleOf(0.1).optional();

export const startMaintenanceOrderSchema = z.object({
  openingOdometer: odometer('Indica el odómetro inicial'),
  openingEngineHours: engineHours,
});

export const completeMaintenanceOrderSchema = z.object({
  closingOdometer: odometer('Indica el odómetro final'),
  closingEngineHours: engineHours,
});

const cancelNote = z.string().trim().max(500, 'La nota no puede pasar de 500 caracteres');
export const cancelMaintenanceOrderSchema = z.discriminatedUnion('reasonCode', [
  z.object({ reasonCode: z.literal('OTHER'), reason: cancelNote.min(1, 'Escribe el motivo de la cancelación') }),
  z.object({
    reasonCode: z.enum(['NOT_NEEDED', 'DUPLICATE', 'RESCHEDULED', 'EXTERNAL_WORKSHOP', 'VEHICLE_RETIRED'],
      { error: 'Elige el motivo de la cancelación' }),
    reason: cancelNote.optional(),
  }),
]);

export type CreateMaintenanceOrderFormData = z.infer<
  typeof createMaintenanceOrderSchema
>;
export type ScheduleMaintenanceOrderFormData = z.infer<
  typeof scheduleMaintenanceOrderSchema
>;
export type CompleteMaintenanceOrderFormData = z.infer<
  typeof completeMaintenanceOrderSchema
>;
export type CancelMaintenanceOrderFormData = z.infer<
  typeof cancelMaintenanceOrderSchema
>;
