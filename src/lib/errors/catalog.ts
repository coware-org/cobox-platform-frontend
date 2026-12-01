/**
 * Catálogo de errores del backend, un bloque por servicio (ux-foundations R9.3). Cada texto dice
 * qué pasó y qué puede hacer el gestor. Se traduce primero por `code` (estable) y, para los
 * servicios que todavía no dan código, por el mensaje.
 *
 * Los códigos de fleet de `dispatch-assignment` (`VEHICLE_BOOKED`, `STALE_VERSION`…) se añaden
 * cuando la vista de despacho los use; mientras tanto, su `message` en español pasa tal cual.
 */
import { statusSpec } from '../domain/statuses.ts';

export type ErrorService = 'ai-validation' | 'incident' | 'maintenance';

/** Texto de un código: recibe el `message` del backend y el cuerpo completo. */
export type CodeMessage = (message: string, body: Record<string, unknown> | null) => string;

export type KnownMessage = { pattern: RegExp; message: (match: RegExpMatchArray) => string };

export function genericByStatus(status: number): string {
  if (status === 400) return 'La solicitud no es válida. Revisa los datos e inténtalo de nuevo.';
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'No tienes permiso para realizar esta acción.';
  if (status === 404) return 'El recurso solicitado no existe o ya no está disponible.';
  if (status === 409) return 'La operación no es compatible con el estado actual. Actualiza la vista e inténtalo de nuevo.';
  if (status >= 500) return 'El servicio no está disponible en este momento. Inténtalo más tarde.';
  return 'No se pudo completar la operación.';
}

/** `campo: regla; campo: regla` → `Regla. Regla.` */
function validationDetail(message: string): string | null {
  const rules = message
    .split(';')
    .map((part) => part.replace(/^\s*[\w.[\]]+:\s*/, '').trim())
    .filter(Boolean)
    .map((rule) => (/[.!?]$/.test(rule) ? rule : `${rule}.`));
  return rules.length ? rules.join(' ') : null;
}

function maintenanceMessage(fallback: string): CodeMessage {
  return (message) => message || fallback;
}

