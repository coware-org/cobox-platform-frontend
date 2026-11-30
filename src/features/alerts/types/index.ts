import type { DegradedSection } from '@/types';
import type { EvidenceAnalysisDetailView } from '@/features/evidence-analyses/types';

export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type Alert = {
  evidenceId: string | null;
  degradedSections?: DegradedSection[];
  id: number | null;
  alertId: string;
  status: AlertStatus;
  severity: AlertSeverity;
  type: string | null;
  message: string | null;
  /** Codigo estable del mensaje (V4). La web redacta el texto; `message` queda por compatibilidad. */
  messageCode: string | null;
  /** Parametros del mensaje. `{}` si el codigo no lleva o la alerta es anterior a V4. */
  messageParams: Record<string, unknown>;
  driverId: number | null;
  driverName: string | null;
  routeId: number | null;
  routeTitle: string | null;
  vehicleId: number | null;
  vehiclePlate: string | null;
  orderId: number | null;
  orderLabel: string | null;
  evidenceUrl: string | null;
  analysisSummary: string | null;
  createdAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  linkedIncidentId: string | null;
};

/** Incidente vinculado a la alerta, con su estado actual en incident-service (R7.3). */
export type LinkedIncidentSummary = {
  id: number | null;
  incidentId: string;
  type: string | null;
  sourceType: string | null;
  status: string;
  severity: string | null;
  reportedAt: string | null;
  resolvedAt: string | null;
};

/**
 * Detalle de la alerta leido de `GET /api/v1/desktop/smartvision/alerts/{alertId}` (R1.1). Lleva
 * lo mismo que la fila del listado (mismo `context`) mas el analisis, el incidente vinculado y la
 * auditoria. La alerta conserva su estado propio, independiente del analisis y del incidente.
 */
export type AlertDetail = Alert & {
  resolutionNotes: string | null;
  /** Subject del JWT de quien la reconocio (R8.1). */
  acknowledgedBy: string | null;
  /** Subject del JWT, o `incident:<id>` si la cerro su incidente. */
  resolvedBy: string | null;
  reopenedAt: string | null;
  reopenedBy: string | null;
  reopenNotes: string | null;
  /** null si no se pudo leer: el motivo esta en `degradedSections` (`smartvision.analysis`). */
  analysis: EvidenceAnalysisDetailView | null;
  /** null si no hay incidente o si no se pudo leer (`incident` en `degradedSections`). */
  incident: LinkedIncidentSummary | null;
};

export type ResolveAlertPayload = {
  resolutionNotes: string;
};

export type ReopenAlertPayload = {
  notes: string;
};

/** `IncidentFromAlertResource` de ai-validation. */
export type CreateIncidentFromAlertResult = {
  /** UUID del incidente creado o vinculado. */
  incidentId: string | null;
  created: boolean;
  /** `DRIVER_REPORT_EXISTS`: se vinculo el incidente que el conductor ya habia reportado (R6.3). */
  reason: string | null;
};

export type AlertsSummary = {
  alerts: Alert[];
  degradedSections: DegradedSection[];
};