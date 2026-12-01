/**
 * Mapa único de estados (ux-foundations R2): dominio → valor → { etiqueta, tono, orden }.
 * Los textos son el glosario de `05-auditoria-ux.md` §5.1 aplicado; cambiar uno es cambiar el
 * glosario, y se hace aquí. El orden de cada dominio es su orden semántico (R2.6): lo usan las
 * ordenaciones de las tablas y, en el paso 4, la barra segmentada del dashboard.
 *
 * Cada mapa se declara con `satisfies Record<TipoDelDominio, Entry>`: un valor nuevo en el tipo
 * sin etiqueta no compila, y `tests/ux-statuses.test.ts` fija los valores y su orden.
 */
import type { AlertSeverity, AlertStatus } from '../../features/alerts/types/index.ts';
import type { DriverAccountStatus, DriverStatus } from '../../features/drivers/types/index.ts';
import type { EvidenceAnalysisStatus } from '../../features/evidence-analyses/types/index.ts';
import type { IncidentSeverity, IncidentSourceType, IncidentStatus } from '../../features/incidents/types/index.ts';
import type {
  MaintenanceOrderStatus,
  PartLineStatus,
  PlanDueStatus,
  PriceStatus,
  MaintenancePriority,
  MaintenanceType,
  MaintenanceScheduleStatus,
  PartsRequestStatus,
} from '../../features/maintenance/types/index.ts';
import type { OrderStatus } from '../../features/orders/types/index.ts';
import type { ReportRunStatus } from '../../features/reports/types/index.ts';
import type { RouteStatus } from '../../features/routes/types/index.ts';
import type { VehicleStatus } from '../../features/vehicles/types/index.ts';
import type { TicketCategory, TicketPriority, TicketStatus } from '../../modules/support/types/ticket.ts';
import type { Tone } from '../tokens.ts';

export type { Tone } from '../tokens.ts';

export type StatusSpec = { label: string; tone: Tone; order: number; description?: string };

type Entry = { label: string; tone: Tone; description?: string };

const e = (label: string, tone: Tone, description?: string): Entry =>
  description ? { label, tone, description } : { label, tone };

/**
 * Severidad y prioridad, por valor e igual en todos los dominios ([D2], R2.2): una alerta "Alta"
 * se ve igual que un incidente "Alta". Mismo género en badges y KPI (R3.7).
 */
const SEVERITY = {
  CRITICAL: e('Crítica', 'critical'),
  HIGH: e('Alta', 'warning'),
  MEDIUM: e('Media', 'info'),
  LOW: e('Baja', 'neutral'),
} satisfies Record<IncidentSeverity & AlertSeverity & MaintenancePriority & TicketPriority, Entry>;

