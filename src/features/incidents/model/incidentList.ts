/**
 * Cifras, filtros y orden de la lista de incidentes (ux-foundations R2.6, R7, R10). Lógica pura:
 * la página la pinta y los tests la fijan.
 */
import { incidentTypeLabel } from '@/lib/domain/glossary';
import { statusSpec } from '@/lib/domain/statuses';
import { enumValue, type Codec } from '@/lib/urlState';
import { parseApiDate } from '@/utils/dates';
import type { Incident, IncidentSeverity, IncidentStatus } from '../types';

export const INCIDENT_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const satisfies readonly IncidentSeverity[];
/** En el orden del mapa de estados: lo pendiente primero. */
export const INCIDENT_STATUSES = ['OPEN', 'ESCALATED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const satisfies readonly IncidentStatus[];
/** Activo: todavía hay que hacer algo (abierto, escalado o en curso). */
export const ACTIVE_STATUSES: readonly IncidentStatus[] = ['OPEN', 'ESCALATED', 'IN_PROGRESS'];

/** El filtro de estado: los activos (por defecto), todos o uno concreto. */
export const STATUS_FILTERS = ['active', 'all', ...INCIDENT_STATUSES] as const;
export type IncidentStatusFilter = (typeof STATUS_FILTERS)[number];

/**
 * `?status=` de la lista. Además de sus valores, lee la lista explícita de los activos
 * (`OPEN,IN_PROGRESS,ESCALATED`, en cualquier orden) como "activos": es la forma en que la enlaza
 * el dashboard de atención (attention-dashboard R9).
 */
export function incidentStatusFilter(): Codec<IncidentStatusFilter> {
  const base = enumValue(STATUS_FILTERS, { default: 'active' });
  const isActiveList = (raw: string) => {
    const items = new Set(raw.split(',').map((item) => item.trim()));
    return items.size === ACTIVE_STATUSES.length && ACTIVE_STATUSES.every((status) => items.has(status));
  };
  return {
    defaultValue: base.defaultValue,
    parse: (raw) => base.parse(raw) ?? (isActiveList(raw) ? 'active' : undefined),
    serialize: (value) => base.serialize(value),
  };
}

/** `?responsible=none`: solo los que nadie ha tomado (destino de K3 del dashboard de atención). */
export const RESPONSIBLE_FILTERS = ['any', 'none'] as const;
export type IncidentResponsibleFilter = (typeof RESPONSIBLE_FILTERS)[number];

export function isActive(status: IncidentStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

export type IncidentCounts = {
  /** Activos de cada severidad. */
  bySeverity: Record<IncidentSeverity, number>;
  active: number;
  total: number;
  /** El activo más antiguo, para "El más antiguo, hace 3 d". */
  oldestActiveReportedAt: string | null;
};

const time = (iso: string | null | undefined) => parseApiDate(iso)?.getTime() ?? Number.NaN;

export function incidentCounts(incidents: Incident[]): IncidentCounts {
  const bySeverity: Record<IncidentSeverity, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  let active = 0;
  let oldest: Incident | null = null;
  for (const incident of incidents) {
    if (!isActive(incident.status)) continue;
    active += 1;
    if (incident.severity in bySeverity) bySeverity[incident.severity] += 1;
    if (!oldest || time(incident.reportedAt) < time(oldest.reportedAt)) oldest = incident;
  }
  return { bySeverity, active, total: incidents.length, oldestActiveReportedAt: oldest?.reportedAt ?? null };
}

/**
 * Ascendente por el orden semántico del mapa de estados: de menos a más grave, o del último estado
 * al primero. Desc da "más grave primero" y "abierto primero".
 */
export function compareByStatusOrder(domain: 'incident.severity' | 'incident.status', left: string, right: string): number {
  return statusSpec(domain, right).order - statusSpec(domain, left).order;
}

/** Ascendente por fecha: el más antiguo primero. Una fecha ilegible va al final. */
export function compareByReportedAt(left: string, right: string): number {
  const a = time(left);
  const b = time(right);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.isNaN(a) ? (Number.isNaN(b) ? 0 : 1) : -1;
  return a - b;
}

export type IncidentFilters = {
  status: IncidentStatusFilter;
  severity: readonly IncidentSeverity[];
  q: string;
  /** Sin el parámetro, cualquiera. */
  responsible?: IncidentResponsibleFilter;
};

function matchesStatus(status: IncidentStatus, filter: IncidentStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return isActive(status);
  return status === filter;
}

const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Filtra por estado, severidad, responsable y texto. El texto se busca sin distinguir mayúsculas ni tildes en
 * el tipo (código y etiqueta), la descripción y el UUID.
 */
export function filterIncidents(incidents: Incident[], filters: IncidentFilters): Incident[] {
  const term = fold(filters.q.trim());
  return incidents.filter((incident) => {
    if (!matchesStatus(incident.status, filters.status)) return false;
    if (filters.severity.length > 0 && !filters.severity.includes(incident.severity)) return false;
    if (filters.responsible === 'none' && incident.responsibleUserId != null) return false;
    if (!term) return true;
    return [incident.type, incidentTypeLabel(incident.type), incident.description, incident.incidentId].some((field) =>
      fold(field ?? '').includes(term),
    );
  });
}

/** Hay un filtro además del estado: el vacío ofrece "Limpiar filtros". */
export function hasExtraFilters(filters: IncidentFilters): boolean {
  return filters.severity.length > 0 || filters.q.trim() !== '' || filters.responsible === 'none';
}
