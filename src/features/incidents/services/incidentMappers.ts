import type { BackendIncidentResource, Incident } from "../types";

/**
 * Mapea la respuesta del backend a nuestro modelo de dominio
 */
export function toIncident(backend: BackendIncidentResource | Record<string, unknown>): Incident {
  const source = backend as Record<string, unknown>;

  return {
    id: Number(source.id ?? 0),
    incidentId: String(source.incidentId ?? ""),
    type: String(source.type ?? ""),
    description: String(source.description ?? ""),
    reportedAt: String(source.reportedAt ?? ""),
    severity: (source.severity as Incident["severity"]) ?? "LOW",
    status: (source.status as Incident["status"]) ?? "OPEN",
    responsibleUserId:
      typeof source.responsibleUserId === "number"
        ? source.responsibleUserId
        : undefined,
    sourceType: (source.sourceType as Incident["sourceType"]) ?? "MANUAL",
    sourceAlertId:
      typeof source.sourceAlertId === "string" ? source.sourceAlertId : null,
    sourceClientEvidenceId:
      typeof source.sourceClientEvidenceId === "string"
        ? source.sourceClientEvidenceId
        : null,
  };
}
