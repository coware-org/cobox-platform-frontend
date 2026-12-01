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

/**
 * Esquema para registrar trabajo
 */
export const registerJobSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "La descripción es requerida")
    .max(2000, "La descripción no puede exceder 2000 caracteres"),
  completed: z.boolean().optional().default(false),
});

/**
 * Esquema para solicitar repuestos
 */
export const requestPartsSchema = z.object({
  partName: z
    .string()
    .trim()
    .min(1, "El nombre del repuesto es requerido")
    .max(255, "El nombre no puede exceder 255 caracteres"),
  quantity: z
    .number({ error: "Indica la cantidad" })
    .int("La cantidad debe ser un entero positivo")
    .positive("La cantidad debe ser un entero positivo"),
});

/**
 * Esquema para recibir repuestos
 */
export const receivePartsSchema = z.object({
  partsRequestId: z
    .number({ error: "Selecciona la solicitud de repuesto" })
    .int("Selecciona la solicitud de repuesto")
    .positive("Selecciona la solicitud de repuesto"),
});

/**
 * Esquema para registrar costo
 */
export const registerCostSchema = z.object({
  amount: z.number({ error: "Indica el monto" }).positive("El monto debe ser positivo"),
  currency: z
    .string()
    .min(1, "La moneda es requerida")
    .max(10, "La moneda no puede exceder 10 caracteres"),
});

/**
 * Esquema para regla de mantenimiento
 */
// Un umbral vacio es null ("no aplica"), nunca 0; la regla vence por lo que ocurra primero,
// asi que basta con uno de los dos.
export const maintenanceRuleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "El nombre de la regla es requerido")
      .max(255, "El nombre no puede exceder 255 caracteres"),
    thresholdKm: z
      .number({ error: "El umbral en km debe ser un número entero positivo" })
      .int("El umbral en km debe ser un número entero positivo")
      .positive("El umbral en km debe ser un número entero positivo")
      .nullable(),
    thresholdDays: z
      .number({ error: "El umbral en días debe ser un número entero positivo" })
      .int("El umbral en días debe ser un número entero positivo")
      .positive("El umbral en días debe ser un número entero positivo")
      .nullable(),
  })
  .refine((rule) => rule.thresholdKm !== null || rule.thresholdDays !== null, {
    message: "Cada regla necesita al menos un umbral: km o días",
  });

/**
 * Esquema para crear cronograma
 */
export const createMaintenanceScheduleSchema = z.object({
  vehicleId: z.number({ error: "Elige el vehículo de la lista" }).int().positive("Elige el vehículo de la lista"),
  rules: z
    .array(maintenanceRuleSchema)
    .min(1, "Al menos una regla es requerida"),
});

/**
 * Esquema para actualizar reglas
 */
export const updateMaintenanceRulesSchema = z.object({
  rules: z
    .array(maintenanceRuleSchema)
    .min(1, "Al menos una regla es requerida"),
});

// Tipos derivados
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
export type RegisterJobFormData = z.infer<typeof registerJobSchema>;
export type RequestPartsFormData = z.infer<typeof requestPartsSchema>;
export type ReceivePartsFormData = z.infer<typeof receivePartsSchema>;
export type RegisterCostFormData = z.infer<typeof registerCostSchema>;
export type MaintenanceRuleFormData = z.infer<typeof maintenanceRuleSchema>;
export type CreateMaintenanceScheduleFormData = z.infer<
  typeof createMaintenanceScheduleSchema
>;
export type UpdateMaintenanceRulesFormData = z.infer<
  typeof updateMaintenanceRulesSchema
>;