const STATUS_MAPS = {
  'incident.status': {
    OPEN: e('Abierto', 'warning'),
    ESCALATED: e('Escalado', 'critical'),
    IN_PROGRESS: e('En curso', 'info'),
    RESOLVED: e('Resuelto', 'ok'),
    CLOSED: e('Cerrado', 'neutral'),
  } satisfies Record<IncidentStatus, Entry>,
  'incident.severity': SEVERITY,
  'incident.source': {
    AI_ALERT: e('Alerta IA', 'neutral'),
    DRIVER: e('Conductor', 'neutral'),
    MANUAL: e('Gestor', 'neutral'),
  } satisfies Record<IncidentSourceType, Entry>,
  'alert.status': {
    OPEN: e('Abierta', 'warning'),
    ACKNOWLEDGED: e('Reconocida', 'info'),
    RESOLVED: e('Resuelta', 'ok'),
  } satisfies Record<AlertStatus, Entry>,
  'alert.severity': SEVERITY,
  // "El análisis": masculino.
  'analysis.status': {
    FRAUD_SUSPECTED: e('Fraude sospechado', 'critical'),
    REVIEW_REQUIRED: e('Requiere revisión', 'warning'),
    RECAPTURE_REQUIRED: e('Requiere nueva captura', 'warning'),
    DEGRADED: e('Validación incompleta', 'unavailable', 'Validación incompleta: sin datos de recorrido de la ruta'),
    FAILED: e('Fallido', 'unavailable'),
    PROCESSING: e('En análisis', 'info'),
    PENDING: e('Pendiente', 'neutral'),
    COMPLETED: e('Completado', 'ok'),
  } satisfies Record<EvidenceAnalysisStatus, Entry>,
  'route.status': {
    IN_PROGRESS: e('En curso', 'info'),
    PLANNED: e('Planificada', 'neutral'),
    COMPLETED: e('Completada', 'ok'),
    CANCELLED: e('Cancelada', 'neutral'),
  } satisfies Record<RouteStatus, Entry>,
  'order.status': {
    RECEIVED: e('Recibida', 'neutral'),
    PROCESSING: e('En preparación', 'neutral'),
    READY_FOR_DISPATCH: e('Lista para despacho', 'info'),
    IN_TRANSIT: e('En tránsito', 'info'),
    DELIVERED: e('Entregada', 'ok'),
    CANCELLED: e('Cancelada', 'neutral'),
  } satisfies Record<OrderStatus, Entry>,
  'vehicle.status': {
    OUT_OF_SERVICE: e('Fuera de servicio', 'critical'),
    IN_MAINTENANCE: e('En mantenimiento', 'warning'),
    ON_ROUTE: e('En ruta', 'info'),
    OPERATIONAL: e('Operativo', 'ok'),
  } satisfies Record<VehicleStatus, Entry>,
  // ASSIGNED y OFFLINE son legacy del tipo del frontend: fleet no los emite y salen "Desconocido".
  // "En ruta" se mantiene: con dispatch-assignment R5.2 significa "ejecutando una ruta" (R3.8).
  'driver.status': {
    UNAVAILABLE: e('No disponible', 'neutral'),
    ON_BREAK: e('En descanso', 'neutral'),
    ON_ROUTE: e('En ruta', 'info'),
    AVAILABLE: e('Disponible', 'ok'),
  } satisfies Record<Exclude<DriverStatus, 'ASSIGNED' | 'OFFLINE'>, Entry>,
  'driver.account': {
    PENDING_ACTIVATION: e('Pendiente de activación', 'warning'),
    ACTIVE: e('Activo', 'ok'),
  } satisfies Record<DriverAccountStatus, Entry>,
  // La orden de trabajo (OT): femenino.
  'maintenance.status': {
    OPEN: e('Abierta', 'warning'),
    SCHEDULED: e('Programada', 'info'),
    IN_PROGRESS: e('En curso', 'info'),
    AWAITING_PARTS: e('Esperando repuestos', 'warning'),
    COMPLETED: e('Completada', 'ok'),
    CLOSED: e('Cerrada', 'neutral'),
    CANCELLED: e('Cancelada', 'neutral'),
  } satisfies Record<MaintenanceOrderStatus, Entry>,
  'maintenance.priority': SEVERITY,
  // El mantenimiento: masculino. Es un tipo, no una alarma: todos en neutral.
  'maintenance.type': {
    PREVENTIVE: e('Preventivo', 'neutral'),
    CORRECTIVE: e('Correctivo', 'neutral'),
    PREDICTIVE: e('Predictivo', 'neutral'),
  } satisfies Record<MaintenanceType, Entry>,
  // El repuesto de una OT: masculino. Solicitado espera al proveedor.
  'maintenance.part': {
    REQUESTED: e('Solicitado', 'warning'),
    RECEIVED: e('Recibido', 'ok'),
  } satisfies Record<PartsRequestStatus, Entry>,
  'maintenance.partLine': {
    PLANNED: e('Planificado', 'neutral'),
    PENDING_STOCK: e('Pendiente de stock', 'warning'),
    ISSUED: e('Entregado', 'ok'),
    RETURNED: e('Devuelto', 'neutral'),
    CANCELLED: e('Cancelado', 'neutral'),
  } satisfies Record<PartLineStatus, Entry>,
  'maintenance.planDue': {
    OVERDUE: e('Vencido', 'critical'),
    DUE_SOON: e('Por vencer', 'warning'),
    OK: e('Al día', 'ok'),
    NO_BASELINE: e('Sin línea base', 'neutral'),
    NO_READING: e('Sin lectura', 'neutral'),
    IN_WORK_ORDER: e('En OT', 'info'),
  } satisfies Record<PlanDueStatus, Entry>,
  'maintenance.priceStatus': {
    SIMULADO: e('Precio simulado', 'neutral', 'Precio de referencia del catálogo simulado'),
    PENDIENTE: e('Pendiente de verificar', 'warning'),
    VERIFICADO: e('Verificado', 'ok'),
  } satisfies Record<PriceStatus, Entry>,
  // El plan de mantenimiento: masculino. Inactivo no es una alarma.
  'maintenance.plan': {
    ACTIVE: e('Activo', 'ok'),
    INACTIVE: e('Inactivo', 'neutral'),
  } satisfies Record<MaintenanceScheduleStatus, Entry>,
  // El reporte: masculino.
  'report.run': {
    PENDING: e('En preparación', 'info'),
    COMPLETED: e('Listo', 'ok'),
    FAILED: e('Fallido', 'warning'),
  } satisfies Record<ReportRunStatus, Entry>,
  'ticket.status': {
    OPEN: e('Abierto', 'warning'),
    IN_PROGRESS: e('En curso', 'info'),
    RESOLVED: e('Resuelto', 'ok'),
    CLOSED: e('Cerrado', 'neutral'),
  } satisfies Record<TicketStatus, Entry>,
  'ticket.priority': SEVERITY,
  // La categoría de un ticket: es un tema, no una alarma (como el tipo de OT), todos en neutral.
  'ticket.category': {
    LOGIN: e('Inicio de sesión', 'neutral'),
    GPS: e('Ubicación (GPS)', 'neutral'),
    CAMERA: e('Cámara', 'neutral'),
    SYNCHRONIZATION: e('Sincronización', 'neutral'),
    APPLICATION_ERROR: e('Error de la aplicación', 'neutral'),
    OTHER: e('Otros', 'neutral'),
  } satisfies Record<TicketCategory, Entry>,
} as const;