export const ERROR_CODES: Record<ErrorService, Record<string, CodeMessage>> = {
  'ai-validation': {
    ALERT_INVALID_TRANSITION: () =>
      'La alerta ya no admite esta acción en su estado actual (por ejemplo, ya está resuelta o se reabrió). Se actualizó el detalle: revísalo e inténtalo de nuevo.',
    ALERT_ALREADY_LINKED: () =>
      'Esta alerta ya se vinculó a un incidente desde otra sesión. Se actualizó el detalle: abre el incidente vinculado.',
    VALIDATION_ERROR: (message) => validationDetail(message) ?? genericByStatus(400),
  },
  incident: {
    INCIDENT_SOURCE_ALERT_EXISTS: () =>
      'Esta alerta ya tiene un incidente. Abre el incidente existente en lugar de crear otro.',
  },
  maintenance: {
    WORK_ORDER_NOT_FOUND: maintenanceMessage('La OT ya no existe. Actualiza la lista.'),
    JOB_NOT_FOUND: maintenanceMessage('El trabajo ya no está en esta OT. Actualiza el detalle.'),
    PARTS_REQUEST_NOT_FOUND: maintenanceMessage('El pedido ya no está en esta OT. Actualiza el detalle.'),
    LINE_NOT_FOUND: maintenanceMessage('La línea ya no está en esta OT. Actualiza el detalle.'),
    PART_NOT_FOUND: maintenanceMessage('El repuesto ya no está en el catálogo. Actualiza la búsqueda.'),
    PLAN_NOT_FOUND: maintenanceMessage('El plan ya no está disponible. Actualiza la lista.'),
    READING_NOT_FOUND: maintenanceMessage('La lectura ya no está disponible. Actualiza el historial.'),
    WORK_ORDER_TRANSITION_INVALID: maintenanceMessage('El estado de la OT no permite esta acción. Actualiza el detalle.'),
    WORK_ORDER_NOT_EDITABLE: maintenanceMessage('La OT no admite este cambio. Revisa su estado.'),
    STALE_VERSION: maintenanceMessage('Otra persona cambió la OT. Actualiza el detalle.'),
    MAINTENANCE_ALREADY_OPEN: maintenanceMessage('El vehículo ya tiene una OT abierta. Añade el trabajo a esa OT.'),
    PRICE_UNVERIFIED: maintenanceMessage('El precio todavía no está verificado. Elige otra opción del catálogo.'),
    PRICE_NOT_AVAILABLE: maintenanceMessage('El repuesto no tiene precio vigente. Elige otro repuesto.'),
    LABOR_RATE_NOT_AVAILABLE: maintenanceMessage('La tarifa no está vigente. Elige otra tarifa.'),
    PART_NOT_COMPATIBLE: maintenanceMessage('El repuesto no es compatible con el vehículo. Elige otro.'),
    PART_INACTIVE: maintenanceMessage('El repuesto está inactivo. Elige uno del catálogo vigente.'),
    LEGACY_COST_PRESENT: maintenanceMessage('La OT ya tiene un costo registrado. Revisa su historial de costos.'),
    COST_IS_COMPUTED: maintenanceMessage('La OT calcula su costo desde las líneas. Edita las líneas que correspondan.'),
    PARTS_PENDING: maintenanceMessage('Hay repuestos sin recibir. Registra su recepción antes de completar la OT.'),
    LABOR_PENDING: maintenanceMessage('Quedan tareas de mano de obra. Complétalas antes de continuar.'),
    JOBS_PENDING: maintenanceMessage('Quedan trabajos pendientes. Complétalos antes de continuar.'),
    WORK_ORDER_EMPTY: maintenanceMessage('Registra al menos una tarea, un trabajo o un importe antes de completar la OT.'),
    ODOMETER_BELOW_OPENING: maintenanceMessage('El odómetro final es menor que el inicial. Revisa la lectura.'),
    ODOMETER_BELOW_LAST_READING: maintenanceMessage('El odómetro es menor que la última lectura. Revisa el historial.'),
    ENGINE_HOURS_BELOW_LAST_READING: maintenanceMessage('Las horas de motor son menores que la última lectura. Revisa el historial.'),
    RETURN_NOT_ALLOWED: maintenanceMessage('Solo se pueden devolver los repuestos entregados. Revisa el estado de la línea.'),
    LINE_NOT_PENDING: maintenanceMessage('La línea ya no espera stock. Actualiza el detalle.'),
    LINE_NOT_DELETABLE: maintenanceMessage('La línea conserva el historial de la OT. Revisa su estado.'),
    STOCK_INSUFFICIENT: maintenanceMessage('El stock no alcanza para entregar este repuesto. Registra una recepción.'),
    STOCK_CONFLICT: maintenanceMessage('El stock cambió mientras editabas la OT. Actualiza el detalle.'),
    PLAN_NOT_APPLICABLE: maintenanceMessage('El plan corresponde a otro modelo. Selecciona un plan para este vehículo.'),
    PLAN_INACTIVE: maintenanceMessage('El plan está inactivo. Actívalo antes de usarlo.'),
    PLAN_ALREADY_IN_WORK_ORDER: maintenanceMessage('El ciclo del plan ya está ligado a una OT. Abre esa orden.'),
    VEHICLE_MODEL_UNKNOWN: maintenanceMessage('El vehículo no tiene modelo de catálogo. Asigna un modelo para continuar.'),
    ENDPOINT_RETIRED: maintenanceMessage('La acción se retiró. Usa las líneas de la OT.'),
    UNKNOWN_FIELD: maintenanceMessage('La solicitud incluye un campo que esta acción no acepta. Revisa los datos.'),
    QUANTITY_INVALID: maintenanceMessage('La cantidad no es válida. Revisa su valor y su unidad.'),
    HOURS_INVALID: maintenanceMessage('Ingresa las horas en múltiplos de 0.25.'),
    WINDOW_INVALID: maintenanceMessage('Revisa que el fin de la programación sea posterior al inicio.'),
    CANCEL_REASON_REQUIRED: maintenanceMessage('Elige un motivo. Si eliges Otro, escribe entre 5 y 500 caracteres.'),
    ODOMETER_REQUIRED: maintenanceMessage('Ingresa el odómetro de apertura para arrancar la OT.'),
    VEHICLE_MODEL_NOT_FOUND: maintenanceMessage('El modelo ya no está disponible. Actualiza la lista.'),
    SUPPLIER_NOT_FOUND: maintenanceMessage('El proveedor ya no está disponible. Actualiza la lista.'),
    PLAN_TASK_NOT_FOUND: maintenanceMessage('La tarea ya no está disponible. Actualiza el plan.'),
    VMRS_COMPONENT_NOT_FOUND: maintenanceMessage('El componente VMRS ya no está disponible. Actualiza el catálogo.'),
    VEHICLE_NOT_FOUND: () =>
      'El vehículo ya no existe en la flota. Elige otro vehículo de la lista e inténtalo de nuevo.',
    FLEET_UNAVAILABLE: () =>
      'No se pudo comprobar el vehículo porque la flota no responde. Inténtalo de nuevo en unos minutos.',
  },
};

