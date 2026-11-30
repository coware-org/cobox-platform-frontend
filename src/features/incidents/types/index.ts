import type { DegradedSection } from '@/types';

/** Backend Response Types - Mapeo directo desde API */

export type IncidentSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type IncidentStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "ESCALATED"
  | "RESOLVED"
  | "CLOSED";

/** Origen: alerta de SmartVision, reporte del conductor (app movil) o alta manual web. */
export type IncidentSourceType = 'AI_ALERT' | 'DRIVER' | 'MANUAL';

export type BackendIncidentResource = {
  id: number;
  incidentId: string; // UUID
  type: string;
  description: string;
  reportedAt: string; // ISO datetime
  severity: IncidentSeverity;
  status: IncidentStatus;
  responsibleUserId?: number;
  sourceType?: IncidentSourceType | null;
  sourceAlertId?: string | null;
  sourceClientEvidenceId?: string | null;
};

/** Frontend Domain Model */

export type Incident = {
  id: number; // Backend ID (no usamos incidentId como PK)
  incidentId: string; // UUID del backend
  type: string;
  description: string;
  reportedAt: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  responsibleUserId?: number;
  sourceType?: IncidentSourceType | null;
  sourceAlertId?: string | null;
  sourceClientEvidenceId?: string | null;
  /** Fecha de resolucion (ISO 8601 UTC). null mientras no este resuelto. */
  resolvedAt?: string | null;
  /** Conductor, ruta y pedido de la evidencia (R6.4). null si no se conocen. */
  driverId?: number | null;
  routeId?: number | null;
  orderId?: number | null;
};

/** Contexto operativo del incidente, el mismo que el de la alerta y el analisis (R1.3). */
export type IncidentOperationalContext = {
  driverId: number | null;
  driverName: string | null;
  routeId: number | null;
  routeTitle: string | null;
  vehicleId: number | null;
  vehiclePlate: string | null;
  orderId: number | null;
  orderLabel: string | null;
};

/** `GET /api/v1/desktop/incidents/{incidentId}` (R1.2). */
export type IncidentDetail = {
  incident: Incident;
  context: IncidentOperationalContext;
  degradedSections: DegradedSection[];
};

/** Request Payloads */

export type CreateIncidentPayload = {
  type: string;
  description: string;
  severity: IncidentSeverity;
  responsibleUserId: number;
};

export type UpdateIncidentStatusPayload = {
  status: IncidentStatus;
};

export type AssignResponsiblePayload = {
  responsibleUserId: number;
};
