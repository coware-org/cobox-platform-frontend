import { numberField, operationalContext, record, rowDegradedSections, textField } from "../../../utils/smartvision.ts";
import type { BackendIncidentResource, Incident, IncidentDetail } from "../types";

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
    resolvedAt: textField(source, "resolvedAt"),
    driverId: numberField(source, "driverId"),
    routeId: numberField(source, "routeId"),
    orderId: numberField(source, "orderId"),
  };
}

/**
 * `DesktopIncidentDetailResource` del BFF: el incidente con el mismo `context` que la alerta y el
 * analisis. Lo que no se pudo leer queda null y su motivo en `degradedSections`.
 */
export function toIncidentDetail(data: unknown): IncidentDetail {
  const outer = record(data);
  const incident = record(outer.incident);
  if (!textField(incident, "incidentId")) {
    throw new Error("El detalle del incidente llego vacio o con un formato no reconocido.");
  }
  return {
    incident: toIncident(incident),
    // Solo `context`: los ids del incidente no deben suplir una parte que el BFF no pudo leer.
    context: operationalContext({ context: outer.context }, {}),
    degradedSections: rowDegradedSections({ context: outer.context }),
  };
}
