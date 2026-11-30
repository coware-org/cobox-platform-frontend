import { statusSpec } from '../../lib/domain/statuses.ts';
import type { IncidentSourceType, IncidentStatus } from './types';

/**
 * Etiquetas del estado del INCIDENTE (no confundir con alerta ni análisis). Salen del mapa único de
 * estados (ux-foundations R2): "En curso", no "En Progreso".
 */
export const incidentStatusLabels: Record<IncidentStatus, string> = {
  OPEN: statusSpec('incident.status', 'OPEN').label,
  IN_PROGRESS: statusSpec('incident.status', 'IN_PROGRESS').label,
  ESCALATED: statusSpec('incident.status', 'ESCALATED').label,
  RESOLVED: statusSpec('incident.status', 'RESOLVED').label,
  CLOSED: statusSpec('incident.status', 'CLOSED').label,
};

/** Transiciones de estado validas segun el backend. */
export const incidentStatusTransitions: Record<IncidentStatus, IncidentStatus[]> = {
  OPEN: ['IN_PROGRESS', 'ESCALATED', 'CLOSED'],
  IN_PROGRESS: ['ESCALATED', 'RESOLVED', 'CLOSED'],
  ESCALATED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED'],
  CLOSED: [], // Estado final
};

/** Origen del incidente (`incidents.source_type`): "Alerta IA", "Conductor" o "Gestor". */
export function incidentSourceLabel(source: IncidentSourceType | string | null | undefined): string {
  return statusSpec('incident.source', source || 'MANUAL').label;
}