/** Todos los códigos en un solo mapa. Un código no se repite entre servicios (lo fija un test). */
export const CODE_MESSAGES: Record<string, CodeMessage> = Object.assign({}, ...Object.values(ERROR_CODES));

const incidentStatus = (status: string) => statusSpec('incident.status', status).label;
const workOrderStatus = (status: string) => statusSpec('maintenance.status', status).label;

/** Mensajes sin código que ya conocemos (excepciones de transición y de "no encontrado"). */
export const KNOWN_MESSAGES: Record<ErrorService, KnownMessage[]> = {
  'ai-validation': [
    {
      pattern: /^Resolved alerts cannot be linked to new incidents/i,
      message: () => 'La alerta ya está resuelta: no se pueden crear incidentes desde ella.',
    },
    {
      pattern: /^Resolved alerts cannot be acknowledged/i,
      message: () => 'La alerta ya está resuelta: no se puede reconocer.',
    },
    {
      pattern: /^AI alert not found/i,
      message: () => 'La alerta no existe o ya no está disponible. Actualiza la lista.',
    },
    {
      pattern: /^Evidence analysis not found/i,
      message: () => 'Todavía no hay un análisis registrado para esta evidencia.',
    },
  ],
  incident: [
    {
      pattern: /^Incident not found/i,
      message: () => 'El incidente no existe o ya no está disponible. Actualiza la lista.',
    },
    {
      pattern: /^Cannot transition incident status from (\w+) to (\w+)/i,
      message: ([, from, to]) => `No se puede cambiar el incidente de "${incidentStatus(from)}" a "${incidentStatus(to)}".`,
    },
    {
      pattern: /^Invalid incident request/i,
      message: () => 'Los datos del incidente no son válidos. Revisa el formulario.',
    },
  ],
  maintenance: [
    {
      // maintenance-service lanza la misma excepción si quedan trabajos o repuestos pendientes, o si
      // el odómetro final es menor que el inicial (`MaintenanceOrder.complete`). Hasta que dé
      // códigos (BE-p), se nombran las tres causas en lugar de culpar a la transición.
      pattern: /^Cannot transition maintenance order status from IN_PROGRESS to COMPLETED/i,
      message: () =>
        'No se pudo completar la OT: revisa que no queden trabajos pendientes ni repuestos sin recibir, y que el odómetro final no sea menor que el inicial.',
    },
    {
      pattern: /^Cannot transition maintenance order status from (\w+) to (\w+)/i,
      message: ([, from, to]) =>
        `La OT ya no admite este cambio: pasar de "${workOrderStatus(from)}" a "${workOrderStatus(to)}". Actualiza la vista e inténtalo de nuevo.`,
    },
    {
      pattern: /^Cannot register maintenance cost in currency \S+ because current currency is (\S+)/i,
      message: ([, current]) => `Esta OT ya tiene costos en ${current}: registra el costo en esa moneda.`,
    },
  ],
};