export type StatusDomain = keyof typeof STATUS_MAPS;

export const STATUS_DOMAINS = Object.keys(STATUS_MAPS) as StatusDomain[];

const UNKNOWN_ORDER = 998;
const MISSING_ORDER = 999;

function entries(domain: StatusDomain): Record<string, Entry> {
  return STATUS_MAPS[domain];
}

/**
 * Etiqueta, tono y orden de un valor. Nunca revienta ni pinta vacío (R2.4): un null o un vacío
 * es "Sin dato" en `unavailable`, y un valor desconocido, "Desconocido (CÓDIGO)" en `neutral`.
 */
export function statusSpec(domain: StatusDomain, value: string | null | undefined): StatusSpec {
  const code = typeof value === 'string' ? value.trim() : '';
  if (!code) return { label: 'Sin dato', tone: 'unavailable', order: MISSING_ORDER };
  const map = entries(domain);
  if (!Object.hasOwn(map, code)) {
    if (import.meta.env?.DEV) console.warn(`[statuses] ${domain} sin etiqueta para "${code}"`);
    return { label: `Desconocido (${code})`, tone: 'neutral', order: UNKNOWN_ORDER };
  }
  return { ...map[code], order: Object.keys(map).indexOf(code) };
}

/** Valores del dominio en su orden semántico (R2.6). */
export function statusOrder(domain: StatusDomain): string[] {
  return Object.keys(entries(domain));
}
