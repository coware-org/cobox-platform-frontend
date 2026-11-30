import { z } from "zod";
import type {
  MaintenanceType,
  MaintenancePriority,
  MaintenanceReason,
} from "../types";

/**
 * Esquema para crear orden de mantenimiento
 */
export const createMaintenanceOrderSchema = z.object({
  vehicleId: z
    .number({ error: "Elige el vehículo de la lista" })
    .int("Elige el vehículo de la lista")
    .positive("Elige el vehículo de la lista"),
  maintenanceType: z.enum(["PREVENTIVE", "CORRECTIVE", "PREDICTIVE"] as const, {
    error: "Elige el tipo de mantenimiento",
  }) as z.ZodType<MaintenanceType>,
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const, {
    error: "Elige la prioridad",
  }) as z.ZodType<MaintenancePriority>,
  reason: z.enum(["SCHEDULED", "BREAKDOWN", "INSPECTION", "OTHER"] as const, {
    error: "Elige el motivo",
  }) as z.ZodType<MaintenanceReason>,
  openingOdometer: z
    .number({ error: "Indica el odómetro inicial" })
    .nonnegative("El odómetro no puede ser negativo"),
  scheduledTimelapseDays: z
    .number({ error: "Indica los días programados" })
    .int("Los días deben ser un entero positivo")
    .positive("Los días deben ser un entero positivo"),
  technicianId: z
    .number({ error: "Elige al técnico de la lista" })
    .int("Elige al técnico de la lista")
    .positive("Elige al técnico de la lista")
    .optional(),
});

/**
 * Esquema para programar orden
 */
export const scheduleMaintenanceOrderSchema = z.object({
  scheduledTimelapseDays: z
    .number({ error: "Indica los días programados" })
    .int("Los días deben ser un entero positivo")
    .positive("Los días deben ser un entero positivo"),
});

/**
 * Esquema para completar orden
 */
export const completeMaintenanceOrderSchema = z.object({
  closingOdometer: z
    .number({ error: "Indica el odómetro final" })
    .nonnegative("El odómetro no puede ser negativo"),
});

/**
 * Esquema para cancelar orden
 */
export const cancelMaintenanceOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Escribe el motivo de la cancelación")
    .max(500, "El motivo no puede pasar de 500 caracteres"),
});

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
